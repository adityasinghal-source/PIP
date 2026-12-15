/**
 * The Architect's curated game-design knowledge base.
 *
 * Each entry is a small, self-contained fact the model needs to design a valid,
 * fun PIP puzzle. Retrieval (src/ai/rag.ts) scores entries by their tags against
 * the request, so add new mechanics or lessons by appending an entry with good tags.
 *
 * kinds:
 *  - rule:       hard engine rules (violating them makes a level invalid)
 *  - mechanic:   how a mechanism behaves and its restrictions
 *  - design:     level-design craft that makes puzzles good
 *  - difficulty: what each difficulty should feel like
 *  - pitfall:    common invalid or boring configurations seen in practice
 */
export type KnowledgeKind = "rule" | "mechanic" | "design" | "difficulty" | "pitfall";

export interface KnowledgeEntry {
  id: string;
  kind: KnowledgeKind;
  title: string;
  tags: string[];
  /** Always retrieved regardless of the request. */
  core?: boolean;
  body: string;
}

export const KNOWLEDGE: readonly KnowledgeEntry[] = [
  // ---------------------------------------------------------------- rules
  {
    id: "rule-grid",
    kind: "rule",
    title: "Grid and coordinates",
    tags: ["core", "layout"],
    core: true,
    body:
      "The world is a grid of cells (x, z), both integers 0-11. +x is East, +z is South, so N is z-1. Each tile has an integer height h (0-4) for its walkable top. Pip moves one cell at a time between orthogonal neighbours only (no diagonals). Cells with no tile are open sky.",
  },
  {
    id: "rule-movement",
    kind: "rule",
    title: "What Pip can walk between",
    tags: ["core", "stairs", "layout"],
    core: true,
    body:
      "Pip can step between two flat tiles only if their heights are equal. A height difference of 1 or more is a cliff and blocks movement both ways. Water tiles and tiles holding a blocking decoration (tree, pine, rock, bush, lamp, crate, cog) cannot be entered. Flowers, tufts and mushrooms are purely cosmetic and do not block.",
  },
  {
    id: "rule-objects",
    kind: "rule",
    title: "Object placement",
    tags: ["core"],
    core: true,
    body:
      "Start, exit, switches, plates, hazards and crates must each sit on a flat, open, walkable tile (not stairs, water or a blocking decoration). No two of these may share a cell. Gears may sit on any walkable tile or bridge cell. Every id must be unique across the whole level, and every activatedBy/disabledBy entry must name an existing switch or plate id.",
  },
  {
    id: "rule-solvable",
    kind: "rule",
    title: "Validation is automatic and strict",
    tags: ["core"],
    core: true,
    body:
      "Every draft is checked by a breadth-first solver over Pip's position, switch states and crate positions. It is rejected if the exit is unreachable, if any gear cannot be collected on a winning route, or if Pip can walk to the exit without using a single mechanism. Falls and zaps never count as legal moves for the solver.",
  },
  // ------------------------------------------------------------ mechanics
  {
    id: "mech-stairs",
    kind: "mechanic",
    title: "Stairs",
    tags: ["stairs", "heights"],
    body:
      "A stairs tile at height h with dir D rises from h to h+1 toward D. Its D-side neighbour must be a flat tile at h+1; its opposite-side neighbour must be flat at h. Stairs can only be entered and left along their axis: the two sides are walls. Use stairs to join different-height platforms. Stairs cannot hold objects.",
  },
  {
    id: "mech-lever",
    kind: "mechanic",
    title: "Levers (switches)",
    tags: ["bridge", "lever"],
    body:
      "A switch is a floor lever. Pip pulls it by standing on its tile and tapping it, which toggles it on/off (each pull costs one move). Switches start off. A switch does nothing by itself: it drives bridges (activatedBy), spark grates (disabledBy) or the exit (activatedBy). Give a lever and the bridge it drives the same color.",
  },
  {
    id: "mech-bridge",
    kind: "mechanic",
    title: "Bridges",
    tags: ["bridge", "lever", "plate"],
    body:
      "A bridge is a list of 1-6 cells (ordered from the anchored end outward) at height h, placed over empty sky (never on top of a tile). It is walkable only while extended. It extends when its controllers are active: mode 'all' needs every controller, 'any' needs one. invert:true flips it (extended while controllers are OFF), which lets one lever swap between two bridges. Both ends of a bridge must touch flat tiles at the same height h.",
  },
  {
    id: "mech-crate",
    kind: "mechanic",
    title: "Crates (pushable blocks)",
    tags: ["crate", "plate"],
    body:
      "A crate occupies a flat tile. Pip pushes it by stepping into it: the crate moves one cell in the same direction if the destination is flat, at the same height, empty and holds no switch, gear, hazard or exit. Crates cannot be pulled, so a crate pushed against a wall or into a corner is stuck there. Pip cannot climb onto crates. Place a crate so that Pip can reach the side opposite the direction it needs to travel.",
  },
  {
    id: "mech-plate",
    kind: "mechanic",
    title: "Pressure plates",
    tags: ["plate", "crate", "bridge"],
    body:
      "A pressure plate is active only while Pip or a crate stands on it. If a plate drives a bridge and Pip is the only weight, stepping off the plate retracts the bridge, so the player must push a crate onto the plate to hold it. Plates are the reason crates exist: always pair a plate with a crate that can reach it.",
  },
  {
    id: "mech-grate",
    kind: "mechanic",
    title: "Spark grates (hazards)",
    tags: ["grate", "hazard"],
    body:
      "A spark grate is a floor tile that zaps Pip (costing an energy cell) while live. With disabledBy:[ids] it goes dead while all those controllers are active, so it works as a gate that opens with a lever or a weighted plate. Without disabledBy it is always live and simply blocks its cell. Use grates in a choke point so the player must deal with them.",
  },
  {
    id: "mech-exit",
    kind: "mechanic",
    title: "Exit portal and gears",
    tags: ["core", "gears", "lever"],
    core: true,
    body:
      "Reaching the exit cell ends the level, so the exit must never sit on the only path to somewhere else. The exit may need power: activatedBy lists switches/plates that must all be active. Gears are optional collectibles worth bonus points; place 1-3 off the direct route as small detours, never behind the exit.",
  },
  // --------------------------------------------------------------- design
  {
    id: "design-method",
    kind: "design",
    title: "Design method: solution first",
    tags: ["core", "layout"],
    core: true,
    body:
      "Plan the intended solution as a short story first (e.g. 'pull lever A, push crate onto plate, cross teal bridge, power portal'). Then build the smallest island that forces exactly that story: separate the exit from the start with sky, cliffs or water, and put each mechanism where the player must visit it. Finally walk through the solution cell by cell and confirm every step obeys the rules.",
  },
  {
    id: "design-readable",
    kind: "design",
    title: "Readable miniature islands",
    tags: ["core", "layout"],
    core: true,
    body:
      "Keep islands compact: 18-48 tiles inside a 10x10 area, usually two or three floating platforms joined by bridges or stairs. Vary height (0-2) for a diorama feel. Use path/stone tiles for the intended route and grass for the rest. Add 4-10 decorations: blocking ones (trees, rocks, lamps) shape the route, cosmetic ones (flowers, tufts) add charm without blocking.",
  },
  {
    id: "design-hints",
    kind: "design",
    title: "Hints",
    tags: ["core"],
    core: true,
    body:
      "Write 2-3 hints in solution order. Each is one friendly sentence addressed to the player and points at the cell where the next key action happens (the lever, the crate's push position, the bridge head). Never reveal the whole solution in the first hint.",
  },
  {
    id: "design-theme-garden",
    kind: "design",
    title: "Garden theme",
    tags: ["theme-garden"],
    body: "Forgotten Garden: mostly grass with sandy path tiles, a pond (water), trees, pines, bushes, flowers and mushrooms. Gentle, sunny names (e.g. 'Mossy Steps', 'Lily Crossing').",
  },
  {
    id: "design-theme-workshop",
    kind: "design",
    title: "Workshop theme",
    tags: ["theme-workshop"],
    body: "Clockwork Workshop: wood and stone floors in a checker pattern, crates, cogs and lamps as blocking props. Mechanical names (e.g. 'Gearbox Gallery', 'Spring Loft').",
  },
  {
    id: "design-theme-citadel",
    kind: "design",
    title: "Citadel theme",
    tags: ["theme-citadel"],
    body: "Floating Citadel: pale stone, path tiles and grass terraces stacked at heights 0-2, lamps and pines. Lofty names (e.g. 'Lantern Spire', 'Cloudgate').",
  },
  // ----------------------------------------------------------- difficulty
  {
    id: "diff-easy",
    kind: "difficulty",
    title: "Easy",
    tags: ["easy"],
    body: "Easy: one idea. Typically a single lever that extends one bridge, maybe a set of stairs. Optimal solution about 8-20 moves with at least one lever pull or crate push. No hazards unless requested. Generous, open layout.",
  },
  {
    id: "diff-medium",
    kind: "difficulty",
    title: "Medium",
    tags: ["medium"],
    body: "Medium: two ideas that interact, e.g. a crate on a plate holds one bridge while a second lever is needed for the next. Optimal solution about 15-35 moves with at least two mechanism interactions (pulls + pushes). Order should matter a little.",
  },
  {
    id: "diff-hard",
    kind: "difficulty",
    title: "Hard",
    tags: ["hard"],
    body: "Hard: three or more interacting mechanisms where order matters, e.g. an inverted bridge that must be crossed before pulling its lever, a crate that silences a grate, and a portal powered by a far lever. Optimal solution about 22-50 moves with at least three interactions. Several height levels.",
  },
  // ------------------------------------------------------------- pitfalls
  {
    id: "pit-shortcut",
    kind: "pitfall",
    title: "Accidental shortcuts",
    tags: ["core", "layout", "pitfall"],
    core: true,
    body:
      "The most common rejection: the exit is reachable by walking because two platforms touch at the same height somewhere, or a stairs tile connects them. Make sure every land route from start to exit is broken by sky, a height difference, water or a blocking decoration, so the mechanisms are required.",
  },
  {
    id: "pit-bridge-anchor",
    kind: "pitfall",
    title: "Floating bridge ends",
    tags: ["bridge", "pitfall"],
    body:
      "Bridges are often rejected because a bridge cell overlaps a tile, or an end does not touch a flat tile at the bridge's height (so Pip cannot step on or off). List bridge cells only over empty sky and make the tiles just before the first cell and just after the last cell flat at height h.",
  },
  {
    id: "pit-crate-stuck",
    kind: "pitfall",
    title: "Unpushable crates",
    tags: ["crate", "plate", "pitfall"],
    body:
      "Crates are often impossible to deliver: the push position behind the crate is sky or blocked, or the plate is against a wall the crate can't be pushed toward. Count the pushes: for each push, Pip must be able to stand on the far side of the crate.",
  },
  {
    id: "pit-stairs",
    kind: "pitfall",
    title: "Broken stairs",
    tags: ["stairs", "pitfall"],
    body: "Stairs are often rejected because their dir points the wrong way. dir is the uphill direction: the tile in that direction must be exactly one level higher than the stairs' h.",
  },
  {
    id: "pit-exit-path",
    kind: "pitfall",
    title: "Exit in the way",
    tags: ["core", "pitfall", "gears"],
    body: "Do not put gears or levers beyond the exit: stepping onto the exit ends the level instantly, so anything only reachable through it is lost.",
  },
];
