/**
 * "Mini brew": a tiny made-up game used only by engine tests. It exercises
 * every engine feature (setup hooks, auto/lockstep/sequential steps, effects,
 * prompts, placement modifiers) without depending on the real rules.
 */
import type { ContentPack, StepDef } from "../registry";
import type {
  Action,
  ActionDescriptor,
  GameSetup,
  GameState,
  Json,
  PlayerId,
  Prompt,
} from "../types";

export const brewStep: StepDef = {
  id: "brew",
  order: 20,
  kind: "lockstep",
  commitOptions: () => ["draw", "stop"],
  onCommits(ctx, commits) {
    for (const id of ctx.turnOrder()) {
      const choice = commits[id];
      if (choice === undefined) continue;
      const p = ctx.player(id);
      if (choice === "stop") {
        p.setStopped(true);
        ctx.markDone(id);
        continue;
      }
      const drawn = p.drawAndPlace();
      if (drawn === null) {
        p.setStopped(true);
        ctx.markDone(id);
      } else if (p.whiteTotal() > p.threshold()) {
        p.setExploded(true);
        ctx.emit({ type: "custom", name: "potExploded", player: id });
        ctx.markDone(id);
      }
    }
  },
};

export const scoreStep: StepDef = {
  id: "score",
  order: 40,
  kind: "sequential",
  actions: () => [{ type: "step", name: "claim" }],
  onAction(ctx, player, name) {
    if (name !== "claim") throw new Error(`unexpected action ${name}`);
    const p = ctx.player(player);
    if (!p.state.exploded) p.gainVP(p.lastPosition());
    ctx.markDone(player);
  },
};

export const miniBrew: ContentPack = {
  id: "mini",
  rounds: 3,
  maxPlayers: 4,
  supply: { "white-1": 20, "white-2": 8, "blue-1": 10, "green-1": 10, "orange-1": 10 },
  colorAvailableFrom: { green: 2 },
  board: {
    trackLastIndex: 20,
    tubes: [
      null,
      { kind: "ruby", amount: 1 },
      { kind: "vp", amount: 1 },
      { kind: "chip", color: "green", value: 1 },
      { kind: "vp", amount: 2 },
    ],
  },
  effects: [
    {
      // Placing a blue chip asks: a ruby or a VP?
      id: "blueChoice",
      afterPlace(ctx, chip) {
        if (chip.color === "blue")
          ctx.prompt({ kind: "chooseOne", options: ["ruby", "vp"] }, "blue/reward");
      },
      resolve(ctx, _prompt, answer) {
        if (answer === 0) ctx.gainRubies(1);
        else ctx.gainVP(1);
      },
    },
    {
      // Orange chips move one extra step.
      id: "orangeBoost",
      modifyPlacement(ctx, chip) {
        if (chip.color === "orange") ctx.moveExtra(1);
      },
    },
    {
      // Round effect used by tests.
      id: "doubleNext",
      hooks: {
        start(ctx) {
          ctx.multiplyNextDistance(2);
        },
      },
    },
  ],
  steps: [
    {
      id: "prep",
      order: 10,
      kind: "auto",
      enter(ctx) {
        ctx.emit({ type: "custom", name: "prep", data: ctx.round });
      },
    },
    brewStep,
    scoreStep,
    {
      id: "cleanup",
      order: 90,
      kind: "auto",
      enter(ctx) {
        for (const id of ctx.turnOrder()) ctx.player(id).returnPlacedChipsToBag();
      },
    },
  ],
  setup(ctx) {
    for (const id of ctx.turnOrder()) {
      const p = ctx.player(id);
      for (let i = 0; i < 3; i++) p.gainChip("white", 1);
      p.gainChip("white", 2);
      p.gainChip("blue", 1);
      p.gainChip("orange", 1);
    }
    ctx.activateEffect("blueChoice");
    ctx.activateEffect("orangeBoost");
  },
};

/** A second pack: inserts a simultaneous step and wraps the score step. */
export const miniExtra: ContentPack = {
  id: "mini-extra",
  requires: ["mini"],
  steps: [
    {
      id: "bonus",
      order: 30,
      kind: "simultaneous",
      actions: (ctx, player) =>
        ctx.player(player).state.exploded
          ? [{ type: "step", name: "pass" }]
          : [
              { type: "step", name: "rollRuby" },
              { type: "step", name: "pass" },
            ],
      onAction(ctx, player, name) {
        if (name === "rollRuby") {
          if (ctx.player(player).state.exploded) throw new Error("exploded players can't roll");
          if (ctx.rng.int(2) === 1) ctx.player(player).gainRubies(1);
        }
        ctx.markDone(player);
      },
    },
  ],
  stepPatches: [
    {
      kind: "wrap",
      id: "score",
      wrap: (inner) => ({
        ...inner,
        enter(ctx) {
          ctx.emit({ type: "custom", name: "scoreWrapped" });
          inner.enter?.(ctx);
        },
      }),
    },
  ],
};

export const SETUP_2P: GameSetup = {
  players: [
    { id: "ann", name: "Ann", color: "yellow" },
    { id: "bo", name: "Bo", color: "blue" },
  ],
  startPlayer: "ann",
  packs: ["mini"],
};

export const SETUP_3P: GameSetup = {
  players: [
    { id: "ann", name: "Ann", color: "yellow" },
    { id: "bo", name: "Bo", color: "blue" },
    { id: "cy", name: "Cy", color: "green" },
  ],
  packs: ["mini", "mini-extra"],
};

/** A valid answer for any prompt, chosen with `pick(n)` ∈ [0, n). */
export function answerFor(
  state: GameState,
  player: PlayerId,
  prompt: Prompt,
  pick: (n: number) => number,
): Json {
  switch (prompt.kind) {
    case "chooseOne":
      return pick(prompt.options.length);
    case "chooseNumber":
      return prompt.min + pick(prompt.max - prompt.min + 1);
    case "confirm":
      return pick(2) === 1;
    case "chooseChipFrom":
      return prompt.chips[pick(prompt.chips.length)] ?? null;
    case "chooseCauldronChip": {
      const chips = state.players[player]?.cauldron.map((c) => c.chip) ?? [];
      return chips.length && !prompt.optional ? (chips[pick(chips.length)] ?? null) : null;
    }
    case "chooseSupplyChip":
      return null;
  }
}

/** Turn a descriptor into concrete candidate actions. */
export function expand(
  state: GameState,
  player: PlayerId,
  d: ActionDescriptor,
  pick: (n: number) => number,
): Action {
  if (d.type === "answerPrompt")
    return {
      type: "answerPrompt",
      player,
      prompt: d.prompt.id,
      answer: answerFor(state, player, d.prompt, pick),
    };
  if (d.type === "commit")
    return { type: "commit", player, payload: d.payloads[pick(d.payloads.length)] ?? null };
  const payloads = d.payloads;
  return payloads && payloads.length > 0
    ? { type: "step", player, name: d.name, payload: payloads[pick(payloads.length)] ?? null }
    : { type: "step", player, name: d.name };
}
