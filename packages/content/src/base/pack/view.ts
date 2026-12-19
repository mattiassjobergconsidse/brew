/**
 * The base pack's public table data (`ContentPack.view` → `PlayerView.packs.base`):
 * what everyone at a real table can see but the engine's generic view doesn't
 * carry. Only public facts: the fortune card on the table, rat tails, where
 * each pot scores, shop prices, the shop phase and the final result. The
 * fortune deck order and other hidden data stay out.
 */
import type { ChipColor, ChipValue, GameState, Json, PlayerId } from "@brew/engine";
import {
  blackBookFor,
  bookById,
  COLOR_AVAILABLE_FROM,
  type RecipeBook,
  setBook,
} from "../data/books";
import { type ScoringSpace, scoringSpace } from "../data/track";
import { DATA, GAME_DATA, STEP } from "./ids";
import type { Blue2Data, ScoringData } from "./playerData";
import type { GameResultEntry } from "./steps/evaluation";

export interface PlayerScoringView {
  /** Index of the last placed chip (or the start for an empty pot). */
  readonly last: number;
  readonly space: ScoringSpace;
  /** Exploded without protection: VP **or** shop (R-EVAL-DE). */
  readonly mustChoose: boolean;
  /** Blue set 2 kept this exploded pot from the choice. */
  readonly protected: boolean;
}

export interface BaseTableView {
  /** The fortune card revealed this round, or null. */
  readonly fortune: string | null;
  /** Rat tails each player received this round (R-RAT-1). */
  readonly ratTails: Readonly<Record<PlayerId, number>>;
  /** Where each pot scores; set from the start of evaluation to the round's end, else null. */
  readonly scoring: Readonly<Record<PlayerId, PlayerScoringView>> | null;
  /** Step D/E: who is choosing (exploded) and who is shopping. */
  readonly shop: Readonly<Record<PlayerId, "choose" | "shop">>;
  /** Prices of the books in play this round: colour → value → coins. */
  readonly prices: Readonly<Partial<Record<ChipColor, Partial<Record<ChipValue, number>>>>>;
  /** The final ranking once the game is over (R-END-3). */
  readonly result: readonly GameResultEntry[] | null;
}

/** Steps from the start of evaluation to the round's end: scoring positions are fixed then. */
const SCORING_STEPS: ReadonlySet<string> = new Set([
  STEP.evalStart.id,
  STEP.bonusDie.id,
  STEP.chipEffects.id,
  STEP.rubyBubble.id,
  STEP.scoreAndShop.id,
  STEP.spendRubies.id,
  STEP.roundEnd.id,
  STEP.gameEnd.id,
]);

function bookOf(state: GameState, color: ChipColor): RecipeBook | null {
  if (color === "white") return null;
  if (color === "orange") return bookById("orange");
  if (color === "black") return blackBookFor(state.seatOrder.length);
  const set = state.options.books[color];
  return set ? setBook(color, set) : null;
}

const COLORS: readonly ChipColor[] = [
  "orange",
  "green",
  "blue",
  "red",
  "yellow",
  "purple",
  "black",
];

export function baseTableView(state: Readonly<GameState>): BaseTableView {
  const ids = state.seatOrder;
  const data = (id: PlayerId) => state.players[id]?.data ?? {};
  const scoringOn = state.status === "finished" || SCORING_STEPS.has(state.step?.id ?? "");
  const scoring = scoringOn
    ? Object.fromEntries(
        ids.map((id) => {
          const s = (data(id)[DATA.scoring] ?? {
            last: 0,
            mustChoose: false,
          }) as unknown as ScoringData;
          const b = (data(id)[DATA.blue2] ?? {}) as unknown as Partial<Blue2Data>;
          const view: PlayerScoringView = {
            last: s.last,
            space: scoringSpace(s.last),
            mustChoose: s.mustChoose,
            protected: !!state.players[id]?.exploded && !!b.protected,
          };
          return [id, view];
        }),
      )
    : null;
  const phases =
    state.step?.id === STEP.scoreAndShop.id
      ? ((state.step.data["phase"] ?? {}) as Record<PlayerId, "choose" | "shop">)
      : {};
  const prices: Partial<Record<ChipColor, Partial<Record<ChipValue, number>>>> = {};
  for (const color of COLORS) {
    if (state.round < (COLOR_AVAILABLE_FROM[color as keyof typeof COLOR_AVAILABLE_FROM] ?? 1))
      continue;
    const book = bookOf(state, color);
    if (book && Object.keys(book.prices).length > 0) prices[color] = { ...book.prices };
  }
  return {
    fortune: (state.data[GAME_DATA.fortuneCurrent] as string | null | undefined) ?? null,
    ratTails: Object.fromEntries(
      ids.map((id) => [
        id,
        typeof data(id)[DATA.ratTails] === "number" ? (data(id)[DATA.ratTails] as number) : 0,
      ]),
    ),
    scoring,
    shop: { ...phases },
    prices,
    result: (state.data[GAME_DATA.result] as unknown as GameResultEntry[] | undefined) ?? null,
  };
}

/** For `ContentPack.view` (JSON-typed). */
export function baseTableViewJson(state: Readonly<GameState>): Json {
  return baseTableView(state) as unknown as Json;
}
