/**
 * Round end (RULES_SPEC §3, item 6): round-end fortune cards (F14, F16) via the
 * `roundEnd` hook, then placed and looked-at chips go back into each bag;
 * set-aside reds stay aside (R-BOOK-RED-2). The engine itself clears rat
 * stones, rotates the start player and starts the next round.
 */
import type { StepDef } from "@brew/engine";
import { HOOK, STEP } from "../ids";

export const roundEndStep: StepDef = {
  ...STEP.roundEnd,
  kind: "auto",
  enter(ctx) {
    for (const id of ctx.turnOrder()) ctx.runHook(HOOK.roundEnd, id);
    for (const id of ctx.turnOrder()) ctx.player(id).returnPlacedChipsToBag();
  },
};
