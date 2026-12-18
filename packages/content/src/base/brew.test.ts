import type { GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  cauldron,
  draw,
  edit,
  finishRound,
  newGame,
  reject,
  setBag,
  stepAction,
  stop,
  withRoundEffects,
} from "./__tests__/harness";
import { scoringSpace } from "./data/track";
import { FORTUNE_EFFECTS } from "./pack/ids";

/** Draw every chip of a fresh bag in order. */
function brew(state: GameState, player: string, kinds: string[]): GameState {
  const { state: s0, ids } = setBag(state, player, kinds);
  let s = s0;
  for (const id of ids) s = draw(s, player, id).state;
  return s;
}

function whiteTotal(state: GameState, player: string): number {
  return cauldron(state, player).reduce(
    (n, [kind]) => (kind.startsWith("white-") ? n + Number(kind.slice(6)) : n),
    0,
  );
}

describe("brewing (R-BREW)", () => {
  it("R-BREW-2: the rulebook example (Lukas: orange 1 → 1, yellow 2 → 3, then a 1 → 4)", () => {
    const s = brew(newGame(), "ann", ["orange-1", "yellow-2", "white-1"]);
    expect(cauldron(s, "ann")).toEqual([
      ["orange-1", 1],
      ["yellow-2", 3],
      ["white-1", 4],
    ]);
  });

  it("R-BREW-2: the first chip counts from the droplet", () => {
    const s = brew(
      edit(newGame(), (d) => {
        const ann = d.players["ann"];
        if (ann) ann.droplet = 6;
      }),
      "ann",
      ["green-1"],
    );
    expect(cauldron(s, "ann")).toEqual([["green-1", 7]]);
  });

  it("R-BREW-4: the rulebook example (Nina: whites 2+3+1, then a white 2 → 8 explodes on bubble 9)", () => {
    const start = setBag(newGame(), "ann", [
      "white-2",
      "white-3",
      "white-1",
      "orange-1",
      "white-2",
    ]);
    let s = start.state;
    const ids = start.ids;
    for (const id of ids.slice(0, 4)) s = draw(s, "ann", id).state;
    expect(s.players["ann"]?.exploded).toBe(false);
    expect(whiteTotal(s, "ann")).toBe(6);
    const last = draw(s, "ann", ids[4] as string);
    s = last.state;
    expect(last.events).toContainEqual({
      type: "potExploded",
      player: "ann",
      chip: ids[4],
      whiteTotal: 8,
      threshold: 7,
    });
    // The exploding chip is still placed; the scoring bubble is 10.
    expect(cauldron(s, "ann").at(-1)).toEqual(["white-2", 9]);
    expect(scoringSpace(9)).toMatchObject({ coins: 10, vp: 2 });
    // No more draws.
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(actionNames(s, "ann")).toEqual([]);
    expect(reject(s, stepAction("ann", "draw"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("R-BREW-4: a white total of exactly 7 doesn't explode; coloured chips never count", () => {
    const s = brew(newGame(), "ann", ["white-3", "white-3", "white-1", "green-4", "blue-4"]);
    expect(whiteTotal(s, "ann")).toBe(7);
    expect(s.players["ann"]?.exploded).toBe(false);
    expect(actionNames(s, "ann")).toContain("stop");
  });

  it("R-BREW-3: a player may stop at any time; they are done", () => {
    let s = brew(newGame(), "ann", ["white-1"]);
    s = stop(s, "ann").state;
    expect(s.players["ann"]?.stopped).toBe(true);
    expect(actionNames(s, "ann")).toEqual([]);
    expect(s.step?.id).toBe("brew");
  });

  it("R-BREW-1: players draw independently, in any order", () => {
    let s = setBag(newGame(), "ann", ["white-1", "white-2"]).state;
    const bo = setBag(s, "bo", ["orange-1"]);
    s = draw(bo.state, "bo", bo.ids[0] as string).state;
    s = draw(s, "ann").state;
    s = draw(s, "ann").state;
    expect(s.players["ann"]?.cauldron).toHaveLength(2);
    expect(s.players["bo"]?.cauldron).toHaveLength(1);
  });

  it("R-BREW-6: brewing ends once everyone has stopped or exploded", () => {
    let s = brew(newGame(), "ann", ["white-3", "white-3", "white-2"]);
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(s.step?.id).toBe("brew");
    s = brew(s, "bo", ["orange-1"]);
    const { state, events } = stop(s, "bo");
    expect(events).toContainEqual({ type: "stepCompleted", step: "brew" });
    // Phase 3 has no evaluation yet: the round ends and round 2 brews.
    expect(state.round).toBe(2);
    expect(state.step?.id).toBe("brew");
  });

  it("R-BREW-END: chips past the last bubble land on it", () => {
    let s = edit(newGame(), (d) => {
      const ann = d.players["ann"];
      if (ann) ann.droplet = 50;
    });
    s = brew(s, "ann", ["white-3", "orange-1"]);
    expect(cauldron(s, "ann")).toEqual([
      ["white-3", 52],
      ["orange-1", 52],
    ]);
    expect(scoringSpace(52)).toMatchObject({ kind: "ladle", coins: 35, vp: 15 });
  });

  it("an empty bag leaves only stop", () => {
    const s = brew(newGame(), "ann", ["orange-1"]);
    expect(actionNames(s, "ann")).toEqual(["stop"]);
    expect(reject(s, stepAction("ann", "draw"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("rejects unknown actions and actions while a prompt is open", () => {
    const s = newGame();
    expect(reject(s, stepAction("ann", "dance"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "useFlask"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "snapBack"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "returnSetAside", "c1"))).toBe("INVALID_PAYLOAD");
  });
});

describe("the flask (R-BREW-5)", () => {
  it("returns the white just drawn, empties the flask, and drawing goes on", () => {
    const start = setBag(newGame(), "ann", ["white-3", "orange-1"]);
    let s = draw(start.state, "ann", start.ids[0] as string).state;
    expect(actionNames(s, "ann")).toEqual(["draw", "stop", "useFlask"]);
    const used = act(s, stepAction("ann", "useFlask"));
    s = used.state;
    expect(used.events).toContainEqual({ type: "flaskChanged", player: "ann", full: false });
    expect(cauldron(s, "ann")).toEqual([]);
    expect(s.players["ann"]?.bag).toContain(start.ids[0]);
    expect(s.players["ann"]?.flaskFull).toBe(false);
    s = draw(s, "ann", start.ids[1] as string).state;
    expect(cauldron(s, "ann")).toEqual([["orange-1", 1]]);
  });

  it("can't save a white that exploded the pot", () => {
    const s = brew(newGame(), "ann", ["white-3", "white-3", "white-2"]);
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(s.players["ann"]?.flaskFull).toBe(true);
    expect(reject(s, stepAction("ann", "useFlask"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("is only offered for the chip just drawn, if white, and only while full", () => {
    let s = brew(newGame(), "ann", ["white-1", "orange-1"]);
    expect(actionNames(s, "ann")).not.toContain("useFlask");
    s = brew(newGame(), "ann", ["white-1", "white-1", "white-1"]);
    s = act(s, stepAction("ann", "useFlask")).state;
    const again = setBag(s, "ann", ["white-1"]);
    s = draw(again.state, "ann", again.ids[0] as string).state;
    expect(actionNames(s, "ann")).not.toContain("useFlask");
  });
});

describe("brewing fortune cards", () => {
  it("F11: the first white placed may go back once, without using the flask", () => {
    const start = setBag(withRoundEffects(newGame(), FORTUNE_EFFECTS.snapBack), "ann", [
      "orange-1",
      "white-2",
      "white-1",
    ]);
    let s = draw(start.state, "ann", start.ids[0] as string).state;
    expect(actionNames(s, "ann")).not.toContain("snapBack");
    s = draw(s, "ann", start.ids[1] as string).state;
    expect(actionNames(s, "ann")).toContain("snapBack");
    s = act(s, stepAction("ann", "snapBack")).state;
    expect(cauldron(s, "ann")).toEqual([["orange-1", 1]]);
    expect(s.players["ann"]?.flaskFull).toBe(true);
    // Only the first white, and only once.
    s = draw(s, "ann", start.ids[2] as string).state;
    expect(actionNames(s, "ann")).not.toContain("snapBack");
    expect(reject(s, stepAction("ann", "snapBack"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("F11 isn't offered without the card", () => {
    const s = brew(newGame(), "ann", ["white-2"]);
    expect(actionNames(s, "ann")).not.toContain("snapBack");
  });

  it("F12: orange chips move one extra step", () => {
    const s = brew(withRoundEffects(newGame(), FORTUNE_EFFECTS.pumpkinParty), "ann", [
      "orange-1",
      "white-1",
      "orange-1",
    ]);
    expect(cauldron(s, "ann")).toEqual([
      ["orange-1", 2],
      ["white-1", 3],
      ["orange-1", 5],
    ]);
  });

  it("F13: the threshold is 9 this round", () => {
    const r2 = finishRound(newGame(), { effects: [FORTUNE_EFFECTS.lifeOfLuxury] });
    let s = brew(r2, "ann", ["white-3", "white-3", "white-3"]);
    expect(whiteTotal(s, "ann")).toBe(9);
    expect(s.players["ann"]?.exploded).toBe(false);
    s = brew(s, "ann", ["white-1"]);
    expect(s.players["ann"]?.exploded).toBe(true);
    // Back to 7 the round after.
    const r3 = finishRound(r2);
    expect(r3.players["ann"]?.thresholds).toEqual({});
  });
});
