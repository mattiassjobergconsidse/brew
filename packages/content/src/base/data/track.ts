/**
 * Cauldron track (RULES_SPEC §6, R-TRACK). Identical on all four boards.
 * The scoring bubble is the one right after the last placed chip; its printed
 * number is the coins, its tag the VP, and some bubbles grant a ruby.
 */

export interface TrackSpace {
  /** Position from the centre (0 = start bubble). */
  readonly index: number;
  /** Printed number = coins for buying. */
  readonly coins: number;
  /** Victory points on the parchment tag (0 where there is no tag). */
  readonly vp: number;
  /** Ruby symbol on this bubble. */
  readonly ruby: boolean;
}

// [coins, vp, ruby] for index 0..52.
// biome-ignore format: keep the table readable
const RAW: readonly (readonly [number, number, 0 | 1])[] = [
  [0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [5, 0, 1],
  [6, 1, 0], [7, 1, 0], [8, 1, 0], [9, 1, 1], [10, 2, 0], [11, 2, 0], [12, 2, 0], [13, 2, 1], [14, 3, 0],
  [15, 3, 0], [15, 3, 1], [16, 3, 0], [16, 4, 0], [17, 4, 0], [17, 4, 1], [18, 4, 0], [18, 5, 0],
  [19, 5, 0], [19, 5, 1], [20, 5, 0], [20, 6, 0], [21, 6, 0], [21, 6, 1],
  [22, 7, 0], [22, 7, 1], [23, 7, 0], [23, 8, 0], [24, 8, 0], [24, 8, 1], [25, 9, 0], [25, 9, 1],
  [26, 9, 0], [26, 10, 0], [27, 10, 0], [27, 10, 1], [28, 11, 0], [28, 11, 1], [29, 11, 0],
  [29, 12, 0], [30, 12, 0], [30, 12, 1], [31, 12, 0], [31, 13, 0], [32, 13, 0], [32, 13, 1],
  [33, 14, 0], [33, 14, 1],
];

export const TRACK: readonly TrackSpace[] = RAW.map(([coins, vp, ruby], index) => ({
  index,
  coins,
  vp,
  ruby: ruby === 1,
}));

/** Index of the last bubble a chip can occupy (R-BREW-END). */
export const LAST_BUBBLE_INDEX = TRACK.length - 1;

/** Scoring position when a chip lands on or past the last bubble (R-BREW-END). */
export const LADLE = { coins: 35, vp: 15, ruby: false } as const;

/** Spiral rings for drawing the cauldron (inclusive index ranges, centre outwards). */
export const TRACK_RINGS: readonly (readonly [number, number])[] = [
  [0, 5],
  [6, 14],
  [15, 28],
  [29, 52],
];

export type ScoringSpace =
  ({ readonly kind: "bubble" } & TrackSpace) | ({ readonly kind: "ladle" } & typeof LADLE);

/**
 * The scoring space for a cauldron whose last placed chip is at `lastChipIndex`
 * (R-TRACK, R-BREW-END): the next bubble, or the ladle once the track is full.
 */
export function scoringSpace(lastChipIndex: number): ScoringSpace {
  if (!Number.isInteger(lastChipIndex) || lastChipIndex < 0) {
    throw new RangeError(`invalid chip index ${lastChipIndex}`);
  }
  const next = lastChipIndex + 1;
  const space = TRACK[next];
  if (next > LAST_BUBBLE_INDEX || !space) return { kind: "ladle", ...LADLE };
  return { kind: "bubble", ...space };
}
