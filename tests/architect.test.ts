import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ArchitectUnavailableError, generateLevel, type ModelSession } from "@/ai/architect";
import { levelToDraft } from "@/ai/convert";
import { retrieveKnowledge } from "@/ai/rag";
import { validateDraft } from "@/ai/validation";
import { getLevel } from "@/game/levels";
import { levelDraftJsonSchema, type GenerationRequest, type LevelDraft } from "@/schemas/generation-schema";

const easyReq: GenerationRequest = { difficulty: "easy", theme: "garden", mechanics: ["stairs", "bridge", "gears"] };
const goodDraft = (): LevelDraft => levelToDraft(getLevel("w1-forgotten-garden"), "Pull the lever, cross the bridge.");

/** A model that replays a scripted list of replies and records the feedback it was sent. */
function scripted(replies: (unknown | Error)[]) {
  const feedback: (string | undefined)[] = [];
  const session: ModelSession = {
    async next(fb) {
      feedback.push(fb);
      const r = replies.shift();
      if (r instanceof Error) throw r;
      return { draft: r };
    },
  };
  return { session, feedback };
}

describe("validation", () => {
  it("accepts every verified campaign level at its own difficulty", () => {
    const cases: [string, GenerationRequest][] = [
      ["w1-forgotten-garden", easyReq],
      ["w2-clockwork-workshop", { difficulty: "medium", theme: "workshop", mechanics: ["crate", "bridge", "stairs", "gears"] }],
      ["w3-floating-citadel", { difficulty: "hard", theme: "citadel", mechanics: ["crate", "grate", "bridge", "stairs", "gears"] }],
    ];
    for (const [id, req] of cases) {
      const res = validateDraft(levelToDraft(getLevel(id)), req, "test");
      assert.ok(res.ok, res.ok ? "" : `${id}: ${res.stage} ${res.errors.join(" | ")}`);
      assert.equal(res.level.parMoves, getLevel(id).parMoves);
      assert.equal(res.level.source, "architect");
    }
  });

  it("rejects a walk-only level at the solver stage", () => {
    const d = goodDraft();
    // Fill the bridge gap with tiles so Pip can simply walk across.
    d.tiles.push({ x: 5, z: 2, h: 1, kind: "path", dir: "none" }, { x: 6, z: 2, h: 1, kind: "path", dir: "none" });
    d.bridges = [];
    d.switches = [];
    const res = validateDraft(d, easyReq, "t");
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.stage, "solver");
  });

  it("rejects dangling controller references at the rules stage", () => {
    const d = goodDraft();
    d.bridges[0].activatedBy = ["ghost-lever"];
    const res = validateDraft(d, easyReq, "t");
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.stage, "rules");
      assert.match(res.errors.join(" "), /ghost-lever/);
    }
  });

  it("rejects malformed model output at the schema stage", () => {
    const res = validateDraft({ name: "oops", tiles: "nope" }, easyReq, "t");
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.stage, "schema");
  });

  it("rejects mechanics the player did not ask for", () => {
    const d = levelToDraft(getLevel("w2-clockwork-workshop"));
    const res = validateDraft(d, { difficulty: "medium", theme: "workshop", mechanics: ["bridge", "stairs"] }, "t");
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.stage, "difficulty");
  });
});

describe("generateLevel workflow", () => {
  it("accepts a valid first draft", async () => {
    const { session } = scripted([goodDraft()]);
    const res = await generateLevel(easyReq, { createSession: () => session, id: "ai-test" });
    assert.equal(res.ok, true);
    assert.equal(res.source, "architect");
    assert.equal(res.attempts.length, 1);
    assert.equal(res.level.id, "ai-test");
    assert.ok(res.stats && res.stats.moves >= res.target.minMoves);
  });

  it("feeds validator errors back and accepts the repaired draft", async () => {
    const broken = goodDraft();
    broken.bridges[0].activatedBy = ["ghost-lever"];
    const { session, feedback } = scripted([broken, goodDraft()]);
    const res = await generateLevel(easyReq, { createSession: () => session });
    assert.equal(res.ok, true);
    assert.equal(res.attempts.length, 2);
    assert.equal(res.attempts[0].stage, "rules");
    assert.equal(feedback[0], undefined);
    assert.match(feedback[1] ?? "", /ghost-lever/);
  });

  it("falls back to a verified level when every draft fails", async () => {
    const bad = { name: "x" };
    const { session } = scripted([bad, bad, bad]);
    const res = await generateLevel(easyReq, { createSession: () => session });
    assert.equal(res.ok, false);
    assert.equal(res.source, "fallback");
    assert.equal(res.attempts.length, 3);
    assert.equal(res.level.difficulty, "easy");
    assert.ok(res.fallbackReason);
  });

  it("falls back immediately when the model is unavailable", async () => {
    const { session } = scripted([new ArchitectUnavailableError("no key", "unconfigured")]);
    const res = await generateLevel({ ...easyReq, difficulty: "hard" }, { createSession: () => session });
    assert.equal(res.source, "fallback");
    assert.equal(res.attempts.length, 1);
    assert.equal(res.level.difficulty, "hard");
  });

  it("falls back when the session cannot even be created", async () => {
    const res = await generateLevel(easyReq, {
      createSession: () => {
        throw new ArchitectUnavailableError("no key", "unconfigured");
      },
    });
    assert.equal(res.source, "fallback");
  });
});

describe("retrieval and prompt schema", () => {
  it("retrieves crate and plate knowledge only when crates are requested", () => {
    const withCrates = retrieveKnowledge({ difficulty: "medium", theme: "workshop", mechanics: ["crate", "bridge"] });
    const without = retrieveKnowledge({ difficulty: "easy", theme: "garden", mechanics: ["bridge"] });
    assert.ok(withCrates.entries.some((e) => e.id === "mech-crate"));
    assert.ok(!without.entries.some((e) => e.id === "mech-crate"));
    assert.ok(without.entries.some((e) => e.id === "rule-movement"), "core rules always included");
    assert.equal(without.examples[0].levelId, "w1-forgotten-garden");
  });

  it("produces a structured-output-friendly JSON schema", () => {
    const schema = JSON.stringify(levelDraftJsonSchema());
    assert.ok(!schema.includes('"minimum"') && !schema.includes('"maximum"') && !schema.includes("$schema"));
    assert.ok(schema.includes('"additionalProperties":false'));
  });
});
