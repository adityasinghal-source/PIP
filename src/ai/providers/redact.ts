import type { EnvLike } from "./types";

const SECRET_VARS = ["GEMINI_API_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"];

/**
 * Remove any configured secret values (and anything that looks like a Google
 * API key) from text before it is logged or returned to a client.
 */
export function redactSecrets(text: string, env: EnvLike = process.env): string {
  let out = text;
  for (const name of SECRET_VARS) {
    const value = env[name];
    if (value && value.length >= 8) out = out.split(value).join("[redacted]");
  }
  return out.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]");
}
