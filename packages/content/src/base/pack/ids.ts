/**
 * Stable IDs used by the base pack: effects, steps, player-data keys and
 * custom events. Game state stores these strings, so never rename one
 * without a state migration.
 */

/** The base pack's always-on brewing bookkeeping (flask offers, F11, yellow-1). */
export const CORE_EFFECT = "base-brew" as const;

/** Fortune cards that change brewing (RULES_SPEC §10). The rest arrive in Phase 5. */
export const FORTUNE_EFFECTS = {
  ratInvasion: "F03-rat-invasion",
  snapBack: "F11-snap-back",
  pumpkinParty: "F12-pumpkin-party",
  lifeOfLuxury: "F13-life-of-luxury",
  extraIngredient: "F22-extra-ingredient",
} as const;

/** Round steps, in pipeline order. Gaps leave room for Phase 4/5 and expansions. */
export const STEP = {
  rats: { id: "rats", order: 30 },
  brew: { id: "brew", order: 40 },
  brewLockstep: { id: "brewLockstep", order: 41 },
  extraIngredientEarly: { id: "extraIngredientEarly", order: 44 },
  redDecisions: { id: "redDecisions", order: 45 },
  extraIngredient: { id: "extraIngredient", order: 46 },
  roundEnd: { id: "roundEnd", order: 900 },
} as const;

/** Player-data keys (PlayerState.data). */
export const DATA = {
  brew: "brew",
  blue2: "blue2",
  /** Rat tails received this round (R-RAT-1); read by fortune card F05. */
  ratTails: "ratTails",
  /** Rat tails given up this round (written by fortune card F07, Phase 5). */
  ratTailsForgone: "ratTailsForgone",
} as const;

/** Named effect hooks the base pack calls. */
export const HOOK = {
  /** Once per player when brewing starts (F13 raises the threshold). */
  brewStart: "brewStart",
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
} as const;

/** Prompt topics. */
export const TOPIC = {
  blue1Choose: "blue-1/choose",
  yellow1ReturnWhite: "yellow-1/returnWhite",
  extraIngredientChoose: "F22/choose",
} as const;
