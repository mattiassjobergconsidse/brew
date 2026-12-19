/**
 * The app's one network session (host or player), kept outside React so it
 * survives page changes. Pages read it with `useSession()` and render the
 * `ClientRuntime` snapshot; the host's own UI is a normal client on a
 * loopback, so host and players see the same lobby.
 */
import { type Bot, createHeuristicBot, createRandomBot } from "@brew/bots";
import { basePack } from "@brew/content";
import { buildRegistry } from "@brew/engine";
import {
  ClientRuntime,
  combineTransports,
  createBroadcastChannelTransport,
  createTrysteroTransport,
  type HostOptions,
  HostRuntime,
  type HostStore,
  IndexedDbHostStore,
  LoopbackNetwork,
  loadDefaultStrategies,
  peekLobby,
  type Transport,
  type TrysteroTransport,
} from "@brew/net";
import { DEFAULT_LOBBY_SETTINGS, type LobbyView, newRoom, type RoomRef } from "@brew/protocol";
import { useSyncExternalStore } from "react";
import { BUILD_ID } from "../build";
import { appId, type NetMode, turnServers } from "./config";
import { newToken, type Profile, playerToken } from "./identity";
import { loadHouseRules } from "./prefs";
import { type Route, routeOf } from "./route";

export const REGISTRY = buildRegistry([basePack]);

/**
 * The build a joining client reports. Only in the test transport (`net=tabs`,
 * never over the internet) can `&build=…` in the link pretend to be another
 * version, so the browser tests can check the version-mismatch screen.
 */
export function clientBuild(net: NetMode, hash: string = globalThis.location?.hash ?? ""): string {
  if (net !== "tabs") return BUILD_ID;
  const query = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "";
  return new URLSearchParams(query).get("build") || BUILD_ID;
}

export interface Diagnostics {
  readonly net: NetMode;
  /** Signaling strategies in use ("tabs" for BroadcastChannel). */
  readonly strategies: readonly string[];
  readonly peers: readonly string[];
  readonly fallbacks: number;
  readonly routes: readonly { readonly peer: string; readonly route: Route }[];
}

interface BaseSession {
  readonly room: RoomRef;
  readonly net: NetMode;
  readonly client: ClientRuntime;
  diagnostics(): Promise<Diagnostics>;
  close(): void;
}

export interface HostSession extends BaseSession {
  readonly kind: "host";
  readonly host: HostRuntime;
}

export interface PlayerSession extends BaseSession {
  readonly kind: "player";
}

/** A TV / table screen (Phase 11b): no seat, spectator views only. */
export interface TvSession extends BaseSession {
  readonly kind: "tv";
}

export type Session = HostSession | PlayerSession | TvSession;

let current: Session | null = null;
const listeners = new Set<() => void>();

function setSession(s: Session | null): void {
  current?.close();
  current = s;
  for (const l of listeners) l();
}

export function getSession(): Session | null {
  return current;
}

export function endSession(): void {
  setSession(null);
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSession,
    () => null,
  );
}

async function networkTransport(net: NetMode, room: RoomRef, mode: "host" | "client") {
  if (net === "tabs")
    return createBroadcastChannelTransport({ ...room, self: newToken().slice(0, 12) });
  return createTrysteroTransport({
    appId: appId(window.location),
    ...room,
    mode,
    strategies: await loadDefaultStrategies(),
    turnConfig: turnServers(import.meta.env),
  });
}

function diagnose(net: NetMode, transport: Transport): () => Promise<Diagnostics> {
  return async () => {
    if (net === "tabs")
      return { net, strategies: ["tabs"], peers: transport.peers(), fallbacks: 0, routes: [] };
    const t = transport as TrysteroTransport;
    const d = t.diagnostics();
    const routes = await Promise.all(
      [...t.peerConnections()].map(async ([peer, pc]) => ({ peer, route: await routeOf(pc) })),
    );
    return { net, strategies: d.strategies, peers: d.peers, fallbacks: d.fallbacks, routes };
  };
}

export interface HostStart {
  readonly net: NetMode;
  readonly profile: Profile;
  /** Resume this room from the device's store (after a reload) instead of making a new one. */
  readonly resume?: RoomRef;
  readonly store?: HostStore;
}

/** Make (or resume) a room on this device and join it as its first player. */
export async function startHosting(opts: HostStart): Promise<HostSession> {
  const store = opts.store ?? new IndexedDbHostStore();
  const snapshot = opts.resume ? await store.load(opts.resume.roomId) : null;
  if (opts.resume && !snapshot) throw new Error("no saved room");
  const room = snapshot
    ? { roomId: snapshot.roomId, secret: snapshot.secret }
    : newRoom((n) => crypto.getRandomValues(new Uint8Array(n)));
  const hostToken = snapshot?.hostToken ?? playerToken(opts.net);
  const network = await networkTransport(opts.net, room, "host");
  const loop = new LoopbackNetwork();
  const hostOptions = {
    transport: combineTransports([network, loop.connect("host")]),
    registry: REGISTRY,
    ...room,
    build: BUILD_ID,
    hostToken,
    store,
    initialSettings: { ...DEFAULT_LOBBY_SETTINGS, houseRules: await loadHouseRules() },
    botMove: computerPlayers(room.roomId),
  };
  const host = snapshot ? new HostRuntime(hostOptions, snapshot) : new HostRuntime(hostOptions);
  const me = snapshot?.players.find((p) => p.token === hostToken);
  const client = new ClientRuntime({
    transport: loop.connect("me"),
    playerToken: hostToken,
    name: me?.name ?? opts.profile.name,
    ...(opts.profile.color ? { color: opts.profile.color } : {}),
    build: BUILD_ID,
  });
  const session: HostSession = {
    kind: "host",
    room,
    net: opts.net,
    host,
    client,
    diagnostics: diagnose(opts.net, network),
    close: () => {
      client.close();
      host.close();
      network.close();
    },
  };
  setSession(session);
  return session;
}

/** A look at a room's lobby before joining (taken colours and names). */
export interface RoomPeek {
  /** The connection, handed to `joinRoom` so the room isn't joined twice. */
  readonly transport: Transport;
  /** Stop peeking (the connection stays open). */
  stop(): void;
}

export async function peekRoom(
  room: RoomRef,
  net: NetMode,
  onLobby: (lobby: LobbyView) => void,
): Promise<RoomPeek> {
  const transport = await networkTransport(net, room, "client");
  const stop = peekLobby({ transport, build: clientBuild(net), onLobby });
  return { transport, stop };
}

/** Join someone else's room as a player (over the peek's connection, if there was one). */
export async function joinRoom(
  room: RoomRef,
  net: NetMode,
  profile: Profile,
  existing?: Transport,
): Promise<PlayerSession> {
  const network = existing ?? (await networkTransport(net, room, "client"));
  const client = new ClientRuntime({
    transport: network,
    playerToken: playerToken(net),
    name: profile.name,
    ...(profile.color ? { color: profile.color } : {}),
    build: clientBuild(net),
  });
  const session: PlayerSession = {
    kind: "player",
    room,
    net,
    client,
    diagnostics: diagnose(net, network),
    close: () => {
      client.close();
      network.close();
    },
  };
  setSession(session);
  return session;
}

/** Watch a room from a TV / big screen: no seat, nothing secret, nothing to do. */
export async function watchRoom(room: RoomRef, net: NetMode): Promise<TvSession> {
  const network = await networkTransport(net, room, "client");
  const client = new ClientRuntime({
    transport: network,
    playerToken: newToken(),
    name: "TV",
    build: clientBuild(net),
    role: "spectator",
  });
  const session: TvSession = {
    kind: "tv",
    room,
    net,
    client,
    diagnostics: diagnose(net, network),
    close: () => {
      client.close();
      network.close();
    },
  };
  setSession(session);
  return session;
}

/**
 * Computer players (Phase 18), run on the host's device: "easy" picks any
 * legal move at random, "normal" is the heuristic bot (draws while the risk of
 * exploding is under 25 %, buys by value). One brain per seat, seeded by the
 * room and seat so a restored game keeps the same personalities.
 */
export function computerPlayers(roomId: string): NonNullable<HostOptions["botMove"]> {
  const brains = new Map<string, Bot>();
  return (input) => {
    const key = `${input.player}:${input.level}`;
    let brain = brains.get(key);
    if (!brain) {
      const seed = `${roomId}:${input.player}`;
      brain = input.level === "easy" ? createRandomBot(seed) : createHeuristicBot({ seed });
      brains.set(key, brain);
    }
    return brain.decide(input);
  };
}

/** The latest saved room on this device, to offer "resume" on the start screen. */
export async function savedRoom(
  store: HostStore = new IndexedDbHostStore(),
): Promise<RoomRef | null> {
  try {
    const s = await store.latest();
    return s ? { roomId: s.roomId, secret: s.secret } : null;
  } catch {
    return null;
  }
}
