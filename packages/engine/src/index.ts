/**
 * @brew/engine — pure, deterministic game engine (PLAN.md §5).
 * No DOM, no network, no clocks, no Math.random (see AGENTS.md "Purity rules").
 *
 * Start here: `buildRegistry(packs)` → `createGame(setup, registry, seed)` →
 * `applyAction(state, action, registry)` / `legalActions(...)` / `viewFor(...)`.
 */
export const ENGINE_API_VERSION = 2 as const;

export { combineThresholds, explosionThreshold, whiteTotal } from "./brewMath";
export type {
  ChipRef,
  DrawContext,
  EffectContext,
  GameApi,
  PlacementContext,
  PlayerApi,
  SetupContext,
  StepContext,
} from "./contexts";
export * from "./domain";
export {
  type ActionResult,
  applyAction,
  chipCensus,
  chipLocationsConsistent,
  createGame,
  createGameWithEvents,
  isJsonValue,
  legalActions,
  replay,
} from "./engine";
export * from "./houseRules";
export {
  type BoardDef,
  buildRegistry,
  type ContentPack,
  type ContentRegistry,
  type EffectDef,
  RegistryError,
  type StepDef,
  type StepKind,
  type StepPatch,
} from "./registry";
export { nextUint32, Rng, seedRng } from "./rng";
export { leftOf, rightOf, turnOrder } from "./seats";
export * from "./types";
export * from "./view";
