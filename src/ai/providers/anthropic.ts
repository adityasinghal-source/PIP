import Anthropic from "@anthropic-ai/sdk";
import { levelDraftJsonSchema } from "@/schemas/generation-schema";
import { ArchitectUnavailableError, type ModelSession, type ModelTurn } from "../architect";
import type { PromptParts } from "../prompts";

/**
 * Claude adapter for the Architect (server-only, optional).
 * Selected with AI_PROVIDER=anthropic; reads ANTHROPIC_API_KEY on the server.
 */

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface AnthropicSessionOptions {
  model: string;
  effort?: string;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 150_000 });
  return client;
}

export function createClaudeSession(prompt: PromptParts, opts: AnthropicSessionOptions): ModelSession {
  const anthropic = getClient();
  const effort: Effort = (["low", "medium", "high", "xhigh", "max"] as const).includes(opts.effort as Effort)
    ? (opts.effort as Effort)
    : "medium";
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt.user }];

  return {
    async next(feedback?: string): Promise<ModelTurn> {
      if (feedback) messages.push({ role: "user", content: feedback });
      let response: Anthropic.Beta.BetaMessage;
      try {
        response = await anthropic.beta.messages
          .stream({
            model: opts.model,
            max_tokens: 32000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            cache_control: { type: "ephemeral" },
            system: prompt.system,
            thinking: { type: "adaptive" },
            output_config: { effort, format: { type: "json_schema", schema: levelDraftJsonSchema() } },
            messages,
          })
          .finalMessage();
      } catch (err) {
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
          throw new ArchitectUnavailableError("The server's Anthropic credentials were rejected.", "unconfigured");
        }
        if (err instanceof Anthropic.RateLimitError) {
          throw new ArchitectUnavailableError("The Architect is rate limited right now.", "unavailable");
        }
        if (err instanceof Anthropic.APIConnectionTimeoutError) {
          throw new ArchitectUnavailableError("The model request timed out.", "timeout");
        }
        if (err instanceof Anthropic.APIError) {
          throw new ArchitectUnavailableError(`Model API error (${err.status ?? "network"}).`, "unavailable");
        }
        throw err;
      }

      if (response.stop_reason === "refusal") {
        throw new ArchitectUnavailableError("The model declined the request.", "refused");
      }
      // Keep the whole assistant turn (thinking included) so repair turns continue the same conversation.
      messages.push({ role: "assistant", content: response.content });

      if (response.stop_reason === "max_tokens") {
        throw new Error("The model ran out of room before finishing the level.");
      }
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");
      try {
        return { draft: JSON.parse(text) };
      } catch {
        throw new Error("The model's reply was not valid JSON.");
      }
    },
  };
}
