/**
 * After brewing, before evaluation (R-BREW-6):
 * - `redDecisions` (R-BOOK-RED-2): every player with set-aside chips places
 *   them, keeps them for a later round, or returns them to the bag. All at
 *   once; evaluation waits for everyone.
 * - `extraIngredient` (F22): in turn order, each unexploded player may draw up
 *   to 5 chips and, if they want, place one of them; the rest go back to the
 *   bag. Fortune-card draws carry no risk (rulebook clarification), so the
 *   placed chip never explodes the pot (OQ-24). House rule
 *   `extraIngredientTiming` (OQ-12) runs it before or after the red
 *   decisions, so there are two copies of the step.
 */
import {
  type ChipId,
  type PlayerId,
  RuleViolation,
  type StepContext,
  type StepDef,
} from "@brew/engine";
import { ACTION, FORTUNE_EFFECTS, STEP, TOPIC } from "../ids";

// ── Red set 2 decisions ───────────────────────────────────────────────────────

function hasSetAside(ctx: StepContext, player: PlayerId): boolean {
  return ctx.player(player).state.setAside.length > 0;
}

function setAsideChip(ctx: StepContext, player: PlayerId, payload: unknown): ChipId {
  if (typeof payload !== "string" || !ctx.player(player).state.setAside.includes(payload))
    throw new RuleViolation("INVALID_PAYLOAD", "expected one of your set-aside chips");
  return payload;
}

export const redDecisionsStep: StepDef = {
  ...STEP.redDecisions,
  kind: "simultaneous",
  appliesTo: (ctx) => ctx.turnOrder().some((p) => hasSetAside(ctx, p)),
  involves: hasSetAside,
  actions(ctx, player) {
    const aside = ctx.player(player).state.setAside;
    return [
      { type: "step", name: ACTION.placeSetAside, payloads: aside },
      { type: "step", name: ACTION.returnSetAside, payloads: aside },
      { type: "step", name: ACTION.keepSetAside },
    ];
  },
  onAction(ctx, player, name, payload) {
    const p = ctx.player(player);
    switch (name) {
      case ACTION.placeSetAside:
        // Normal placement, continuing from the last chip in the cauldron.
        p.placeChip(setAsideChip(ctx, player, payload));
        return;
      case ACTION.returnSetAside:
        p.returnChipToBag(setAsideChip(ctx, player, payload));
        return;
      case ACTION.keepSetAside:
        // Whatever is still set aside stays there for a later round.
        ctx.markDone(player);
        return;
      default:
        throw new RuleViolation("ACTION_NOT_ALLOWED", `unknown action ${name}`);
    }
  },
  sync(ctx) {
    // Nothing left to decide: done.
    for (const id of ctx.step.involved) if (!hasSetAside(ctx, id)) ctx.markDone(id);
  },
};

// ── F22 extra ingredient ──────────────────────────────────────────────────────

/** Most chips F22 lets a player draw. */
export const EXTRA_INGREDIENT_MAX = 5;

function extraIngredientStep(
  step: { id: string; order: number },
  timing: "beforeRedDecisions" | "afterRedDecisions",
): StepDef {
  return {
    ...step,
    kind: "sequential",
    appliesTo: (ctx) =>
      ctx.state.roundEffects.includes(FORTUNE_EFFECTS.extraIngredient) &&
      ctx.houseRules.extraIngredientTiming === timing,
    involves: (ctx, player) => !ctx.player(player).state.exploded,
    actions(ctx, player) {
      const max = Math.min(EXTRA_INGREDIENT_MAX, ctx.player(player).state.bag.length);
      return [
        {
          type: "step",
          name: ACTION.extraDraw,
          payloads: Array.from({ length: max + 1 }, (_, n) => n),
        },
      ];
    },
    onAction(ctx, player, name, payload) {
      if (name !== ACTION.extraDraw)
        throw new RuleViolation("ACTION_NOT_ALLOWED", `unknown action ${name}`);
      const p = ctx.player(player);
      const max = Math.min(EXTRA_INGREDIENT_MAX, p.state.bag.length);
      if (typeof payload !== "number" || !Number.isInteger(payload) || payload < 0 || payload > max)
        throw new RuleViolation("INVALID_PAYLOAD", `draw 0–${max} chips`);
      const drawn: ChipId[] = [];
      for (let i = 0; i < payload; i++) {
        const id = p.drawChip();
        if (id !== null) drawn.push(id);
      }
      if (drawn.length > 0) {
        ctx.prompt(
          player,
          { kind: "chooseChipFrom", chips: drawn, optional: true },
          TOPIC.extraIngredientChoose,
          { chips: drawn },
        );
      }
      ctx.markDone(player);
    },
    onPrompt(ctx, player, prompt, answer) {
      const p = ctx.player(player);
      const chips = (prompt.data as { chips: ChipId[] }).chips;
      for (const id of chips) if (id !== answer) p.returnChipToBag(id);
      // "Place it in your pot": a direct placement, so red set 2 doesn't set it
      // aside, and risk-free: no explosion (OQ-24).
      if (typeof answer === "string") p.placeChip(answer, { noExplosion: true });
    },
  };
}

export const extraIngredientEarlyStep = extraIngredientStep(
  STEP.extraIngredientEarly,
  "beforeRedDecisions",
);
export const extraIngredientStepDef = extraIngredientStep(
  STEP.extraIngredient,
  "afterRedDecisions",
);
