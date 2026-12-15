import { getLevel } from "@/game/levels";
import type { Level } from "@/schemas/level-schema";

/**
 * Verified example puzzles for few-shot retrieval. They are the campaign
 * levels themselves, so every example is guaranteed valid by the test suite.
 */
export interface VerifiedExample {
  levelId: string;
  tags: string[];
  /** The intended solution in words, so the model learns the "solution first" habit. */
  story: string;
}

export const VERIFIED_EXAMPLES: readonly VerifiedExample[] = [
  {
    levelId: "w1-forgotten-garden",
    tags: ["easy", "stairs", "bridge", "lever", "gears", "theme-garden"],
    story:
      "Walk down the stairs from the raised start ledge, pull the amber lever on the lawn, climb the far stairs to the raised bridge head, cross the extended bridge to the portal island.",
  },
  {
    levelId: "w2-clockwork-workshop",
    tags: ["medium", "crate", "plate", "bridge", "lever", "stairs", "gears", "theme-workshop"],
    story:
      "Pull lever A, push the crate twice south onto the teal plate to hold the teal bridge open, cross it, climb stairs to pull lever B; the amber bridge needs both levers, then cross to the portal.",
  },
  {
    levelId: "w3-floating-citadel",
    tags: ["hard", "crate", "plate", "grate", "bridge", "lever", "stairs", "gears", "theme-citadel"],
    story:
      "Push the crate north onto the plate to silence the spark grates, climb to the hub, cross the inverted east bridge BEFORE touching the rose lever and pull the violet lever to power the portal, return, pull the rose lever (north bridge extends, east retracts), climb to the portal tower.",
  },
];

export function exampleLevel(e: VerifiedExample): Level {
  return getLevel(e.levelId);
}
