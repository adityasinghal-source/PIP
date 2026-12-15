import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLevelIndex, loadLevel } from "@/game/engine/level-index";
import { findPath } from "@/game/engine/pathfinding";
import { createInitialState, toggleSwitch, tryStep } from "@/game/engine/rules";
import { LEVEL_SOURCES, getLevel } from "@/game/levels";
import { solveLevel } from "@/solver/bfs";
import { scoreLevel } from "@/game/scoring/score";

describe("campaign levels", () => {
  for (const src of LEVEL_SOURCES) {
    describe(src.id, () => {
      it("passes schema and consistency checks", () => {
        const res = loadLevel(src);
        assert.ok(res.ok, res.ok ? "" : res.errors.join("\n"));
      });

      it("is solvable", () => {
        const res = solveLevel(getLevel(src.id));
        assert.ok(res.solvable, `explored ${res.explored}, truncated=${res.truncated}`);
      });

      it("has parMoves equal to the optimal all-gears solution", () => {
        const level = getLevel(src.id);
        const res = solveLevel(level, { collectAllGears: true });
        assert.ok(res.solvable, "all gears must be collectable");
        assert.equal(level.parMoves, res.actions.length);
      });

      it("cannot be won without using its mechanisms", () => {
        const level = getLevel(src.id);
        const idx = buildLevelIndex(level);
        const path = findPath(idx, createInitialState(level), level.exit);
        assert.equal(path, null, "exit must not be reachable by walking alone");
      });
    });
  }
});

describe("rules", () => {
  it("garden: lever extends the bridge and the exit becomes reachable", () => {
    const level = getLevel("w1-forgotten-garden");
    const idx = buildLevelIndex(level);
    let s = createInitialState(level);
    const toLever = findPath(idx, s, { x: 2, z: 4 });
    assert.ok(toLever);
    for (const d of toLever) s = tryStep(idx, s, d)!.state;
    assert.equal(findPath(idx, s, level.exit), null);
    s = toggleSwitch(idx, s)!.state;
    const toExit = findPath(idx, s, level.exit);
    assert.ok(toExit);
    for (const d of toExit) s = tryStep(idx, s, d)!.state;
    assert.equal(s.status, "won");
  });

  it("stairs cannot be entered from the side", () => {
    const level = getLevel("w1-forgotten-garden");
    const idx = buildLevelIndex(level);
    const s = { ...createInitialState(level), pip: { x: 2, z: 2 } };
    assert.equal(tryStep(idx, s, "W"), null); // (1,2) are stairs ascending north
  });

  it("citadel: stepping on a live grate costs a life and respawns at start", () => {
    const level = getLevel("w3-floating-citadel");
    const idx = buildLevelIndex(level);
    const s = { ...createInitialState(level), pip: { x: 0, z: 9 } };
    assert.equal(tryStep(idx, s, "N"), null, "safe step refuses danger");
    const res = tryStep(idx, s, "N", { allowPush: false, allowDanger: true });
    assert.ok(res);
    assert.equal(res.state.lives, 2);
    assert.deepEqual(res.state.pip, { x: level.start.x, z: level.start.z });
  });

  it("scoring follows the documented rules", () => {
    const sc = scoreLevel(20, 18, 2, 3);
    assert.equal(sc.completion, 100);
    assert.equal(sc.gears, 50);
    assert.equal(sc.efficiency, 40);
    assert.equal(sc.total, 190);
  });
});
