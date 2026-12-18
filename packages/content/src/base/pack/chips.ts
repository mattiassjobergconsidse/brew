/**
 * Shared chip helpers for cards and effects.
 *
 * - `gainableKinds`: which chip kinds may be gained for free (OQ-3): kinds that
 *   exist, are not white (OQ-29), whose colour is available (house rule
 *   `gainsRequireBookInPlay`) and that the supply still has.
 * - `drawToLookahead` / `returnLookahead`: the "draw N, look, return the rest"
 *   sub-flow used by F01, F09 and F22 (blue set 1 draws its own way).
 */
import {
  CHIP_COLORS,
  type ChipColor,
  type ChipId,
  type ChipValue,
  type GameApi,
  type PlayerApi,
} from "@brew/engine";
import { SUPPLY } from "../data/supply";

export interface ChipKind {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

/** Every chip kind of the base game, e.g. white 1–3, green 1/2/4, orange 1. */
export const ALL_KINDS: readonly ChipKind[] = CHIP_COLORS.flatMap((color) =>
  Object.keys(SUPPLY[color]).map((v) => ({ color, value: Number(v) as ChipValue })),
);

/**
 * Kinds that may be gained for free now (OQ-3), optionally limited by value and
 * colour. Never white: white chips aren't part of the general supply piles
 * (OQ-29; only the round-6 lamp hands them out).
 */
export function gainableKinds(
  game: GameApi,
  filter: { values?: readonly ChipValue[]; excludeColors?: readonly ChipColor[] } = {},
): ChipKind[] {
  return ALL_KINDS.filter(
    (k) =>
      k.color !== "white" &&
      (!filter.values || filter.values.includes(k.value)) &&
      !filter.excludeColors?.includes(k.color) &&
      game.colorAvailable(k.color) &&
      game.supplyCount(k.color, k.value) > 0,
  );
}

/** The next-higher value of the same colour (white 1→2→3, others 1→2→4), or null. */
export function nextValue(kind: ChipKind): ChipValue | null {
  const values = ALL_KINDS.filter((k) => k.color === kind.color)
    .map((k) => k.value)
    .sort((a, b) => a - b);
  return values.find((v) => v > kind.value) ?? null;
}

/** Draw up to `n` chips into the look-ahead area; returns what was drawn. */
export function drawToLookahead(p: PlayerApi, n: number): ChipId[] {
  const drawn: ChipId[] = [];
  for (let i = 0; i < n; i++) {
    const id = p.drawChip();
    if (id === null) break;
    drawn.push(id);
  }
  return drawn;
}

/** Put every look-ahead chip back into the bag, except `keep`. */
export function returnLookahead(p: PlayerApi, keep?: ChipId | null): void {
  for (const id of [...p.state.lookahead]) if (id !== keep) p.returnChipToBag(id);
}
