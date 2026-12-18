/**
 * Read-only brewing arithmetic shared by the kernel, UIs and bots: the white
 * total in a pot and the explosion threshold (R-BREW-4, house rule
 * `thresholdCombine`, OQ-10). Pure functions over plain state.
 */
import { DEFAULT_EXPLOSION_THRESHOLD } from "./domain";
import type { HouseRules } from "./houseRules";
import type { GameState, PlayerId } from "./types";

/** Combine threshold settings by source (e.g. yellow-3 and F13) into one threshold. */
export function combineThresholds(
  settings: Readonly<Record<string, number>>,
  combine: HouseRules["thresholdCombine"],
): number {
  const values = Object.values(settings);
  if (values.length === 0) return DEFAULT_EXPLOSION_THRESHOLD;
  if (combine === "max") return Math.max(DEFAULT_EXPLOSION_THRESHOLD, ...values);
  return values.reduce(
    (t, v) => t + Math.max(0, v - DEFAULT_EXPLOSION_THRESHOLD),
    DEFAULT_EXPLOSION_THRESHOLD,
  );
}

/** Sum of the white chips in a player's cauldron (0 for an unknown player). */
export function whiteTotal(state: Readonly<GameState>, player: PlayerId): number {
  const p = state.players[player];
  if (!p) return 0;
  return p.cauldron.reduce((sum, { chip }) => {
    const c = state.chips[chip];
    return c?.color === "white" ? sum + c.value : sum;
  }, 0);
}

/** A player's current explosion threshold: the pot explodes when the white total is above it. */
export function explosionThreshold(state: Readonly<GameState>, player: PlayerId): number {
  const p = state.players[player];
  if (!p) return DEFAULT_EXPLOSION_THRESHOLD;
  return combineThresholds(p.thresholds, state.options.houseRules.thresholdCombine);
}
