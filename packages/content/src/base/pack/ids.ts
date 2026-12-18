/**
 * Stable IDs used by the base pack: effects, steps, player-data keys and
 * custom events. Game state stores these strings, so never rename one
 * without a state migration.
 */

/** The base pack's always-on brewing bookkeeping (flask offers, F11, yellow-1). */
export const CORE_EFFECT = "base-brew" as const;

/**
 * Fortune cards that stay active for the round (RULES_SPEC §10): every blue
 * card, plus F03 (purple, but it changes the rats step). The effect ID equals
 * the card ID.
 */
export const FORTUNE_EFFECTS = {
  ratInvasion: "F03-rat-invasion",
  secondChance: "F08-second-chance",
  snapBack: "F11-snap-back",
  pumpkinParty: "F12-pumpkin-party",
  lifeOfLuxury: "F13-life-of-luxury",
  perfectBalance: "F14-perfect-balance",
  doubleLuck: "F15-double-luck",
  magicPotion: "F16-magic-potion",
  glitter: "F19-glitter",
  luckyStreak: "F20-lucky-streak",
  extraIngredient: "F22-extra-ingredient",
  explosionGift: "F23-explosion-gift",
} as const;

/** Round steps, in pipeline order. Gaps leave room for Phase 4/5 and expansions. */
export const STEP = {
  lamp: { id: "lamp", order: 10 },
  fortune: { id: "fortune", order: 20 },
  rats: { id: "rats", order: 30 },
  brew: { id: "brew", order: 40 },
  brewLockstep: { id: "brewLockstep", order: 41 },
  extraIngredientEarly: { id: "extraIngredientEarly", order: 44 },
  redDecisions: { id: "redDecisions", order: 45 },
  extraIngredient: { id: "extraIngredient", order: 46 },
  explosionGift: { id: "explosionGift", order: 47 },
  evalStart: { id: "evalStart", order: 48 },
  bonusDie: { id: "bonusDie", order: 50 },
  chipEffects: { id: "chipEffects", order: 60 },
  rubyBubble: { id: "rubyBubble", order: 70 },
  scoreAndShop: { id: "scoreAndShop", order: 80 },
  spendRubies: { id: "spendRubies", order: 90 },
  roundEnd: { id: "roundEnd", order: 900 },
  gameEnd: { id: "gameEnd", order: 950 },
} as const;

/** Player-data keys (PlayerState.data). */
export const DATA = {
  brew: "brew",
  blue2: "blue2",
  /** Rat tails received this round (R-RAT-1); read by fortune card F05. */
  ratTails: "ratTails",
  /** Rat tails given up this round (written by fortune card F07, Phase 5). */
  ratTailsForgone: "ratTailsForgone",
  /** Scoring position fixed when evaluation starts (R-EVAL-0). */
  scoring: "scoring",
  /** F08: placements counted this round and whether the decision was made. */
  secondChance: "secondChance",
} as const;

/** Game-data keys (GameState.data). */
export const GAME_DATA = {
  /** Final ranking, written by the gameEnd step (R-END-3). */
  result: "result",
  /** The fortune deck: `{ deck: FortuneId[], next: number }` (R-SETUP-1). */
  fortune: "fortune",
  /** The card revealed this round (null if none). */
  fortuneCurrent: "fortuneCurrent",
  /** F23: players owed a value-2 chip this round, one entry per explosion. */
  explosionGift: "explosionGift",
} as const;

/** Named effect hooks the base pack calls. */
export const HOOK = {
  /** Once per player when brewing starts (F13 raises the threshold). */
  brewStart: "brewStart",
  /** Step B: evaluation-time books (green, purple, black), once per player in turn order. */
  evaluate: "evaluate",
  /** Round end, before chips go back to the bags (F14, F16). */
  roundEnd: "roundEnd",
  /** F08: a player started brewing over (chips are already back in the bag). */
  brewRestart: "brewRestart",
} as const;

/** Step action and commit names (UIs and bots use these). */
export const ACTION = {
  draw: "draw",
  stop: "stop",
  useFlask: "useFlask",
  snapBack: "snapBack",
  returnSetAside: "returnSetAside",
  placeSetAside: "placeSetAside",
  keepSetAside: "keepSetAside",
  extraDraw: "extraDraw",
  /** Exploded players choose step D (VP) or step E (buy) (R-EVAL-DE). */
  chooseVP: "chooseVP",
  chooseShop: "chooseShop",
  /** Step E: payload = list of 0–2 chip kinds `{ color, value }`. */
  buy: "buy",
  /** Final round with house rule finalRoundShop "vpAndIngredients": coins → VP instead of buying. */
  coinsToVP: "coinsToVP",
  /** Step F (R-EVAL-F). */
  buyDroplet: "buyDroplet",
  refillFlask: "refillFlask",
  doneRubies: "doneRubies",
} as const;

/** Prompt topics. */
export const TOPIC = {
  blue1Choose: "blue-1/choose",
  yellow1ReturnWhite: "yellow-1/returnWhite",
  extraIngredientChoose: "F22/choose",
  fortune: (card: string, question: string) => `${card}/${question}`,
  secondChanceDecide: "F08-second-chance/decide",
  green2Pick: "green-2/pick",
  green4Pay: "green-4/pay",
  purple1Tier: "purple-1/tier",
  purple2Exchange: "purple-2/exchange",
  purple4Tier: "purple-4/tier",
  purple4Chip: "purple-4/chip",
} as const;
