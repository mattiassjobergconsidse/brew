/** @brew/protocol — network message schemas, lobby types and room links (PLAN.md §6). */
import { ENGINE_API_VERSION } from "@brew/engine";

/**
 * Bump on any incompatible message change. Clients with another protocol
 * version (or another app build) are rejected with reason "version".
 */
export const PROTOCOL_VERSION = 1 as const;
export const PROTOCOL_ENGINE_API = ENGINE_API_VERSION;

export * from "./houseRules";
export * from "./lobby";
export * from "./messages";
export * from "./room";
