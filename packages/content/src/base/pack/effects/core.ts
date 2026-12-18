/**
 * Always-on brewing bookkeeping for the base game: which white chip the flask
 * or F11 may return (R-BREW-5), and the "set aside since last placement" flag
 * yellow set 1 reads.
 */
import type { ChipId, EffectDef, Json } from "@brew/engine";
import { CORE_EFFECT } from "../ids";
import { brewData, setBrewData } from "../playerData";

export const coreEffect: EffectDef = {
  id: CORE_EFFECT,
  onDraw(ctx) {
    // A new draw ends the chance to return the previous white.
    setBrewData(ctx, { offer: null });
  },
  hooks: {
    chipSettled(ctx, arg?: Json) {
      const id = arg as ChipId;
      const chip = ctx.game.chip(id);
      const brew = brewData(ctx);
      const isWhite = chip.color === "white";
      // OQ-17: a white placed from a look-ahead may be saved only if the house rule allows.
      const offerable =
        isWhite &&
        !ctx.state.exploded &&
        (!brew.lookaheadPlacement || ctx.game.houseRules.flaskOnLookaheadChips);
      setBrewData(ctx, {
        offer: offerable ? id : null,
        firstWhite: brew.firstWhite ?? (isWhite ? id : null),
        setAsideSincePlace: false,
      });
    },
  },
};
