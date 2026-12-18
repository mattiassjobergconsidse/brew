/**
 * Rats (RULES_SPEC §4, R-RAT): from round 2, every player behind the leader
 * puts their rat stone as many bubbles past their droplet as there are rat
 * tails between their score and the leader's.
 */
import type { GameApi, PlayerId, StepDef } from "@brew/engine";
import { ratTailsBetween } from "../../rules/ratTails";
import { DATA, FORTUNE_EFFECTS, STEP } from "../ids";
import { numberData } from "../playerData";

/**
 * Rat tails `player` receives this round: tails to the leader's score (R-RAT-3),
 * doubled under F03. Fortune cards F05 and F07 use this too.
 */
export function ratTailsThisRound(game: GameApi, player: PlayerId): number {
  const scores = game.turnOrder().map((id) => game.player(id).state.score);
  const leader = Math.max(...scores);
  const tails = ratTailsBetween(game.player(player).state.score, leader);
  return game.state.roundEffects.includes(FORTUNE_EFFECTS.ratInvasion) ? tails * 2 : tails;
}

export const ratsStep: StepDef = {
  ...STEP.rats,
  kind: "auto",
  appliesTo: (ctx) => ctx.round >= 2,
  enter(ctx) {
    for (const id of ctx.turnOrder()) {
      const p = ctx.player(id);
      // F07 (Phase 5) may have given some tails up for rubies.
      const forgone = numberData(p, DATA.ratTailsForgone);
      const tails = Math.max(0, ratTailsThisRound(ctx, id) - forgone);
      p.setData(DATA.ratTails, tails);
      p.setData(DATA.ratTailsForgone, 0);
      if (tails === 0) {
        p.setRatStone(null);
        continue;
      }
      // R-RAT-2: the first chip this round counts from the rat stone.
      const position = p.state.droplet + tails;
      p.setRatStone(position);
      ctx.emit({ type: "custom", name: "ratStonePlaced", player: id, data: { tails, position } });
    }
  },
};
