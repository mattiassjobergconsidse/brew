/**
 * @brew/engine — pure, deterministic game engine.
 * No DOM, no network, no clocks, no Math.random (see AGENTS.md "Purity rules").
 * The reducer API arrives in Phase 2 (PLAN.md §5).
 */
export const ENGINE_API_VERSION = 0 as const;

export type PackId = string;

export * from "./domain";
export * from "./houseRules";
