/** @brew/protocol — network message schemas and PlayerView types. */
import { ENGINE_API_VERSION } from "@brew/engine";

export const PROTOCOL_VERSION = 1 as const;
export const PROTOCOL_ENGINE_API = ENGINE_API_VERSION;

export * from "./houseRules";
