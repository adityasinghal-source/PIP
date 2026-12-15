/**
 * Real end-to-end check of the AI Architect against the configured provider.
 *
 *   npm run architect:smoke              # easy puzzle
 *   npm run architect:smoke -- medium    # or medium / hard
 *
 * Reads .env.local (GEMINI_API_KEY etc.), makes real API calls (this costs a
 * little quota), then independently re-validates the result with the Zod
 * schema, the consistency checks and the BFS solver. Never prints any key.
 * Exits non-zero unless a real AI-generated level passed every check.
 */
import { generateLevel } from "@/ai/architect";
import { selectProvider } from "@/ai/providers";
import { redactSecrets } from "@/ai/providers/redact";
import { loadLevel } from "@/game/engine/level-index";
import type { GenerationRequest } from "@/schemas/generation-schema";
import { solveLevel } from "@/solver/bfs";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: rely on the shell environment.
}

const difficulty = (["easy", "medium", "hard"].includes(process.argv[2]) ? process.argv[2] : "easy") as GenerationRequest["difficulty"];
const req: GenerationRequest = {
  difficulty,
  theme: difficulty === "easy" ? "garden" : difficulty === "medium" ? "workshop" : "citadel",
  mechanics: difficulty === "easy" ? ["stairs", "bridge", "gears"] : ["stairs", "bridge", "crate", "gears"],
};

async function main() {
  const provider = selectProvider(req);
  if (!provider) {
    console.log("No AI provider configured. Set GEMINI_API_KEY in .env.local (see README).");
    process.exit(2);
  }
  console.log(`Provider: ${provider.label} (${provider.model}) · ${difficulty} · ${req.mechanics.join(", ")}`);
  const result = await generateLevel(req, { createSession: provider.createSession, provider, maxAttempts: 4, deadlineMs: 200_000 });

  for (const a of result.attempts) {
    console.log(`  attempt ${a.attempt}${a.model ? ` [${a.model}]` : ""}: ${a.ok ? "accepted" : `rejected at ${a.stage}`} (${(a.ms / 1000).toFixed(1)}s)`);
    for (const e of a.errors.slice(0, 3)) console.log(`    - ${redactSecrets(e)}`);
  }
  if (result.source !== "architect") {
    console.log(`FALLBACK used: ${result.fallbackReason}`);
    process.exit(1);
  }

  // Independent re-check, exactly as the browser does before rendering.
  const reloaded = loadLevel(JSON.parse(JSON.stringify(result.level)));
  if (!reloaded.ok) {
    console.log("FAILED re-validation:", reloaded.errors.join("; "));
    process.exit(1);
  }
  const solved = solveLevel(reloaded.level);
  console.log(`Level "${result.level.name}": ${result.level.tiles.length} tiles, ${result.level.bridges.length} bridges, ${result.level.blocks.length} crates, ${result.level.gears.length} gears`);
  console.log(`Zod + rules: OK · solver: ${solved.solvable ? `solvable in ${solved.actions.length} moves` : "UNSOLVABLE"} · par ${result.level.parMoves}`);
  console.log(`Total ${(result.ms / 1000).toFixed(1)}s`);
  process.exit(solved.solvable ? 0 : 1);
}

main().catch((err) => {
  console.error("Smoke test crashed:", redactSecrets(err instanceof Error ? err.message : String(err)));
  process.exit(1);
});
