# PIP — Pocket Worlds

A mobile-friendly 3D diorama puzzle game. Guide Pip, a small explorer robot, across floating islands by walking, pulling levers, pushing crates and crossing bridges. **The Architect** uses an LLM (Google Gemini by default) to design new puzzles, and every one is validated and proven solvable before you can play it.

Built with Next.js, React, TypeScript, React Three Fiber, Tailwind CSS, Zustand and Zod.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000. The game works fully without any API key: the campaign is hand-made, and the Architect's Workshop serves verified backup puzzles until a key is configured.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (engine, solver, levels, Architect pipeline, providers) |
| `npm run architect:smoke` | One real AI generation, independently re-validated (needs a key) |

## The AI Architect

```
Workshop request ─► RAG retrieval ─► LLM (structured JSON) ─► Zod schema ─► game-rule checks
                                                                   ▲              │
                                         repair feedback ◄─────────┴── BFS solver + difficulty gates
                                                                                  │
                         verified fallback level ◄── (all attempts fail) ─────────┤
                                                                                  ▼
                                                              re-checked in the browser ─► 3D renderer
```

- **Knowledge base and retrieval:** `src/data/knowledge-base/` holds the mechanics, rules, design advice, difficulty guides, common pitfalls and verified example levels. `src/ai/rag.ts` picks the relevant entries for each request.
- **Generation:** `src/ai/providers/` holds one adapter per LLM. The model may only return level data in the draft schema (`src/schemas/generation-schema.ts`), never code.
- **Validation:** `src/ai/validation.ts` checks the schema, coordinates, references and overlaps, runs the BFS solver (`src/solver/bfs.ts`) to prove the exit and every gear are reachable and that the mechanisms are required, and applies difficulty gates.
- **Repair and fallback:** `src/ai/architect.ts` sends validator errors back to the model for up to 3 attempts, then falls back to a verified campaign level.
- **Adaptive difficulty:** the request includes the player's stars, moves versus par and gear rate, so later puzzles get gentler or harder.

### Providers

| `AI_PROVIDER` | Behaviour |
| --- | --- |
| *(unset)* | **Gemini** if `GEMINI_API_KEY` is set, otherwise verified backup puzzles |
| `gemini` | Gemini via the official `@google/genai` SDK |
| `anthropic` | Claude via `@anthropic-ai/sdk` (needs `ANTHROPIC_API_KEY`) |
| `mock` | Offline: replays verified levels through the full pipeline, labelled "Mock" in the UI |
| `none` | Always serve backup puzzles |

## Setting up Gemini

### 1. Create a Gemini API key

1. Go to [Google AI Studio → API keys](https://aistudio.google.com/apikey) and sign in.
2. Click **Create API key** and pick (or create) a Google Cloud project.
3. Copy the key. Treat it like a password.

### 2. Configure it locally

Create `.env.local` in the project root (it is git-ignored via `.env*`):

```bash
GEMINI_API_KEY=your-key-here
# Optional: any Gemini model that supports structured JSON output
# GEMINI_MODEL=gemini-3.8-flash
# Optional: failover order when the main model is busy (empty disables failover)
# GEMINI_FALLBACK_MODELS=gemini-3.5-flash,gemini-3.1-flash-lite
```

Restart `npm run dev`. The Workshop header should read **"Gemini is ready · gemini-3.8-flash"**.

**Busy models:** popular Gemini models sometimes answer with 503 "high demand" or 504 timeouts. The Architect retries briefly, then moves to the next model in `GEMINI_FALLBACK_MODELS` and stays with whichever one answers for the rest of that puzzle. The result card and the smoke test show which model actually designed the level. Smaller "lite" models answer fastest but produce valid puzzles less often, so the repair loop and the backup levels matter most with them.

Security notes:
- The key is read only by server code (`src/ai/providers/`), through the `/api/generate-level` route. It is never sent to the browser.
- Never use a `NEXT_PUBLIC_` prefix for it, and never commit `.env.local`.
- Server logs pass through a redaction step and never include the key.

### 3. Configure it on Vercel

1. Import the repository in Vercel (framework preset: Next.js).
2. **Project → Settings → Environment Variables:** add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) for the Production and Preview environments.
3. Redeploy so the new variables take effect.

The generation route allows up to 300 s (`maxDuration`), because generation with repairs can take a minute or two. It also applies a best-effort, in-memory limit of 8 generations per IP address per 10 minutes.

## Testing AI puzzle generation

1. **Unit tests (no key, no network):** `npm test` covers provider selection, Gemini response parsing, error and rate-limit mapping, repair, fallback and the full validation pipeline against a fake Gemini client.
2. **Real generation from the terminal:** `npm run architect:smoke` (or `-- medium` / `-- hard`). It calls the real provider, prints every attempt and its validator verdict, then re-validates the final level with Zod, the rule checks and the solver. It exits non-zero if a fallback was used or anything failed.
3. **In the game:** open **Architect** on the home screen, choose difficulty, style and mechanics, and press **Generate puzzle**. The result card shows the provider badge (for example "Gemini generated"), the validation checklist and the attempt log. Press **Play it**.
4. **Offline demo:** set `AI_PROVIDER=mock` to exercise the whole flow without any key.

## Project layout

```
src/
  app/                 Next.js app router (page + /api/generate-level)
  ai/                  Architect: pipeline, prompts, retrieval, validation, providers/
  components/          game/ (3D), hud/, menus/, ui/
  data/knowledge-base/ Architect knowledge base
  game/                engine (rules, pathfinding), levels, scoring
  schemas/             Zod level + generation schemas
  solver/              BFS state-space solver
  store/               Zustand stores (game, camera, progress, architect)
tests/                 node:test suites (run with tsx)
scripts/               architect-smoke.ts
```
