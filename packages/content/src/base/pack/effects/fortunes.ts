/**
 * Fortune cards that act during brewing, evaluation or round end (RULES_SPEC §10). Phase 5 adds the
 * fortune deck and the remaining cards; these are turned on with
 * `addRoundEffect(id)` for the round their card is revealed.
 *
 * F03, F11 and F22 are markers: the rats, brew and extra-ingredient steps
 * check for them.
 */
import {
  DEFAULT_EXPLOSION_THRESHOLD,
  type EffectContext,
  type EffectDef,
  type Json,
} from "@brew/engine";
import { DATA, FORTUNE_EFFECTS, GAME_DATA, HOOK, STEP, TOPIC } from "../ids";

/** F03: rat tails count double this round (read by the rats step). */
const ratInvasion: EffectDef = { id: FORTUNE_EFFECTS.ratInvasion };

/** F11: the first white placed this round may go back to the bag (brew step action). */
const snapBack: EffectDef = { id: FORTUNE_EFFECTS.snapBack };

/** F12: every orange chip moves 1 extra step this round. */
const pumpkinParty: EffectDef = {
  id: FORTUNE_EFFECTS.pumpkinParty,
  modifyPlacement(ctx, chip) {
    if (chip.color === "orange") ctx.moveExtra(1);
  },
};

/** F13: the explosion threshold is 9 this round (OQ-10 decides how it combines with yellow 3). */
const lifeOfLuxury: EffectDef = {
  id: FORTUNE_EFFECTS.lifeOfLuxury,
  hooks: {
    [HOOK.brewStart](ctx) {
      ctx.setThreshold(FORTUNE_EFFECTS.lifeOfLuxury, 9);
    },
  },
};

/** F14: at round end, whites exactly 7 → droplet 1. */
const perfectBalance: EffectDef = {
  id: FORTUNE_EFFECTS.perfectBalance,
  hooks: {
    [HOOK.roundEnd](ctx) {
      if (ctx.whiteTotal() === 7) ctx.moveDroplet(1);
    },
  },
};

/** F15: bonus-die rollers roll twice (read by the bonusDie step). */
const doubleLuck: EffectDef = { id: FORTUNE_EFFECTS.doubleLuck };

/** F16: at round end every flask is refilled for free. */
const magicPotion: EffectDef = {
  id: FORTUNE_EFFECTS.magicPotion,
  hooks: {
    [HOOK.roundEnd](ctx) {
      ctx.setFlask(true);
    },
  },
};

/** F19: scoring bubble with a ruby → one extra ruby (rubyBubble step). */
const glitter: EffectDef = { id: FORTUNE_EFFECTS.glitter };

/** F20: scoring bubble with a ruby → 2 extra VP, even if exploded (rubyBubble step). */
const luckyStreak: EffectDef = { id: FORTUNE_EFFECTS.luckyStreak };

// ── F08 second chance ─────────────────────────────────────────────────────────

/** How many placed chips F08 protects before the decision. */
export const SECOND_CHANCE_CHIPS = 5;
/** A threshold no pot can reach: the first five chips can't explode (OQ-14). */
const SAFE_THRESHOLD = 999;

interface SecondChanceData {
  readonly placed: number;
  readonly decided: boolean;
}

function secondChanceData(ctx: EffectContext): SecondChanceData {
  return (
    (ctx.getData(DATA.secondChance) as SecondChanceData | undefined) ?? {
      placed: 0,
      decided: true,
    }
  );
}

function decide(ctx: EffectContext, placed: number): void {
  ctx.setData(DATA.secondChance, { placed, decided: true });
  // From here on the normal threshold applies (7 is neutral for "max" and "stack"):
  // continuing with too many whites explodes on the next placement.
  ctx.setThreshold(FORTUNE_EFFECTS.secondChance, DEFAULT_EXPLOSION_THRESHOLD);
  if (!ctx.state.exploded)
    ctx.prompt({ kind: "chooseOne", options: ["continue", "restart"] }, TOPIC.secondChanceDecide);
}

/**
 * F08: after your first 5 placed chips, continue or start over (once). With
 * house rule `secondChanceFirstFiveSafe` (OQ-14) those chips can't explode the
 * pot, even if the whites go over the limit (rulebook clarification, OQ-30).
 */
const secondChance: EffectDef = {
  id: FORTUNE_EFFECTS.secondChance,
  hooks: {
    [HOOK.brewStart](ctx) {
      ctx.setData(DATA.secondChance, { placed: 0, decided: false });
      if (ctx.game.houseRules.secondChanceFirstFiveSafe)
        ctx.setThreshold(FORTUNE_EFFECTS.secondChance, SAFE_THRESHOLD);
    },
    chipSettled(ctx) {
      const step = ctx.game.state.step?.id;
      if (step !== STEP.brew.id && step !== STEP.brewLockstep.id) return;
      const d = secondChanceData(ctx);
      if (d.decided || ctx.state.exploded) return;
      const placed = d.placed + 1;
      if (placed >= SECOND_CHANCE_CHIPS) decide(ctx, placed);
      else ctx.setData(DATA.secondChance, { placed, decided: false });
    },
  },
  resolve(ctx, _prompt, answer) {
    if (answer !== 1) return; // continue: normal rules from the next chip
    // Start over: placed chips back to the bag; the flask and set-aside chips stay.
    ctx.returnPlacedChipsToBag();
    ctx.game.runHook(HOOK.brewRestart, ctx.id);
    ctx.game.emit({ type: "custom", name: "secondChanceRestart", player: ctx.id });
  },
};

// ── F23 explosion gift ─────────────────────────────────────────────────────────

/** F23: each explosion this round owes the exploder's left neighbour a value-2 chip (explosionGift step). */
const explosionGift: EffectDef = {
  id: FORTUNE_EFFECTS.explosionGift,
  hooks: {
    potExploded(ctx) {
      const owed = (ctx.game.getData(GAME_DATA.explosionGift) as string[] | undefined) ?? [];
      ctx.game.setData(GAME_DATA.explosionGift, [...owed, ctx.game.leftOf(ctx.id)] as Json);
    },
  },
};

/** F22: after brewing, unexploded players may draw up to 5 and place one (extraIngredient step). */
const extraIngredient: EffectDef = { id: FORTUNE_EFFECTS.extraIngredient };

export const FORTUNE_ROUND_EFFECTS: readonly EffectDef[] = [
  ratInvasion,
  snapBack,
  pumpkinParty,
  lifeOfLuxury,
  perfectBalance,
  doubleLuck,
  magicPotion,
  glitter,
  luckyStreak,
  extraIngredient,
  secondChance,
  explosionGift,
];
