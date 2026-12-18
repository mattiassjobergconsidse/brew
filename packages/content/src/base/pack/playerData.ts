/**
 * Typed access to the base pack's per-player data (PlayerState.data, plain JSON).
 */
import type { ChipId, Json, PlayerApi } from "@brew/engine";
import { DATA } from "./ids";

/** Brewing bookkeeping, reset when brewing starts. */
export interface BrewData {
  /**
   * The white chip just placed that the flask (R-BREW-5) or F11 may return.
   * Null once another chip is drawn, or if that white exploded the pot.
   */
  readonly offer: ChipId | null;
  /** First white placed this round (F11 "snap back"). */
  readonly firstWhite: ChipId | null;
  readonly snapBackUsed: boolean;
  /** A drawn chip was set aside since the last placement (red set 2; yellow set 1 checks it). */
  readonly setAsideSincePlace: boolean;
  /** The chip being placed was chosen from a blue set 1 look-ahead (OQ-17). */
  readonly lookaheadPlacement: boolean;
}

export const EMPTY_BREW: BrewData = {
  offer: null,
  firstWhite: null,
  snapBackUsed: false,
  setAsideSincePlace: false,
  lookaheadPlacement: false,
};

/** Blue set 2 protection span (R-BOOK-BLUE-2). */
export interface Blue2Data {
  /** Placements still covered by the best active span. */
  readonly cover: number;
  /** Whether the most recent placement was covered. */
  readonly lastCovered: boolean;
  /** The pot exploded while covered this round: keep both VP and coins (Phase 4). */
  readonly protected: boolean;
}

export const EMPTY_BLUE2: Blue2Data = { cover: 0, lastCovered: false, protected: false };

function read<T extends object>(p: PlayerApi, key: string, empty: T): T {
  const v = p.getData(key);
  return v && typeof v === "object" && !Array.isArray(v)
    ? { ...empty, ...(v as Partial<T>) }
    : empty;
}

export function brewData(p: PlayerApi): BrewData {
  return read(p, DATA.brew, EMPTY_BREW);
}

export function setBrewData(p: PlayerApi, patch: Partial<BrewData>): void {
  p.setData(DATA.brew, { ...brewData(p), ...patch } as unknown as Json);
}

export function blue2Data(p: PlayerApi): Blue2Data {
  return read(p, DATA.blue2, EMPTY_BLUE2);
}

export function setBlue2Data(p: PlayerApi, patch: Partial<Blue2Data>): void {
  p.setData(DATA.blue2, { ...blue2Data(p), ...patch } as unknown as Json);
}

export function numberData(p: PlayerApi, key: string): number {
  const v = p.getData(key);
  return typeof v === "number" ? v : 0;
}

/** Where a player's pot scores this round (R-EVAL-0), fixed when evaluation starts. */
export interface ScoringData {
  /** Index of the last placed chip, or the start position for an empty pot (OQ-26). */
  readonly last: number;
  /** Where the first chip counted from (rat stone or droplet); for bonus-die ties. */
  readonly start: number;
  /** Exploded pot without blue set 2 protection: step D **or** E (R-EVAL-DE). */
  readonly mustChoose: boolean;
}

export function scoringData(p: PlayerApi): ScoringData {
  return read(p, DATA.scoring, { last: 0, start: 0, mustChoose: false });
}

export function setScoringData(p: PlayerApi, patch: Partial<ScoringData>): void {
  p.setData(DATA.scoring, { ...scoringData(p), ...patch } as unknown as Json);
}
