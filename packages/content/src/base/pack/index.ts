/**
 * The base-game content pack: setup (with the shuffled fortune deck), lamps,
 * fortune cards, rats, brewing, evaluation A–F, round end and game end.
 */
import {
  type ChipKey,
  type ContentPack,
  chipKey,
  type EffectId,
  SET_COLORS,
  type SetupContext,
} from "@brew/engine";
import { BASE_PACK_ID } from "../../packId";
import { blackBookFor, COLOR_AVAILABLE_FROM } from "../data/books";
import { STARTING_BAG, STARTING_RUBIES, SUPPLY } from "../data/supply";
import { LAST_BUBBLE_INDEX } from "../data/track";
import { TUBES } from "../data/tubes";
import { BOOK_EFFECTS } from "./effects/books";
import { coreEffect } from "./effects/core";
import { FORTUNE_ROUND_EFFECTS } from "./effects/fortunes";
import { fortuneStep, shuffleFortuneDeck } from "./fortune";
import { GAME_DATA } from "./ids";
import { brewLockstepStep, brewStep } from "./steps/brew";
import {
  bonusDieStep,
  chipEffectsStep,
  evalStartStep,
  gameEndStep,
  lampStep,
  rubyBubbleStep,
  scoreAndShopStep,
  spendRubiesStep,
} from "./steps/evaluation";
import {
  explosionGiftStep,
  extraIngredientEarlyStep,
  extraIngredientStepDef,
  redDecisionsStep,
} from "./steps/postBrew";
import { ratsStep } from "./steps/rats";
import { roundEndStep } from "./steps/roundEnd";

/** The supply as engine chip keys (R-COMP-2). */
export const BASE_SUPPLY: Readonly<Record<ChipKey, number>> = Object.fromEntries(
  Object.entries(SUPPLY).flatMap(([color, values]) =>
    Object.entries(values).map(([value, count]) => [
      chipKey(color as never, Number(value) as never),
      count,
    ]),
  ),
) as Record<ChipKey, number>;

/** The recipe-book effects in play for a game (R-SETUP-2): orange, black by player count, chosen sets. */
export function bookEffectsFor(ctx: Pick<SetupContext, "options" | "turnOrder">): EffectId[] {
  const books = ctx.options.books;
  return [
    "orange",
    blackBookFor(ctx.turnOrder().length).id,
    ...SET_COLORS.map((color) => `${color}-${books[color]}`),
  ];
}

function setup(ctx: SetupContext): void {
  // R-SETUP-2: books (yellow and purple are held back by `colorAvailableFrom`).
  ctx.activateEffect(coreEffect.id);
  for (const id of bookEffectsFor(ctx)) ctx.activateEffect(id);
  // R-SETUP-4/5: each player's bag from the supply, and one ruby.
  for (const id of ctx.turnOrder()) {
    const p = ctx.player(id);
    for (const { color, value, count } of STARTING_BAG) {
      for (let i = 0; i < count; i++) {
        if (p.gainChip(color, value) === null)
          throw new Error(`supply ran out of ${color}-${value} during setup`);
      }
    }
    p.gainRubies(STARTING_RUBIES);
  }
  // R-SETUP-1: the fortune deck.
  shuffleFortuneDeck(ctx);
}

export const basePack: ContentPack = {
  id: BASE_PACK_ID,
  rounds: 9,
  minPlayers: 2,
  maxPlayers: 4,
  supply: BASE_SUPPLY,
  colorAvailableFrom: COLOR_AVAILABLE_FROM,
  board: { trackLastIndex: LAST_BUBBLE_INDEX, tubes: TUBES },
  /** Public table data: the fortune card in play this round (or null). */
  view: (state) => ({
    fortune: (state.data[GAME_DATA.fortuneCurrent] as string | null | undefined) ?? null,
  }),
  effects: [coreEffect, ...BOOK_EFFECTS, ...FORTUNE_ROUND_EFFECTS],
  steps: [
    lampStep,
    fortuneStep,
    ratsStep,
    brewStep,
    brewLockstepStep,
    extraIngredientEarlyStep,
    redDecisionsStep,
    extraIngredientStepDef,
    explosionGiftStep,
    evalStartStep,
    bonusDieStep,
    chipEffectsStep,
    rubyBubbleStep,
    scoreAndShopStep,
    spendRubiesStep,
    roundEndStep,
    gameEndStep,
  ],
  setup,
};
