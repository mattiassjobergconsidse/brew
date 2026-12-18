import { describe, expect, it } from "vitest";
import { miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { applyAction, createGame, legalActions } from "./engine";
import { buildRegistry, type ContentPack, type StepDef } from "./registry";
import { type Action, chipKey, type GameState, parseChipKey } from "./types";

/** A sequential step that uses every StepContext method and raises a step-owned prompt. */
const askStep: StepDef = {
  id: "ask",
  order: 30,
  kind: "sequential",
  enter(ctx) {
    ctx.setStepData("asked", 0);
    expect(ctx.getStepData("asked")).toBe(0);
    expect(ctx.step.id).toBe("ask");
    expect(ctx.options.boardSide).toBe("standard");
    expect(ctx.houseRules.finalRoundShop).toBe("vpOnly");
    expect(ctx.round).toBeGreaterThanOrEqual(1);
    expect(ctx.leftOf("ann")).toBe("bo");
    expect(ctx.rightOf("ann")).toBe("bo");
    expect(ctx.supplyCount("white", 1)).toBeGreaterThanOrEqual(0);
    expect(ctx.colorAvailable("orange")).toBe(true);
    const anyChip = ctx.state.players["ann"]?.bag[0];
    if (anyChip) expect(ctx.chip(anyChip).id).toBe(anyChip);
    ctx.setData("note", "hello");
    expect(ctx.getData("note")).toBe("hello");
    expect(ctx.rng.int(3)).toBeLessThan(3);
    ctx.addRoundEffect("doubleNext");
  },
  onTurn(ctx, player) {
    ctx.prompt(player, { kind: "confirm" }, "ask/sure");
    ctx.setStepData("asked", (ctx.getStepData("asked") as number) + 1);
  },
  onPrompt(ctx, player, prompt, answer) {
    expect(prompt.topic).toBe("ask/sure");
    if (answer === true) ctx.player(player).gainVP(1);
    expect(ctx.isDone(player)).toBe(false);
    ctx.markDone(player);
    expect(ctx.isDone(player)).toBe(true);
    expect(ctx.isDone("nobody")).toBe(true);
  },
  exit(ctx) {
    ctx.emit({ type: "custom", name: "askDone", data: ctx.getStepData("asked") ?? null });
  },
};

const askPack: ContentPack = { id: "ask", requires: ["mini"], steps: [askStep] };
const REG = buildRegistry([miniBrew, askPack]);
const setup = { ...SETUP_2P, packs: ["mini", "ask"] };

function act(state: GameState, action: Action): GameState {
  const r = applyAction(state, action, REG);
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}

describe("StepContext and step-owned prompts", () => {
  it("routes step prompts to onPrompt, one player at a time", () => {
    let s = createGame(setup, REG, "ask");
    s = act(s, { type: "commit", player: "ann", payload: "stop" });
    s = act(s, { type: "commit", player: "bo", payload: "stop" });
    expect(s.step?.id).toBe("ask");
    expect(s.roundEffects).toEqual(["doubleNext"]);

    const annPrompt = s.players["ann"]?.prompts[0];
    expect(annPrompt?.owner).toEqual({ kind: "step", step: "ask" });
    expect(s.players["bo"]?.prompts).toHaveLength(0);
    expect(legalActions(s, "bo", REG)).toEqual([]);

    s = act(s, {
      type: "answerPrompt",
      player: "ann",
      prompt: annPrompt?.id as string,
      answer: true,
    });
    const boPrompt = s.players["bo"]?.prompts[0];
    expect(boPrompt).toBeDefined();
    const r = applyAction(
      s,
      { type: "answerPrompt", player: "bo", prompt: boPrompt?.id as string, answer: false },
      REG,
    );
    if (!r.ok) throw new Error(r.error.message);
    expect(r.events).toContainEqual({ type: "custom", name: "askDone", data: 2 });
    expect(r.state.players["ann"]?.score).toBe(1);
    expect(r.state.step?.id).toBe("score");
  });

  it("step actions are rejected in steps that don't take them", () => {
    const s = createGame(setup, REG, "ask");
    const r = applyAction(s, { type: "step", player: "ann", name: "draw" }, REG);
    expect(r.ok ? null : r.error.code).toBe("ACTION_NOT_ALLOWED");
    const commitInSequential = applyAction(
      act(act(s, { type: "commit", player: "ann", payload: "stop" }), {
        type: "commit",
        player: "bo",
        payload: "stop",
      }),
      { type: "commit", player: "ann", payload: "draw" },
      REG,
    );
    expect(commitInSequential.ok ? null : commitInSequential.error.code).toBe("PROMPT_PENDING");
  });
});

describe("chip keys", () => {
  it("round-trips colour and value", () => {
    expect(chipKey("blue", 4)).toBe("blue-4");
    expect(parseChipKey("blue-4")).toEqual({ color: "blue", value: 4 });
  });
});
