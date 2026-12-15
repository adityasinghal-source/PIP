import { NextResponse, type NextRequest } from "next/server";
import { ArchitectUnavailableError, generateLevel } from "@/ai/architect";
import type { StreamEvent } from "@/ai/stream";
import { providerStatus, selectProvider } from "@/ai/providers";
import { redactSecrets } from "@/ai/providers/redact";
import { GenerationRequestSchema } from "@/schemas/generation-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Generation (with up to three repair rounds) can take a couple of minutes.
export const maxDuration = 300;

// Best-effort per-IP limit so a public deployment can't be used to burn credits.
// In-memory, so it resets per server instance; fine for an MVP.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, number[]>();

/** Well under the ~30–60 s idle limits common on proxies and mobile networks. */
const HEARTBEAT_MS = 5_000;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

/** Lets the Workshop show which provider/model is connected. Never includes any key. */
export async function GET() {
  const status = providerStatus();
  return NextResponse.json({ configured: status.provider !== null, ...status });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }
  const parsed = GenerationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid generation request.", issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  }

  const provider = selectProvider(parsed.data);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  // Only real (paid) providers are rate limited; mock and fallback are free.
  if (provider && provider.id !== "mock" && rateLimited(ip)) {
    return NextResponse.json({ error: "The Architect needs a short break. Try again in a few minutes." }, { status: 429 });
  }

  const request = parsed.data;
  const encoder = new TextEncoder();

  // The response is a stream of newline-delimited JSON events (StreamEvent). A
  // generation can take minutes; a single silent request gets cut by proxies and
  // mobile networks that drop idle connections after ~60 s. Streaming progress
  // plus a regular heartbeat keeps the connection busy until the result is sent.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (event: StreamEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          open = false; // the client went away
        }
      };
      const heartbeat = setInterval(() => send({ type: "ping" }), HEARTBEAT_MS);
      send({ type: "ping" });

      try {
        const result = await generateLevel(request, {
          createSession: (prompt) => {
            if (!provider) throw new ArchitectUnavailableError("No AI provider is configured on the server.", "unconfigured");
            return provider.createSession(prompt);
          },
          provider: provider ? { id: provider.id, label: provider.label, model: provider.model } : null,
          deadlineMs: 200_000,
          maxAttempts: 4,
          onProgress: (progress) => send({ type: "progress", progress }),
        });
        if (provider && provider.id !== "mock") {
          const failed = result.attempts.filter((a) => !a.ok).map((a) => `#${a.attempt} ${a.stage}`);
          console.info(
            `[architect] ${provider.id}/${provider.model} ${result.source} in ${(result.ms / 1000).toFixed(1)}s` +
              (failed.length ? ` (rejected: ${failed.join(", ")})` : ""),
          );
        }
        send({ type: "result", result });
      } catch (err) {
        // Log a redacted message only: never the request, headers or any key.
        const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        console.error("[architect] generation failed:", redactSecrets(msg));
        send({ type: "error", error: "The Architect hit an unexpected problem." });
      } finally {
        clearInterval(heartbeat);
        if (open) {
          open = false;
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
