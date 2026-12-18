import type { BookSet, ChipValue, IngredientColor, RoundNumber, SetColor } from "@brew/engine";

/**
 * Recipe books (RULES_SPEC §8, R-BOOK). Prices are per chip value.
 * `summary` is a short developer note in our own words; player-facing texts
 * come from the i18n dictionaries (Phase 8+).
 */

/** When a book's effect fires. */
export type BookTiming = "none" | "placement" | "evaluation";

export type BookId = "orange" | "black-2p" | "black-34p" | `${SetColor}-${BookSet}`;

export interface RecipeBook {
  readonly id: BookId;
  readonly color: IngredientColor;
  /** Set 1–4 for the five set colours; null for orange and black. */
  readonly set: BookSet | null;
  /** Rule ID in RULES_SPEC.md, used by tests and code comments. */
  readonly ruleId: string;
  readonly prices: Partial<Readonly<Record<ChipValue, number>>>;
  readonly timing: BookTiming;
  readonly summary: string;
}

/** First round in which a colour can be bought or gained (R-ROUND-LAMP). */
export const COLOR_AVAILABLE_FROM: { readonly [C in IngredientColor]: RoundNumber } = {
  orange: 1,
  black: 1,
  green: 1,
  blue: 1,
  red: 1,
  yellow: 2,
  purple: 3,
};

const p3 = (one: number, two: number, four: number) => ({ 1: one, 2: two, 4: four }) as const;

// biome-ignore format: one book per line reads like the rulebook table
export const BOOKS: readonly RecipeBook[] = [
  { id: "orange", color: "orange", set: null, ruleId: "R-BOOK-ORANGE", prices: { 1: 3 }, timing: "none", summary: "No effect." },
  { id: "black-2p", color: "black", set: null, ruleId: "R-BOOK-BLACK-2P", prices: { 1: 10 }, timing: "evaluation", summary: "Compare black chips with your opponent: equal → droplet +1; more → droplet +1 and a ruby." },
  { id: "black-34p", color: "black", set: null, ruleId: "R-BOOK-BLACK-34P", prices: { 1: 10 }, timing: "evaluation", summary: "Compare black chips with both neighbours: more than one → droplet +1; more than both → droplet +1 and a ruby." },

  { id: "blue-1", color: "blue", set: 1, ruleId: "R-BOOK-BLUE-1", prices: p3(5, 10, 19), timing: "placement", summary: "Look at as many chips as the value, may place one, return the rest." },
  { id: "blue-2", color: "blue", set: 2, ruleId: "R-BOOK-BLUE-2", prices: p3(5, 10, 19), timing: "placement", summary: "Explosion protection for the next 1/2/4 chips: keep both VP and coins." },
  { id: "blue-3", color: "blue", set: 3, ruleId: "R-BOOK-BLUE-3", prices: p3(4, 8, 14), timing: "placement", summary: "Landing on a ruby bubble gives a ruby." },
  { id: "blue-4", color: "blue", set: 4, ruleId: "R-BOOK-BLUE-4", prices: p3(5, 10, 20), timing: "placement", summary: "Landing on a ruby bubble gives VP equal to the value." },

  { id: "red-1", color: "red", set: 1, ruleId: "R-BOOK-RED-1", prices: p3(6, 10, 16), timing: "placement", summary: "Extra steps from oranges in the pot: 1–2 → +1, 3+ → +2." },
  { id: "red-2", color: "red", set: 2, ruleId: "R-BOOK-RED-2", prices: p3(4, 8, 14), timing: "placement", summary: "Set aside when drawn; after stopping, place it or keep it for a later round." },
  { id: "red-3", color: "red", set: 3, ruleId: "R-BOOK-RED-3", prices: p3(5, 9, 15), timing: "placement", summary: "Right after a white chip: extra steps equal to that white's value." },
  { id: "red-4", color: "red", set: 4, ruleId: "R-BOOK-RED-4", prices: p3(7, 11, 17), timing: "placement", summary: "With a red in the pot, white 1s move 2 steps." },

  { id: "yellow-1", color: "yellow", set: 1, ruleId: "R-BOOK-YELLOW-1", prices: p3(8, 12, 18), timing: "placement", summary: "Directly after a white chip: may return that white to the bag." },
  { id: "yellow-2", color: "yellow", set: 2, ruleId: "R-BOOK-YELLOW-2", prices: p3(9, 13, 19), timing: "placement", summary: "The next chip drawn moves double." },
  { id: "yellow-3", color: "yellow", set: 3, ruleId: "R-BOOK-YELLOW-3", prices: p3(8, 12, 18), timing: "placement", summary: "Explosion limit 8 with one yellow in the pot, 9 with three." },
  { id: "yellow-4", color: "yellow", set: 4, ruleId: "R-BOOK-YELLOW-4", prices: p3(8, 12, 18), timing: "placement", summary: "1st/2nd/3rd yellow move +1/+2/+3 extra." },

  { id: "green-1", color: "green", set: 1, ruleId: "R-BOOK-GREEN-1", prices: p3(4, 8, 14), timing: "evaluation", summary: "A ruby per green among the last two chips." },
  { id: "green-2", color: "green", set: 2, ruleId: "R-BOOK-GREEN-2", prices: p3(6, 11, 18), timing: "evaluation", summary: "A free chip per green among the last two (1→orange, 2→blue/red, 4→yellow/purple)." },
  { id: "green-3", color: "green", set: 3, ruleId: "R-BOOK-GREEN-3", prices: p3(6, 11, 21), timing: "evaluation", summary: "Whites exactly 7: move the last chip by the green total." },
  { id: "green-4", color: "green", set: 4, ruleId: "R-BOOK-GREEN-4", prices: p3(4, 8, 14), timing: "evaluation", summary: "Per green among the last two: pay 1 ruby to move the droplet 1." },

  { id: "purple-1", color: "purple", set: 1, ruleId: "R-BOOK-PURPLE-1", prices: { 1: 9 }, timing: "evaluation", summary: "By purple count: 1 → 1 VP; 2 → 1 VP + ruby; 3+ → 2 VP + droplet." },
  { id: "purple-2", color: "purple", set: 2, ruleId: "R-BOOK-PURPLE-2", prices: { 1: 12 }, timing: "evaluation", summary: "Return 1/2/3 purples for a bundle of chips, VP, rubies and droplet moves." },
  { id: "purple-3", color: "purple", set: 3, ruleId: "R-BOOK-PURPLE-3", prices: { 1: 10 }, timing: "evaluation", summary: "Each purple scores by its bubble's printed number (0–9/10–19/20–29/30+ → 0/1/2/3)." },
  { id: "purple-4", color: "purple", set: 4, ruleId: "R-BOOK-PURPLE-4", prices: { 1: 11 }, timing: "evaluation", summary: "By purple count: upgrade one cauldron chip (1→2, 2→4, or 1→4)." },
];

export function bookById(id: BookId): RecipeBook {
  const book = BOOKS.find((b) => b.id === id);
  if (!book) throw new RangeError(`unknown book ${id}`);
  return book;
}

/** The book for a set colour and set number. */
export function setBook(color: SetColor, set: BookSet): RecipeBook {
  return bookById(`${color}-${set}`);
}

/** The black book side for a player count (R-SETUP-2). */
export function blackBookFor(playerCount: number): RecipeBook {
  return bookById(playerCount === 2 ? "black-2p" : "black-34p");
}
