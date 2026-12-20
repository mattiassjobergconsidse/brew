/**
 * Network messages (PLAN.md §6.3). Every message is validated with Zod on
 * receipt; anything that doesn't parse is dropped. Views and events come from
 * the host (the authority) and are only checked for shape at the top level;
 * actions from clients are checked here and again by the engine.
 */
import type {
  Action,
  ActionDescriptor,
  EngineError,
  GameEvent,
  PlayerColor,
  PlayerId,
  PlayerView,
} from "@brew/engine";
import { z } from "zod";
import {
  type LobbyChange,
  type LobbyView,
  lobbyChangeSchema,
  lobbyViewSchema,
  playerColorSchema,
  playerIdSchema,
  playerNameSchema,
} from "./lobby";

// ── Shared pieces ─────────────────────────────────────────────────────────────

const json = z.json();
const object = <T>() =>
  z.custom<T>(
    (v) => typeof v === "object" && v !== null && !Array.isArray(v),
    "expected an object",
  );

export const actionSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("answerPrompt"),
      player: playerIdSchema,
      prompt: z.string().max(64),
      answer: json,
    })
    .strict(),
  z
    .object({
      type: z.literal("step"),
      player: playerIdSchema,
      name: z.string().max(64),
      payload: json.optional(),
    })
    .strict(),
  z.object({ type: z.literal("commit"), player: playerIdSchema, payload: json }).strict(),
]);

export const engineErrorSchema = z
  .object({ code: z.string().max(64), message: z.string() })
  .strict();

/** Why the host turned a client away. */
/**
 * - version: another protocol or app build (reload the page);
 * - full / started: no seat for a new player;
 * - bad-secret: wrong room secret;
 * - kicked: the host removed the player from the lobby;
 * - replaced: the same player connected from another tab or device.
 */
export const REJECT_REASONS = [
  "version",
  "full",
  "started",
  "bad-secret",
  "kicked",
  "replaced",
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

// ── Client → host ─────────────────────────────────────────────────────────────

export type ClientMessage =
  | {
      readonly t: "hello";
      readonly protocol: number;
      readonly build: string;
      readonly playerToken: string;
      readonly name: string;
      readonly color?: PlayerColor;
    }
  /**
   * A TV / table screen (Phase 11b): it joins without a seat and gets only the
   * spectator view. The host ignores everything else it sends but pings.
   */
  | { readonly t: "watch"; readonly protocol: number; readonly build: string }
  /**
   * A look at the lobby before joining (the join form greys out taken
   * colours and names). The host answers with one "lobby" message and keeps
   * no record of the peer.
   */
  | { readonly t: "peek"; readonly protocol: number; readonly build: string }
  | { readonly t: "intent"; readonly seq: number; readonly action: Action }
  | { readonly t: "lobby"; readonly change: LobbyChange }
  /** "Stir the pot" commit for one tick (R-BREW-SYNC). */
  | {
      readonly t: "lockstep";
      readonly round: number;
      readonly tick: number;
      readonly choice: "draw" | "stop";
    }
  | { readonly t: "ping"; readonly ts: number }
  /**
   * Host migration (Phase 18), host → host: "I took over this room as host
   * number `epoch`". A host with a lower epoch (the old host, back after the
   * takeover) stops hosting and rejoins as a player.
   */
  | { readonly t: "takeover"; readonly epoch: number };

export const clientMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("hello"),
      protocol: z.number().int(),
      build: z.string().max(64),
      playerToken: z.string().min(16).max(128),
      name: playerNameSchema,
      color: playerColorSchema.optional(),
    })
    .strict(),
  z
    .object({ t: z.literal("watch"), protocol: z.number().int(), build: z.string().max(64) })
    .strict(),
  z
    .object({ t: z.literal("peek"), protocol: z.number().int(), build: z.string().max(64) })
    .strict(),
  z.object({ t: z.literal("intent"), seq: z.number().int().min(1), action: actionSchema }).strict(),
  z.object({ t: z.literal("lobby"), change: lobbyChangeSchema }).strict(),
  z
    .object({
      t: z.literal("lockstep"),
      round: z.number().int().min(1),
      tick: z.number().int().min(0),
      choice: z.enum(["draw", "stop"]),
    })
    .strict(),
  z.object({ t: z.literal("ping"), ts: z.number() }).strict(),
  z.object({ t: z.literal("takeover"), epoch: z.number().int().min(1) }).strict(),
]);

// ── Host → client ─────────────────────────────────────────────────────────────

export type HostMessage =
  /**
   * Accepted. `lastSeq` is the last intent sequence number the host has from
   * this player, so a reloaded client carries on numbering after it.
   */
  | {
      readonly t: "welcome";
      readonly seat: PlayerId | null;
      readonly lobby: LobbyView;
      readonly lastSeq: number;
    }
  | { readonly t: "reject"; readonly reason: RejectReason }
  /** The lobby changed (players, readiness, settings, seat order). */
  | { readonly t: "lobby"; readonly lobby: LobbyView }
  /**
   * The game changed: the full redacted view, the events of the change (redacted
   * for this player) and what this player may do now.
   */
  | {
      readonly t: "state";
      readonly version: number;
      readonly view: PlayerView;
      readonly events: readonly GameEvent[];
      readonly actions: readonly ActionDescriptor[];
    }
  | {
      readonly t: "ack";
      readonly seq: number;
      readonly ok: boolean;
      readonly error?: EngineError;
    }
  | { readonly t: "pong"; readonly ts: number }
  /**
   * Host migration (Phase 18): the host's latest backup of the room, sent only
   * to the successor's device. Opaque here; `@brew/net` checks it on use.
   */
  | { readonly t: "backup"; readonly backup: Readonly<Record<string, unknown>> };

export const hostMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("welcome"),
      seat: playerIdSchema.nullable(),
      lobby: lobbyViewSchema,
      lastSeq: z.number().int().min(0),
    })
    .strict(),
  z.object({ t: z.literal("reject"), reason: z.enum(REJECT_REASONS) }).strict(),
  z.object({ t: z.literal("lobby"), lobby: lobbyViewSchema }).strict(),
  z
    .object({
      t: z.literal("state"),
      version: z.number().int().min(0),
      view: object<PlayerView>(),
      events: z.array(object<GameEvent>()),
      actions: z.array(object<ActionDescriptor>()),
    })
    .strict(),
  z
    .object({
      t: z.literal("ack"),
      seq: z.number().int(),
      ok: z.boolean(),
      error: engineErrorSchema.optional(),
    })
    .strict(),
  z.object({ t: z.literal("pong"), ts: z.number() }).strict(),
  z
    .object({ t: z.literal("backup"), backup: object<Readonly<Record<string, unknown>>>() })
    .strict(),
]);

/** Parse an incoming client message; null if it isn't a valid one. */
export function parseClientMessage(data: unknown): ClientMessage | null {
  const r = clientMessageSchema.safeParse(data);
  return r.success ? (r.data as ClientMessage) : null;
}

/** Parse an incoming host message; null if it isn't a valid one. */
export function parseHostMessage(data: unknown): HostMessage | null {
  const r = hostMessageSchema.safeParse(data);
  return r.success ? (r.data as HostMessage) : null;
}
