import type { GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  cauldron,
  draw,
  edit,
  finishRound,
  newGame,
  pastBrewing,
  reject,
  rigDraws,
  setBag,
  stepAction,
  stop,
  withRoundEffects,
} from "./__tests__/harness";
import { FORTUNE_EFFECTS, TOPIC } from "./pack/ids";

/** Ann (red set 2) draws these chips; reds go aside. Both players then stop. */
function afterBrewing(kinds: string[], opts: { boKinds?: string[]; stopAnn?: boolean } = {}) {
  const start = setBag(newGame({ books: { red: 2 } }), "ann", kinds);
  let s = start.state;
  for (const id of start.ids) s = draw(s, "ann", id).state;
  let boIds: string[] = [];
  if (opts.boKinds) {
    const bo = setBag(s, "bo", opts.boKinds);
    s = bo.state;
    boIds = bo.ids;
    for (const id of boIds) s = draw(s, "bo", id).state;
  }
  if (opts.stopAnn !== false && !s.players["ann"]?.exploded) s = stop(s, "ann").state;
  if (!s.players["bo"]?.exploded) s = stop(s, "bo").state;
  return { state: s, ids: start.ids, boIds };
}

describe("red set 2 decisions after brewing (R-BOOK-RED-2)", () => {
  it("evaluation waits while a player decides; others with nothing aside aren't involved", () => {
    const { state } = afterBrewing(["white-1", "red-2"]);
    expect(state.step?.id).toBe("redDecisions");
    expect(state.step?.involved).toEqual(["ann"]);
    expect(actionNames(state, "ann")).toEqual(["placeSetAside", "returnSetAside", "keepSetAside"]);
    expect(actionNames(state, "bo")).toEqual([]);
  });

  it("placing continues from the last chip, by the normal rules", () => {
    const { state, ids } = afterBrewing(["white-1", "red-2"]);
    const { state: s, events } = act(state, stepAction("ann", "placeSetAside", ids[1]));
    expect(events).toContainEqual({
      type: "chipPlaced",
      player: "ann",
      chip: ids[1],
      index: 3,
      distance: 2,
    });
    // Nothing left to decide: the round moves on.
    expect(pastBrewing(s, 1)).toBe(true);
  });

  it("an exploded player decides too", () => {
    const { state, ids } = afterBrewing(["red-4", "white-3", "white-3", "white-2"]);
    expect(state.players["ann"]?.exploded).toBe(true);
    expect(state.step?.id).toBe("redDecisions");
    const s = act(state, stepAction("ann", "placeSetAside", ids[0])).state;
    expect(pastBrewing(s, 1)).toBe(true);
  });

  it("kept chips stay aside through round end and can be placed in a later round", () => {
    const { state, ids } = afterBrewing(["red-1"]);
    let s = finishRound(act(state, stepAction("ann", "keepSetAside")).state);
    expect(pastBrewing(s, 1)).toBe(true);
    expect(s.players["ann"]?.setAside).toEqual([ids[0]]);
    expect(s.players["ann"]?.bag).not.toContain(ids[0]);
    // Round 2: brew a white, stop; the kept red can be placed now.
    const bag = setBag(s, "ann", ["white-2"]);
    s = draw(bag.state, "ann", bag.ids[0] as string).state;
    s = stop(stop(s, "ann").state, "bo").state;
    expect(s.step?.id).toBe("redDecisions");
    s = act(s, stepAction("ann", "placeSetAside", ids[0])).state;
    expect(s.players["ann"]?.setAside).toEqual([]);
    expect(pastBrewing(s, 2)).toBe(true);
  });

  it("set-aside chips may go back to the bag", () => {
    const { state, ids } = afterBrewing(["red-1", "red-2"]);
    let s = act(state, stepAction("ann", "returnSetAside", ids[0])).state;
    expect(s.players["ann"]?.setAside).toEqual([ids[1]]);
    s = act(s, stepAction("ann", "keepSetAside")).state;
    expect(pastBrewing(s, 1)).toBe(true);
    expect(s.players["ann"]?.bag).toContain(ids[0]);
  });

  it("everyone decides at once; the round waits for the last one", () => {
    const { state, ids, boIds } = afterBrewing(["red-1"], { boKinds: ["red-1"] });
    expect(state.step?.involved).toEqual(["ann", "bo"]);
    let s = act(state, stepAction("bo", "keepSetAside")).state;
    expect(s.step?.id).toBe("redDecisions");
    s = act(s, stepAction("ann", "placeSetAside", ids[0])).state;
    expect(pastBrewing(s, 1)).toBe(true);
    expect(s.players["bo"]?.setAside).toEqual(boIds);
  });

  it("rejects chips that aren't set aside, and unknown actions", () => {
    const { state, ids } = afterBrewing(["white-1", "red-1"]);
    expect(reject(state, stepAction("ann", "placeSetAside", ids[0]))).toBe("INVALID_PAYLOAD");
    expect(reject(state, stepAction("ann", "returnSetAside", 7))).toBe("INVALID_PAYLOAD");
    expect(reject(state, stepAction("ann", "dance"))).toBe("ACTION_NOT_ALLOWED");
  });
});

describe("F22 extra ingredient", () => {
  function f22(houseRules = {}): GameState {
    return withRoundEffects(
      newGame({ books: { red: 2 }, houseRules }),
      FORTUNE_EFFECTS.extraIngredient,
    );
  }

  it("in turn order, each unexploded player may draw up to 5 and place one; the rest go back", () => {
    let s = f22();
    const bag = setBag(s, "ann", ["orange-1", "white-1", "green-2", "blue-1"]);
    s = draw(bag.state, "ann", bag.ids[0] as string).state;
    s = stop(stop(s, "ann").state, "bo").state;
    expect(s.step?.id).toBe("extraIngredient");
    expect(s.step?.involved).toEqual(["ann", "bo"]);
    expect(actionNames(s, "ann")).toEqual(["extraDraw"]);
    expect(reject(s, stepAction("bo", "extraDraw", 0))).toBe("NOT_YOUR_TURN");
    // Ann has 3 chips left in her bag: she may draw 0–3.
    expect(reject(s, stepAction("ann", "extraDraw", 4))).toBe("INVALID_PAYLOAD");
    s = rigDraws(s, [
      { player: "ann", chip: bag.ids[2] as string },
      { player: "ann", chip: bag.ids[1] as string },
    ]);
    s = act(s, stepAction("ann", "extraDraw", 2)).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({ topic: TOPIC.extraIngredientChoose });
    s = answer(s, "ann", bag.ids[2]).state;
    expect(cauldron(s, "ann")).toEqual([
      ["orange-1", 1],
      ["green-2", 3],
    ]);
    expect(s.players["ann"]?.bag).toEqual([bag.ids[1], bag.ids[3]]);
    // Bo's turn; drawing nothing ends it.
    s = act(s, stepAction("bo", "extraDraw", 0)).state;
    expect(pastBrewing(s, 1)).toBe(true);
  });

  it("placing is optional", () => {
    let s = stop(stop(f22(), "ann").state, "bo").state;
    s = act(s, stepAction("ann", "extraDraw", 5)).state;
    const before = s.players["ann"]?.bag.length;
    s = answer(s, "ann", null).state;
    expect(s.players["ann"]?.bag.length).toBe((before ?? 0) + 5);
    expect(cauldron(s, "ann")).toEqual([]);
  });

  it("exploded players are skipped; the placed chip never explodes the pot (OQ-24)", () => {
    let s = f22();
    // Only 4 white 3s exist (R-COMP-2), so mix values.
    const ann = setBag(s, "ann", ["white-3", "white-2", "white-3"]);
    s = draw(ann.state, "ann", ann.ids[0] as string).state;
    s = draw(s, "ann", ann.ids[1] as string).state;
    s = stop(s, "ann").state;
    const bo = setBag(s, "bo", ["white-3", "white-2", "white-2", "white-1"]);
    s = bo.state;
    for (const id of bo.ids) s = draw(s, "bo", id).state;
    expect(s.players["bo"]?.exploded).toBe(true);
    expect(s.step?.involved).toEqual(["ann"]);
    s = act(s, stepAction("ann", "extraDraw", 1)).state;
    // Whites 3 + 2 + 3 = 8 would explode, but fortune-card draws carry no risk.
    const { state, events } = answer(s, "ann", ann.ids[2]);
    expect(events.some((e) => e.type === "chipPlaced" && e.chip === ann.ids[2])).toBe(true);
    expect(events.some((e) => e.type === "potExploded")).toBe(false);
    expect(state.players["ann"]?.exploded).toBe(false);
    expect(pastBrewing(state, 1)).toBe(true);
  });

  it("the placed chip's own action is not carried out (OQ-24)", () => {
    // Blue set 1 would look ahead; red set 1 would move extra past an orange.
    let s = withRoundEffects(
      newGame({ books: { blue: 1, red: 1 } }),
      FORTUNE_EFFECTS.extraIngredient,
    );
    const bag = setBag(s, "ann", ["orange-1", "blue-2", "red-1"]);
    s = draw(bag.state, "ann", bag.ids[0] as string).state;
    s = stop(stop(s, "ann").state, "bo").state;
    s = rigDraws(s, [
      { player: "ann", chip: bag.ids[1] as string },
      { player: "ann", chip: bag.ids[2] as string },
    ]);
    s = act(s, stepAction("ann", "extraDraw", 2)).state;
    const blue = answer(s, "ann", bag.ids[1]).state;
    expect(cauldron(blue, "ann")).toEqual([
      ["orange-1", 1],
      ["blue-2", 3],
    ]);
    expect(blue.players["ann"]?.prompts).toEqual([]);
    const red = answer(s, "ann", bag.ids[2]).state;
    expect(cauldron(red, "ann").at(-1)).toEqual(["red-1", 2]); // no +1 for the orange
  });

  it("OQ-12: house rule extraIngredientTiming runs it before or after the red decisions", () => {
    for (const [timing, first] of [
      ["afterRedDecisions", "redDecisions"],
      ["beforeRedDecisions", "extraIngredientEarly"],
    ] as const) {
      let s = f22({ extraIngredientTiming: timing });
      const bag = setBag(s, "ann", ["red-1", "orange-1"]);
      s = draw(bag.state, "ann", bag.ids[0] as string).state;
      s = stop(stop(s, "ann").state, "bo").state;
      expect(s.step?.id).toBe(first);
    }
  });

  it("is skipped without the card", () => {
    const s = stop(stop(newGame(), "ann").state, "bo").state;
    expect(pastBrewing(s, 1)).toBe(true);
  });

  it("rejects unknown actions", () => {
    const s = stop(stop(f22(), "ann").state, "bo").state;
    expect(reject(s, stepAction("ann", "dance"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "extraDraw", 1.5))).toBe("INVALID_PAYLOAD");
  });
});

describe("round end (Phase 3 minimal)", () => {
  it("placed chips go back to the bags; bags are whole again", () => {
    let s = newGame();
    for (let i = 0; i < 3; i++) s = draw(s, "ann").state;
    s = finishRound(edit(s, () => {}));
    expect(s.players["ann"]?.cauldron).toEqual([]);
    expect(s.players["ann"]?.bag).toHaveLength(9);
  });
});
