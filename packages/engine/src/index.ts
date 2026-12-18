/**
 * @brew/engine — pure, deterministic game engine.
 * No DOM, no network, no clocks, no Math.random (see AGENTS.md "Purity rules").
 * Phase 0 placeholder: real API arrives in Phase 2 (PLAN.md §5).
 */
export const ENGINE_API_VERSION = 0 as const;

export type PackId = string;

/** Default white-chip explosion threshold (RULES_SPEC R-BREW-4). */
export const DEFAULT_EXPLOSION_THRESHOLD = 7 as const;
