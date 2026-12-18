import type { Action, GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  cauldron,
  edit,
  finishRound,
  newGame,
  pastBrewing,
  reject,
  rigDraws,
  setBag,
  stepAction,
} from "./__tests__/harness";
import { TOPIC } from "./pack/ids";

const commit = (player: string, payload: "draw" | "stop"): Action => ({
  type: "commit",
  player,
  payload,
});

function lockstepGame(books = {}): GameState {
  return newGame({ books, houseRules: { lockstepRounds1to8: true } });
}

describe('"stir the pot" (R-BREW-SYNC)', () => {
  it("OQ-18: rounds 1–8 brew freely by default, in lockstep with the house rule", () => {
    expect(newGame().step?.id).toBe("brew");
    expect(lockstepGame().step?.id).toBe("brewLockstep");
  });

  it("the final round always brews in lockstep", () => {
    const r8 = edit(newGame(), (d) => {
      d.round = 8;
    });
    const r9 = finishRound(r8);
    expect(r9.round).toBe(9);
    expect(r9.step?.id).toBe("brewLockstep");
  });

  it("each tick, everyone still brewing commits; draws resolve together in turn order", () => {
    let s = lockstepGame();
    const ann = setBag(s, "ann", ["white-1", "orange-1"]);
    const bo = setBag(ann.state, "bo", ["white-2", "green-1"]);
    s = bo.state;
    expect(actionNames(s, "ann")).toEqual(["commit"]);
    s = act(s, commit("bo", "draw")).state;
    // Bo has committed; nothing happens until Ann commits too.
    expect(s.players["bo"]?.cauldron).toEqual([]);
    expect(actionNames(s, "bo")).toEqual([]);
    expect(reject(s, commit("bo", "stop"))).toBe("ACTION_NOT_ALLOWED");
    s = rigDraws(s, [
      { player: "ann", chip: ann.ids[1] as string },
      { player: "bo", chip: bo.ids[0] as string },
    ]);
    const { state, events } = act(s, commit("ann", "draw"));
    s = state;
    expect(s.step?.tick).toBe(1);
    expect(cauldron(s, "ann")).toEqual([["orange-1", 1]]);
    expect(cauldron(s, "bo")).toEqual([["white-2", 2]]);
    const drawn = events.filter((e) => e.type === "chipDrawn").map((e) => e.player);
    expect(drawn).toEqual(["ann", "bo"]);
  });

  it("a player who stops sits out the following ticks", () => {
    let s = act(lockstepGame(), commit("ann", "stop")).state;
    s = act(s, commit("bo", "draw")).state;
    expect(s.players["ann"]?.stopped).toBe(true);
    expect(actionNames(s, "ann")).toEqual([]);
    // Only Bo needs to commit now.
    s = act(s, commit("bo", "draw")).state;
    expect(s.players["bo"]?.cauldron).toHaveLength(2);
    s = act(s, commit("bo", "stop")).state;
    expect(pastBrewing(s, 1)).toBe(true);
  });

  it("step actions draw and stop aren't allowed; commits must be offered options", () => {
    const s = lockstepGame();
    expect(reject(s, stepAction("ann", "draw"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "stop"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, { type: "commit", player: "ann", payload: "dance" })).toBe("INVALID_PAYLOAD");
  });

  it("with an empty bag, stop is the only commit", () => {
    let s = setBag(lockstepGame(), "ann", []).state;
    expect(reject(s, commit("ann", "draw"))).toBe("INVALID_PAYLOAD");
    s = act(act(s, commit("ann", "stop")).state, commit("bo", "draw")).state;
    expect(s.players["ann"]?.stopped).toBe(true);
  });

  it("the flask is used before committing, not after", () => {
    let s = lockstepGame();
    const ann = setBag(s, "ann", ["white-1", "orange-1"]);
    s = rigDraws(ann.state, [{ player: "ann", chip: ann.ids[0] as string }]);
    s = act(act(s, commit("ann", "draw")).state, commit("bo", "draw")).state;
    // Bo's draw used the RNG after Ann's; we only care about Ann here.
    expect(actionNames(s, "ann")).toEqual(["commit", "useFlask"]);
    const committed = act(s, commit("ann", "draw")).state;
    expect(reject(committed, stepAction("ann", "useFlask"))).toBe("ACTION_NOT_ALLOWED");
    s = act(s, stepAction("ann", "useFlask")).state;
    expect(cauldron(s, "ann")).toEqual([]);
    expect(s.players["ann"]?.flaskFull).toBe(false);
  });

  it("an open prompt holds the next tick until it is answered", () => {
    let s = lockstepGame({ blue: 1 });
    const ann = setBag(s, "ann", ["blue-1", "orange-1"]);
    s = rigDraws(ann.state, [
      { player: "ann", chip: ann.ids[0] as string },
      { player: "ann", chip: ann.ids[1] as string },
    ]);
    s = act(act(s, commit("ann", "draw")).state, commit("bo", "draw")).state;
    expect(actionNames(s, "ann")).toEqual([`prompt:${TOPIC.blue1Choose}`]);
    s = act(s, commit("bo", "draw")).state;
    const tick = s.step?.tick;
    expect(reject(s, commit("ann", "draw"))).toBe("PROMPT_PENDING");
    s = answer(s, "ann", ann.ids[1]).state;
    expect(s.step?.tick).toBe(tick);
    s = act(s, commit("ann", "stop")).state;
    expect(s.step?.tick).toBe((tick ?? 0) + 1);
  });

  it("if answering a prompt explodes the pot, the tick resolves for the others at once", () => {
    let s = lockstepGame({ blue: 1 });
    const ann = setBag(s, "ann", ["white-3", "white-3", "blue-1", "white-2"]);
    const bo = setBag(ann.state, "bo", ["orange-1", "orange-1", "orange-1", "orange-1"]);
    s = bo.state;
    const [w1, w2, blue, w3] = ann.ids as [string, string, string, string];
    const [o1, o2, o3, o4] = bo.ids as [string, string, string, string];
    const tick = (draws: { player: string; chip: string }[]) => {
      s = rigDraws(s, draws);
      s = act(act(s, commit("ann", "draw")).state, commit("bo", "draw")).state;
    };
    tick([
      { player: "ann", chip: w1 },
      { player: "bo", chip: o1 },
    ]);
    tick([
      { player: "ann", chip: w2 },
      { player: "bo", chip: o2 },
    ]);
    // Ann's blue looks at the white 2 (its look-ahead draw comes before Bo's draw).
    tick([
      { player: "ann", chip: blue },
      { player: "ann", chip: w3 },
      { player: "bo", chip: o3 },
    ]);
    expect(s.step?.tick).toBe(3);
    // Bo commits; Ann still has to answer.
    s = rigDraws(act(s, commit("bo", "draw")).state, [{ player: "bo", chip: o4 }]);
    expect(s.step?.tick).toBe(3);
    s = answer(s, "ann", w3).state;
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(s.step?.tick).toBe(4);
    expect(cauldron(s, "bo")).toHaveLength(4);
  });

  it("is deterministic: the same commits from the same state give the same result", () => {
    const run = () => {
      let s = lockstepGame();
      for (let i = 0; i < 3; i++) {
        s = act(act(s, commit("ann", "draw")).state, commit("bo", "draw")).state;
        if (s.step?.id !== "brewLockstep") break;
        for (const id of ["ann", "bo"]) {
          const prompt = s.players[id]?.prompts[0];
          if (prompt) s = answer(s, id, null).state;
        }
      }
      return s;
    };
    expect(run()).toEqual(run());
  });
});
