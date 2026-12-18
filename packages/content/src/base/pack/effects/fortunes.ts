/**
 * Fortune cards that act during brewing, evaluation or round end (RULES_SPEC §10). Phase 5 adds the
 * fortune deck and the remaining cards; these are turned on with
 * `addRoundEffect(id)` for the round their card is revealed.
 *
 * F03, F11 and F22 are markers: the rats, brew and extra-ingredient steps
 * check for them.
 */
import type { EffectDef } from "@brew/engine";
import { FORTUNE_EFFECTS, HOOK } from "../ids";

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
];
