/**
 * Lobby types and schemas: who is in the room, the seat order and the game
 * settings the host has chosen (PLAN.md Phase 7/8).
 */
import {
  type BoardSide,
  type BookSet,
  type HouseRules,
  PLAYER_COLORS,
  type PlayerColor,
  type PlayerId,
  type SetColor,
} from "@brew/engine";
import { z } from "zod";
import { partialHouseRulesSchema } from "./houseRules";

export const MAX_NAME_LENGTH = 20;

export const playerColorSchema = z.enum(PLAYER_COLORS);
export const playerNameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);
export const playerIdSchema = z.string().min(1).max(32);

const bookSetSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

export interface LobbySettings {
  readonly boardSide: BoardSide;
  readonly books: { readonly [C in SetColor]: BookSet };
  /** Only the rules the host changed; the rest are the defaults. */
  readonly houseRules: Partial<HouseRules>;
  /** A seated player, or "random" (the game seed picks). */
  readonly startPlayer: PlayerId | "random";
}

export const lobbySettingsSchema = z
  .object({
    boardSide: z.enum(["standard", "testTubes"]),
    books: z
      .object({
        green: bookSetSchema,
        blue: bookSetSchema,
        red: bookSetSchema,
        yellow: bookSetSchema,
        purple: bookSetSchema,
      })
      .strict(),
    houseRules: partialHouseRulesSchema,
    startPlayer: z.union([z.literal("random"), playerIdSchema]),
  })
  .strict();

/** "First game": standard side, every set 1, standard rules, random start player. */
export const DEFAULT_LOBBY_SETTINGS: LobbySettings = {
  boardSide: "standard",
  books: { green: 1, blue: 1, red: 1, yellow: 1, purple: 1 },
  houseRules: {},
  startPlayer: "random",
};

/** Computer players (PLAN.md Phase 18): run by the host's device. */
export const BOT_LEVELS = ["easy", "normal"] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];
export const botLevelSchema = z.enum(BOT_LEVELS);

export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: PlayerColor | null;
  readonly ready: boolean;
  readonly connected: boolean;
  /** The player whose device hosts the game. */
  readonly host: boolean;
  /** A computer player and its level, or null for a person. */
  readonly bot: BotLevel | null;
}

export const lobbyPlayerSchema = z
  .object({
    id: playerIdSchema,
    name: z.string().max(MAX_NAME_LENGTH),
    color: playerColorSchema.nullable(),
    ready: z.boolean(),
    connected: z.boolean(),
    host: z.boolean(),
    bot: botLevelSchema.nullable(),
  })
  .strict();

export interface LobbyView {
  /** Players in seat order (clockwise). */
  readonly players: readonly LobbyPlayer[];
  readonly settings: LobbySettings;
  readonly started: boolean;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  /** TV / table screens watching (Phase 11b); they take no seat. */
  readonly watchers: number;
  /**
   * Host migration (Phase 18): which player's device takes over if the host
   * disappears during a game (it gets the host's backups), or null.
   */
  readonly successor: PlayerId | null;
  /** How many times the host has moved to another device in this room (0 = the original host). */
  readonly epoch: number;
}

export const lobbyViewSchema = z
  .object({
    players: z.array(lobbyPlayerSchema).max(8),
    settings: lobbySettingsSchema,
    started: z.boolean(),
    minPlayers: z.number().int().min(1),
    maxPlayers: z.number().int().min(1),
    watchers: z.number().int().min(0),
    successor: z.string().min(1).max(16).nullable(),
    epoch: z.number().int().min(0),
  })
  .strict();

/** Names compare without case and surrounding spaces ("Bo" and " bo" are the same name). */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

/**
 * `name`, or "name 2", "name 3" … — the first that none of `taken` has
 * (each player's name is unique in a room).
 */
export function uniqueName(name: string, taken: readonly string[]): string {
  if (!taken.some((t) => sameName(t, name))) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const candidate = `${name.slice(0, MAX_NAME_LENGTH - suffix.length)}${suffix}`;
    if (!taken.some((t) => sameName(t, candidate))) return candidate;
  }
}

/** A lobby change sent by a player. The last six are accepted from the host only. */
export type LobbyChange =
  | { readonly kind: "name"; readonly name: string }
  | { readonly kind: "color"; readonly color: PlayerColor }
  | { readonly kind: "ready"; readonly ready: boolean }
  | { readonly kind: "seatOrder"; readonly order: readonly PlayerId[] }
  /** Remove a player who left before the game started. */
  | { readonly kind: "kick"; readonly player: PlayerId }
  | { readonly kind: "settings"; readonly settings: Partial<LobbySettings> }
  | { readonly kind: "start" }
  /** Add a computer player (host only, before the start; kick removes it). */
  | { readonly kind: "addBot"; readonly name: string; readonly level: BotLevel }
  /** After the game is over: back to the lobby with the same players and settings. */
  | { readonly kind: "playAgain" };

export const lobbyChangeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("name"), name: playerNameSchema }).strict(),
  z.object({ kind: z.literal("color"), color: playerColorSchema }).strict(),
  z.object({ kind: z.literal("ready"), ready: z.boolean() }).strict(),
  z.object({ kind: z.literal("seatOrder"), order: z.array(playerIdSchema).max(8) }).strict(),
  z.object({ kind: z.literal("kick"), player: playerIdSchema }).strict(),
  z.object({ kind: z.literal("settings"), settings: lobbySettingsSchema.partial() }).strict(),
  z.object({ kind: z.literal("start") }).strict(),
  z.object({ kind: z.literal("addBot"), name: playerNameSchema, level: botLevelSchema }).strict(),
  z.object({ kind: z.literal("playAgain") }).strict(),
]);
