/** Base-game content: data tables and rule helpers (RULES_SPEC.md). */
export * from "./data/bonusDie";
export * from "./data/books";
export * from "./data/fortunes";
export * from "./data/lamps";
export * from "./data/ratTails";
export * from "./data/rewards";
export * from "./data/supply";
export * from "./data/track";
export * from "./data/tubes";
export * from "./pack/ids";
export { BASE_SUPPLY, basePack, bookEffectsFor } from "./pack/index";
export * from "./pack/playerData";
export { isLockstepRound } from "./pack/steps/brew";
export {
  affordablePurchases,
  bonusDieRollers,
  bookFor,
  COINS_PER_VP,
  type GameResultEntry,
  RUBIES_PER_USE,
  type ShopChip,
  scoringSpaceOf,
  shopPrice,
} from "./pack/steps/evaluation";
export { EXTRA_INGREDIENT_MAX } from "./pack/steps/postBrew";
export { ratTailsThisRound } from "./pack/steps/rats";
export * from "./rules/ratTails";
