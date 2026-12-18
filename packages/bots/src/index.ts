/** @brew/bots — AI players for tests, simulation and seat filling. Phase 0 placeholder. */
import { BASE_PACK_ID } from "@brew/content";
import { ENGINE_API_VERSION } from "@brew/engine";

export const BOTS_TARGET = { engine: ENGINE_API_VERSION, pack: BASE_PACK_ID } as const;
