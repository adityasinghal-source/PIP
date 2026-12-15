
## 1. PROJECT OVERVIEW

You are building **PIP — Pocket Worlds**, a mobile-friendly, 3D puzzle adventure game inspired by miniature diorama-style puzzle games such as Mekorama.

The player controls a small exploration robot named Pip. The objective is to navigate miniature floating islands, solve environmental puzzles, activate mechanisms and reach the exit portal.

The central differentiating feature is **The Architect**, an AI-powered puzzle designer that generates new puzzle configurations using a language model and a curated game-mechanics knowledge base.

### Core Philosophy

- Build a visually beautiful, polished and playable game.
- Prioritise gameplay over unnecessary complexity.
- Maintain a charming miniature 3D aesthetic.
- Keep controls intuitive, especially on mobile.
- Make AI an essential part of the experience, not just a chatbot.
- Ensure every generated puzzle is validated before becoming playable.

The game must feel like a complete, cohesive product rather than a technical prototype.

---

## 2. TECHNOLOGY STACK

Use the following technologies wherever possible. If the existing project already uses an equivalent technology, inspect it before changing the stack.

- **Frontend:** React + TypeScript
- **3D Engine:** Three.js
- **3D React Integration:** React Three Fiber
- **3D Helpers:** Drei
- **Styling:** Tailwind CSS
- **Game State:** Zustand or a well-organised React state architecture
- **Validation:** Zod
- **AI:** Claude API or another configured LLM provider
- **Backend:** Next.js API routes or the existing server-side architecture
- **Puzzle Validation:** Custom BFS/state-space solver
- **Deployment:** Vercel
- **Persistence:** LocalStorage for MVP progress and settings

Do not introduce additional libraries without a clear requirement.

---

## 3. VISUAL DESIGN RULES

The game must follow a consistent low-poly, miniature diorama aesthetic.

### Environment

- Small floating islands.
- Green grassy platforms.
- Stone pathways and stairs.
- Wooden bridges and structures.
- Miniature mechanical objects.
- Floating platforms at different heights.
- Glowing exit portals.
- Soft, ambient lighting and subtle shadows.

### Character — Pip

- A cute, compact exploration robot.
- Simple geometric body.
- Expressive glowing face or eyes.
- Smooth walking and idle animations.
- Friendly, recognisable silhouette.

### Design Principles

- Use clean geometry and simple materials.
- Maintain consistent proportions.
- Use a restrained, harmonious colour palette.
- Add subtle animations to interactive objects.
- Make interactive elements visually distinguishable.
- Avoid cluttering the environment with unnecessary details.
- Use consistent lighting throughout all levels.

### Originality

Mekorama is a design reference, not an asset source.

Do not copy its characters, levels, artwork, branding, textures or proprietary assets. Create original environments, characters and level designs.

---

## 4. GAMEPLAY RULES

### Main Objective

Guide Pip from the starting position to the exit portal by solving the environmental puzzle.

### Core Mechanics

Implement the following mechanics:

1. **Movement:** Pip moves between connected grid positions.
2. **Camera Rotation:** Players rotate the miniature world in 90-degree increments.
3. **Switches:** Activating a switch changes the state of a connected mechanism.
4. **Bridges:** Bridges can extend, retract or change connectivity.
5. **Movable Blocks:** Players can push designated blocks to create pathways or activate pressure plates.
6. **Collectibles:** Gears can be collected for bonus points.
7. **Exit Portal:** Reaching the active exit completes the level.

### Mobile Controls

- Drag horizontally to rotate the camera.
- Tap Pip to select the character.
- Tap a valid destination to move.
- Tap interactive objects to activate them.
- Provide visible Undo, Restart and Hint controls.
- Prevent accidental scrolling and unwanted page zoom during gameplay.
- Make all touch targets comfortable to use on mobile.

### Game Rules

- Every level starts with three energy cells (lives).
- Falling off the island or triggering a designated hazard costs one life.
- Losing all three lives ends the current attempt.
- Players can restart a level at any time.
- Reaching the exit portal completes the level.
- Unlocked levels must remain replayable.
- Maintain the player's score and progression.

### Scoring

- Level completion: 100 points.
- Each collected gear: 25 points.
- Efficient completion: up to 50 bonus points.
- Display the score clearly after every level.

---

## 5. LEVEL DESIGN

The initial game must contain three progressively difficult worlds.

### World 1 — The Forgotten Garden

Difficulty: Easy

Introduce:
- Basic character movement.
- Connected pathways.
- Switches.
- Simple bridges.

Goal: Teach the player how to interact with the environment.

### World 2 — The Clockwork Workshop

Difficulty: Medium

Introduce:
- Movable blocks.
- Pressure plates.
- Multiple switches.
- Mechanisms requiring sequential actions.

Goal: Encourage planning and logical thinking.

### World 3 — The Floating Citadel

Difficulty: Hard

Introduce:
- Multiple interconnected mechanisms.
- More complex pathways.
- Elevated platforms.
- Combined puzzle mechanics.

Goal: Test the player's understanding of all previously introduced mechanics.

### Level Design Constraints

- Every level must have a valid starting position and exit.
- All interactive objects must have clearly defined behaviours.
- Do not introduce mechanics before teaching the player how they work.
- Avoid impossible or contradictory object configurations.
- Make difficulty increase progressively.
- Keep the initial levels small and manageable.

---

## 6. THE ARCHITECT — AI PUZZLE GENERATION

This is the most important technical feature of the project.

The Architect must generate structured, playable puzzle configurations.

It must not simply generate descriptive text or arbitrary game code.

### AI Responsibilities

1. Generate new puzzle layouts.
2. Select appropriate mechanisms based on difficulty.
3. Position platforms, obstacles, switches, bridges and blocks.
4. Create increasingly complex puzzle combinations.
5. Use game mechanics knowledge through retrieval-augmented generation (RAG).
6. Take player performance into account when generating future challenges.

### AI Generation Workflow

Follow this sequence:

1. Receive puzzle requirements.
2. Retrieve relevant mechanics and level-design examples.
3. Send a structured prompt to the configured LLM.
4. Receive structured JSON.
5. Validate the response against the Zod schema.
6. Check object positions and game-rule constraints.
7. Run the solvability checker.
8. Accept valid configurations.
9. Retry or load a predefined fallback level if generation fails.
10. Render the validated level in the 3D game engine.

### Important AI Rules

- AI must never directly modify the live game scene.
- AI must only generate data within the permitted game schema.
- AI must not generate executable JavaScript or arbitrary game code.
- Every AI-generated level must pass validation.
- Never assume an LLM response is correct.
- Do not expose API keys or secrets in frontend code.
- Implement loading, timeout and error states.
- Provide predefined levels when the AI service is unavailable.

### RAG Knowledge Base

Maintain a curated knowledge base containing:

- Available game mechanics.
- Mechanism behaviour and restrictions.
- Level-design rules.
- Difficulty guidelines.
- Examples of verified puzzles.
- Common invalid configurations.

Retrieve relevant knowledge before generating a puzzle.

Keep the knowledge base organised and easy to extend.

---

## 7. PUZZLE VALIDATION ENGINE

Use conventional game logic to verify AI-generated configurations.

### Validation Requirements

- Confirm that the level follows the expected JSON schema.
- Confirm that all coordinates are within the valid grid.
- Confirm that required terrain and objects exist.
- Confirm that mechanism references are valid.
- Prevent conflicting object placements.
- Verify that the exit is reachable.
- Account for movable blocks, switches and bridge states when relevant.

### Solvability

Implement a BFS or appropriate state-space search algorithm.

The solver must represent the relevant game state, including:

- Pip's position.
- Movable block positions.
- Switch states.
- Bridge states.
- Any other mechanism states affecting movement.

A level is considered valid only when a legal sequence of game actions can reach its exit.

Keep the validation logic separate from rendering and UI code.

---

## 8. CODE ARCHITECTURE

Keep the application modular and maintainable.

Suggested project organisation:

```text
src/
├── app/
│   ├── page.tsx
│   ├── api/
│   │   └── generate-level/
│   └── layout.tsx
│
├── components/
│   ├── ui/
│   ├── game/
│   ├── menus/
│   └── hud/
│
├── game/
│   ├── engine/
│   ├── camera/
│   ├── movement/
│   ├── mechanics/
│   ├── levels/
│   ├── scoring/
│   └── collision/
│
├── ai/
│   ├── architect.ts
│   ├── prompts.ts
│   ├── rag.ts
│   └── validation.ts
│
├── solver/
│   ├── bfs.ts
│   └── state.ts
│
├── data/
│   ├── levels/
│   └── knowledge-base/
│
├── store/
│   └── game-store.ts
│
├── schemas/
│   └── level-schema.ts
│
├── hooks/
├── utils/
└── types/
```

Adapt this structure to the existing repository instead of unnecessarily moving working files.

### Separation of Concerns

- Rendering code must remain separate from puzzle logic.
- Movement code must remain separate from camera controls.
- AI generation must remain separate from level validation.
- Game state must have a clear source of truth.
- Reusable components should be created for common objects.
- Avoid putting the entire game inside one large component.

---

## 9. UI AND UX REQUIREMENTS

### Home Screen

Include:
- PIP logo.
- Pocket Worlds title.
- Play button.
- World selection.
- How to Play.
- Settings.

### World Selection

Show:
- Three miniature islands.
- Level progression.
- Locked and unlocked levels.
- Best scores or collected gears.

### Gameplay Screen

Include:
- 3D puzzle environment.
- Level title.
- Lives indicator.
- Gear counter.
- Score.
- Camera controls.
- Undo.
- Restart.
- Hint.

### Completion Screen

Show:
- Victory animation.
- Final score.
- Collectibles earned.
- Moves taken.
- Next Level button.
- Replay button.

### Architect's Workshop

Include:
- Difficulty selection.
- Available puzzle mechanics.
- Generate Puzzle button.
- Loading feedback.
- Generation result.
- Validation status.
- Play Generated Level button.

The game UI must remain minimal and must not obscure the 3D environment.

---

## 10. MOBILE-FIRST PERFORMANCE

The game must work smoothly on mobile browsers.

Follow these requirements:

- Use responsive layouts.
- Prioritise touch controls.
- Keep the 3D scene lightweight.
- Avoid unnecessarily high polygon counts.
- Reuse geometries and materials where possible.
- Limit unnecessary real-time shadows and expensive effects.
- Optimise textures.
- Handle window resizing and orientation changes.
- Avoid excessive API calls during gameplay.
- Load AI-generated levels asynchronously.
- Ensure game controls remain responsive during animations.

Do not sacrifice basic gameplay functionality for visual effects.

---

## 11. DEVELOPMENT RULES FOR CLAUDE

Follow these rules whenever modifying the project.

### Before Writing Code

1. Inspect the existing project structure.
2. Read the existing package.json and dependencies.
3. Understand the current implementation.
4. Identify reusable components.
5. Make a short implementation plan for substantial tasks.
6. Avoid duplicating functionality that already exists.

### While Writing Code

- Use TypeScript.
- Avoid unnecessary use of `any`.
- Write small, reusable functions.
- Keep components focused.
- Maintain consistent naming conventions.
- Add comments for complex game logic.
- Handle errors explicitly.
- Avoid unnecessary dependencies.
- Preserve existing working functionality.
- Follow the established styling conventions.

### When Modifying Existing Code

- Do not rewrite entire files unnecessarily.
- Make targeted changes.
- Check existing dependencies before installing new ones.
- Do not remove functioning features without a clear reason.
- Keep the game playable after each major change.

### After Writing Code

1. Run TypeScript checks.
2. Run linting where configured.
3. Run relevant tests.
4. Fix compilation errors.
5. Check the browser console for errors.
6. Test the affected game mechanics.
7. Verify mobile responsiveness.
8. Confirm that the application builds successfully.

Never claim that something works unless it has been tested.

---

## 12. DEVELOPMENT PRIORITIES

Follow this order of implementation.

### Phase 1 — Playable Foundation

- Set up the 3D environment.
- Build the miniature island.
- Create Pip.
- Implement camera rotation.
- Implement grid-based movement.
- Create one playable level.

### Phase 2 — Core Puzzle Mechanics

- Add switches.
- Add bridges.
- Add movable blocks.
- Add pressure plates.
- Implement lives and scoring.
- Add restart and undo.
- Build the three initial levels.

### Phase 3 — AI Architect

- Build the puzzle schema.
- Create the game mechanics knowledge base.
- Connect the LLM API securely.
- Implement structured puzzle generation.
- Build the validation engine.
- Connect the AI-generated configurations to the game renderer.

### Phase 4 — Polish

- Add character animations.
- Add mechanism animations.
- Improve lighting and environment details.
- Build menus and completion screens.
- Add sound effects.
- Optimise mobile gameplay.

### Phase 5 — Deployment

- Run a production build.
- Deploy on Vercel.
- Configure environment variables securely.
- Test the deployed version on desktop and mobile.
- Verify AI generation on the production deployment.

Always prioritise a working game over incomplete advanced features.

---

## 13. DEFINITION OF DONE

A feature is complete only when:

- It works as intended.
- It integrates properly with existing systems.
- It has no known blocking errors.
- It works with the game's current state management.
- It has been tested in the browser.
- It does not break existing gameplay.
- It works on mobile where applicable.

The MVP is complete when:

1. Pip can move through a 3D miniature world.
2. The camera can rotate.
3. Players can interact with switches, bridges and blocks.
4. At least three progressively challenging levels are playable.
5. Lives, scoring and win/lose conditions work.
6. Players can restart and replay levels.
7. The Architect can generate structured puzzle configurations.
8. Generated puzzles are validated before rendering.
9. At least one AI-generated puzzle can be played successfully.
10. The game is accessible through a live, mobile-friendly Vercel deployment.

---

## 14. FINAL INSTRUCTION

Build **PIP — Pocket Worlds** as a polished, playable and distinctive 3D puzzle game.

Think like a game developer, a 3D designer and a software engineer.

Do not over-engineer the MVP. Do not add features just because they are technically possible.

Every feature must improve gameplay, visual quality, AI integration or reliability.

When uncertain, prioritise:

1. Playability.
2. Puzzle quality.
3. Meaningful AI integration.
4. Visual polish.
5. Performance and reliability.

**The guiding principle of PIP: The player solves the puzzles. The Architect creates them.**
