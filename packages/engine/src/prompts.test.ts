import { describe, expect, it } from "vitest";
import { miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { createGame } from "./engine";
import { validateAnswer } from "./prompts";
import { buildRegistry } from "./registry";
import type { GameState, Json, Prompt, PromptSpec } from "./types";

const state = createGame(SETUP_2P, buildRegistry([miniBrew]), "prompts");
const ann = state.players["ann"];
const bagChip = ann?.bag[0] as string;

function prompt(spec: PromptSpec): Prompt {
  return { ...spec, id: "p1", owner: { kind: "step", step: "brew" }, topic: "t", data: null };
}
const valid = (spec: PromptSpec, answer: Json) => () =>
  validateAnswer(state, "ann", prompt(spec), answer);

describe("prompt answer validation", () => {
  it("chooseOne: an option index", () => {
    const spec: PromptSpec = { kind: "chooseOne", options: ["a", "b"] };
    expect(valid(spec, 1)).not.toThrow();
    for (const bad of [2, -1, 0.5, "a", null]) expect(valid(spec, bad)).toThrow(/option index/);
  });

  it("chooseNumber: an integer in range", () => {
    const spec: PromptSpec = { kind: "chooseNumber", min: 1, max: 3 };
    expect(valid(spec, 3)).not.toThrow();
    for (const bad of [0, 4, 2.5, "2"]) expect(valid(spec, bad)).toThrow();
  });

  it("confirm: a boolean", () => {
    expect(valid({ kind: "confirm" }, false)).not.toThrow();
    expect(valid({ kind: "confirm" }, "yes")).toThrow();
  });

  it("chooseChipFrom: an offered chip, or null when optional", () => {
    expect(
      valid({ kind: "chooseChipFrom", chips: [bagChip], optional: false }, bagChip),
    ).not.toThrow();
    expect(valid({ kind: "chooseChipFrom", chips: [bagChip], optional: true }, null)).not.toThrow();
    expect(valid({ kind: "chooseChipFrom", chips: [bagChip], optional: false }, null)).toThrow();
    expect(valid({ kind: "chooseChipFrom", chips: [bagChip], optional: false }, "c999")).toThrow();
  });

  it("chooseCauldronChip: a matching chip in your own cauldron", () => {
    const placed = {
      ...state,
      players: {
        ...state.players,
        ann: { ...(ann as NonNullable<typeof ann>), cauldron: [{ chip: bagChip, index: 1 }] },
      },
    };
    const spec: PromptSpec = {
      kind: "chooseCauldronChip",
      filter: { colors: ["white"] },
      optional: false,
    };
    const color = state.chips[bagChip]?.color;
    const check =
      (answer: Json, s: GameState = placed) =>
      () =>
        validateAnswer(s, "ann", prompt(spec), answer);
    if (color === "white") expect(check(bagChip)).not.toThrow();
    else expect(check(bagChip)).toThrow();
    expect(check(bagChip, state)).toThrow(/your cauldron/);
    expect(() =>
      validateAnswer(state, "ann", prompt({ ...spec, optional: true }), null),
    ).not.toThrow();
  });

  it("chooseSupplyChip: an allowed kind that is still in the supply", () => {
    const spec: PromptSpec = { kind: "chooseSupplyChip", filter: { values: [1] }, optional: true };
    expect(valid(spec, { color: "green", value: 1 })).not.toThrow();
    expect(valid(spec, null)).not.toThrow();
    expect(valid(spec, { color: "white", value: 2 })).toThrow(/isn't allowed/);
    expect(valid(spec, { color: "purple", value: 1 })).toThrow(/none of that chip/);
    for (const bad of ["green", [1], { color: 3, value: 1 }])
      expect(valid(spec, bad as Json)).toThrow(/color, value/);
  });
});
