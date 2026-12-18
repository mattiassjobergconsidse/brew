/**
 * Recipe-book presets (RULES_SPEC §8, R-SETUP-2). The lobby offers these or a
 * custom set per colour; the black book's side always follows the player
 * count, so it isn't part of a preset. The engine rejects sets outside 1–4.
 */
import { type BookSet, SET_COLORS, type SetColor } from "@brew/engine";

export type BookChoice = Readonly<Record<SetColor, BookSet>>;

export type PresetId = "firstGame" | "set2" | "set3" | "set4";

const all = (set: BookSet): BookChoice =>
  Object.fromEntries(SET_COLORS.map((c) => [c, set])) as Record<SetColor, BookSet>;

/** "First game" is every colour on set 1; the others put every colour on one set. */
export const BOOK_PRESETS: Readonly<Record<PresetId, BookChoice>> = {
  firstGame: all(1),
  set2: all(2),
  set3: all(3),
  set4: all(4),
};

/** Books for a preset, with optional per-colour changes ("custom"). */
export function booksFor(
  preset: PresetId,
  custom: Partial<Record<SetColor, BookSet>> = {},
): BookChoice {
  return { ...BOOK_PRESETS[preset], ...custom };
}
