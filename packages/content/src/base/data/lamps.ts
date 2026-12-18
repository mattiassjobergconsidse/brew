import type { RoundNumber } from "@brew/engine";

/**
 * What happens at the start of each round (RULES_SPEC R-ROUND-LAMP), printed
 * on the score board's lamps.
 */
export type LampEffect =
  | { readonly kind: "bookEntersPlay"; readonly color: "yellow" | "purple" }
  | { readonly kind: "everyoneGainsChip"; readonly color: "white"; readonly value: 1 }
  | { readonly kind: "finalRound" };

export const LAMPS: { readonly [R in RoundNumber]: readonly LampEffect[] } = {
  1: [],
  2: [{ kind: "bookEntersPlay", color: "yellow" }],
  3: [{ kind: "bookEntersPlay", color: "purple" }],
  4: [],
  5: [],
  6: [{ kind: "everyoneGainsChip", color: "white", value: 1 }],
  7: [],
  8: [],
  // Lockstep drawing ("stir the pot") and the coin/ruby → VP conversion (R-BREW-SYNC, R-END-2).
  9: [{ kind: "finalRound" }],
};
