/**
 * Round end (RULES_SPEC §3, item 6), minimal Phase 3 version: placed and
 * looked-at chips go back into each bag; set-aside reds stay aside (R-BOOK-RED-2).
 * The engine itself clears rat stones, rotates the start player and starts the
 * next round. Phase 4 adds round-end fortune cards (F14, F16) and lamp effects.
 */
import type { StepDef } from "@brew/engine";
import { STEP } from "../ids";

export const roundEndStep: StepDef = {
  ...STEP.roundEnd,
  kind: "auto",
  enter(ctx) {
    for (const id of ctx.turnOrder()) ctx.player(id).returnPlacedChipsToBag();
  },
};
