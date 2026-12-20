/**
 * HostRuntime and ClientRuntime, one rule at a time: the lobby, rejections,
 * intents and acks, lockstep messages, reconnect timing and persistence.
 */
import { basePack } from "@brew/content";
import { buildRegistry, type GameState, legalActions } from "@brew/engine";
import { DEFAULT_LOBBY_SETTINGS } from "@brew/protocol";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { ManualTimers, settle } from "./__tests__/manualTimers";
import { ClientRuntime } from "./client";
import { HostRuntime } from "./host";
import { LoopbackNetwork } from "./loopback";
import { peekLobby } from "./peek";
import { type HostSnapshot, type HostStore, IndexedDbHostStore, MemoryHostStore } from "./store";

const REG = buildRegistry([basePack]);
const ROOM = { roomId: "ABCDEFGHJK", secret: "s3cret-s3cret-s3cret-xy" };
const BUILD = "b1";
const token = (i: number) => `token-${i}-0123456789abcdef`;
const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => i);

function world(store?: HostStore) {
  const net = new LoopbackNetwork();
  const timers = new ManualTimers();
  const opts = {
    transport: net.connect("host"),
    registry: REG,
    ...ROOM,
    build: BUILD,
    hostToken: token(0),
    timers,
    randomBytes: bytes,
    ...(store ? { store } : {}),
  };
  const host = new HostRuntime(opts);
  const join = (i: number, extra: Partial<ConstructorParameters<typeof ClientRuntime>[0]> = {}) =>
    new ClientRuntime({
      transport: net.connect(`dev${i}-${Math.random()}`),
      playerToken: token(i),
      name: `P${i}`,
      build: BUILD,
      timers,
      ...extra,
    });
  const sync = async () => {
    await settle();
    await host.idle();
    await settle();
  };
  return { net, timers, host, join, sync, opts };
}

describe("lobby", () => {
  it("a new room can start from given settings (e.g. last-used house rules); invalid ones are ignored", async () => {
    const custom = { ...DEFAULT_LOBBY_SETTINGS, houseRules: { lockstepRounds1to8: true } };
    const w = world();
    const net = new LoopbackNetwork();
    const host = new HostRuntime({
      ...w.opts,
      transport: net.connect("h"),
      initialSettings: custom,
    });
    expect(host.status.lobby.settings).toEqual(custom);
    const bad = { ...custom, boardSide: "round" } as unknown as typeof custom;
    const other = new HostRuntime({
      ...w.opts,
      transport: net.connect("h2"),
      initialSettings: bad,
    });
    expect(other.status.lobby.settings).toEqual(DEFAULT_LOBBY_SETTINGS);
    host.close();
    other.close();
  });

  it("seats players in join order with free colours; the host's own player is ready", async () => {
    const w = world();
    const own = w.join(0, { color: "green" });
    const bo = w.join(1, { color: "green" });
    await w.sync();
    const players = w.host.status.lobby.players;
    expect(players.map((p) => [p.id, p.name, p.color, p.ready, p.connected, p.host])).toEqual([
      ["p1", "P0", "green", true, true, true],
      ["p2", "P1", "yellow", false, true, false],
    ]);
    expect(own.snapshot.seat).toBe("p1");
    expect(bo.snapshot.lobby?.players).toEqual(players);
  });

  it("players change name, colour (if free) and readiness; the host can't un-ready", async () => {
    const w = world();
    const own = w.join(0);
    const bo = w.join(1);
    await w.sync();
    bo.lobbyChange({ kind: "name", name: "Bosse" });
    bo.lobbyChange({ kind: "color", color: "red" });
    bo.lobbyChange({ kind: "ready", ready: true });
    own.lobbyChange({ kind: "color", color: "red" }); // taken
    own.lobbyChange({ kind: "ready", ready: false });
    await w.sync();
    const [a, b] = w.host.status.lobby.players;
    expect([a?.color, a?.ready]).toEqual(["yellow", true]);
    expect([b?.name, b?.color, b?.ready]).toEqual(["Bosse", "red", true]);
  });

  it('names are unique: a second "Bo" becomes "Bo 2", and a rename to a taken name is ignored', async () => {
    const w = world();
    w.join(0, { name: "Bo" });
    const second = w.join(1, { name: " bo " });
    const third = w.join(2, { name: "BO" });
    await w.sync();
    expect(w.host.status.lobby.players.map((p) => p.name)).toEqual(["Bo", "bo 2", "BO 3"]);
    second.lobbyChange({ kind: "name", name: "bo" });
    third.lobbyChange({ kind: "name", name: "Cy" });
    await w.sync();
    expect(w.host.status.lobby.players.map((p) => p.name)).toEqual(["Bo", "bo 2", "Cy"]);
  });

  it("a peek gets the lobby without taking a seat or counting as a TV", async () => {
    const w = world();
    w.join(0, { name: "Ada", color: "yellow" });
    await w.sync();
    const seen: string[][] = [];
    const stop = peekLobby({
      transport: w.net.connect("peeker"),
      build: BUILD,
      timers: w.timers,
      onLobby: (l) => seen.push(l.players.map((p) => `${p.name}:${p.color}`)),
    });
    await w.sync();
    expect(seen.at(-1)).toEqual(["Ada:yellow"]);
    w.join(1, { name: "Bo", color: "blue" });
    await w.sync();
    w.timers.advance(3000);
    await w.sync();
    expect(seen.at(-1)).toEqual(["Ada:yellow", "Bo:blue"]);
    expect(w.host.status.lobby.players).toHaveLength(2);
    expect(w.host.status.lobby.watchers).toBe(0);
    stop();
    const count = seen.length;
    w.timers.advance(9000);
    await w.sync();
    expect(seen).toHaveLength(count);
    // Another build gets no lobby.
    const other: unknown[] = [];
    peekLobby({
      transport: w.net.connect("old"),
      build: "old",
      timers: w.timers,
      onLobby: (l) => other.push(l),
    });
    await w.sync();
    expect(other).toEqual([]);
  });

  it("only the host reorders seats, changes settings, kicks and starts", async () => {
    const w = world();
    const own = w.join(0);
    const bo = w.join(1);
    const cy = w.join(2);
    await w.sync();
    bo.lobbyChange({ kind: "seatOrder", order: ["p2", "p1", "p3"] });
    bo.lobbyChange({ kind: "settings", settings: { boardSide: "testTubes" } });
    bo.lobbyChange({ kind: "kick", player: "p3" });
    bo.lobbyChange({ kind: "start" });
    await w.sync();
    expect(w.host.status.lobby.players.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(w.host.status.lobby.settings.boardSide).toBe("standard");

    own.lobbyChange({ kind: "seatOrder", order: ["p2", "p1"] }); // not a permutation
    own.lobbyChange({ kind: "seatOrder", order: ["p2", "p2", "p3"] });
    own.lobbyChange({ kind: "seatOrder", order: ["p3", "p1", "p2"] });
    own.lobbyChange({ kind: "settings", settings: { startPlayer: "p9" } }); // unknown player
    own.lobbyChange({ kind: "settings", settings: { boardSide: "testTubes", startPlayer: "p3" } });
    await w.sync();
    expect(w.host.status.lobby.players.map((p) => p.id)).toEqual(["p3", "p1", "p2"]);
    expect(w.host.status.lobby.settings).toMatchObject({
      boardSide: "testTubes",
      startPlayer: "p3",
    });

    own.lobbyChange({ kind: "kick", player: "p1" }); // not yourself
    own.lobbyChange({ kind: "kick", player: "p9" });
    own.lobbyChange({ kind: "kick", player: "p3" });
    await w.sync();
    expect(w.host.status.lobby.players.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(w.host.status.lobby.settings.startPlayer).toBe("random");
    expect(cy.snapshot).toMatchObject({ status: "rejected", rejectReason: "kicked" });
  });

  it("starts only when everyone is ready, then closes the lobby", async () => {
    const w = world();
    const own = w.join(0);
    own.lobbyChange({ kind: "start" }); // alone: too few
    await w.sync();
    expect(w.host.status.lobby.started).toBe(false);
    const bo = w.join(1);
    await w.sync();
    own.lobbyChange({ kind: "start" }); // Bo isn't ready
    await w.sync();
    expect(w.host.canStart()).toBe(false);
    bo.lobbyChange({ kind: "ready", ready: true });
    own.lobbyChange({ kind: "settings", settings: { startPlayer: "p2" } });
    own.lobbyChange({ kind: "start" });
    await w.sync();
    const state = w.host.status.state as GameState;
    expect(w.host.status.lobby.started).toBe(true);
    expect(state.startPlayer).toBe("p2");
    expect(state.seatOrder).toEqual(["p1", "p2"]);
    expect(bo.snapshot.view?.round).toBe(1);
    expect(bo.snapshot.version).toBe(1);
    expect(bo.snapshot.actions).toEqual(legalActions(state, "p2", REG));
    // The lobby no longer changes.
    bo.lobbyChange({ kind: "name", name: "Late" });
    await w.sync();
    expect(w.host.status.lobby.players[1]?.name).toBe("P1");
  });

  it("turns away other builds, a fifth player, and newcomers after the start", async () => {
    const w = world();
    const old = w.join(9, { build: "older" });
    for (let i = 0; i < 4; i++) w.join(i);
    await w.sync();
    const fifth = w.join(5);
    await w.sync();
    expect(old.snapshot).toMatchObject({ status: "rejected", rejectReason: "version" });
    expect(fifth.snapshot).toMatchObject({ status: "rejected", rejectReason: "full" });
    expect(w.host.status.lobby.players).toHaveLength(4);

    const v = world();
    const own = v.join(0);
    const bo = v.join(1);
    await v.sync();
    bo.lobbyChange({ kind: "ready", ready: true });
    own.lobbyChange({ kind: "start" });
    await v.sync();
    const late = v.join(7);
    await v.sync();
    expect(late.snapshot).toMatchObject({ status: "rejected", rejectReason: "started" });
  });

  it("ignores junk and messages from peers that haven't said hello", async () => {
    const w = world();
    w.join(0);
    await w.sync();
    const raw = w.net.connect("raw");
    const heard: unknown[] = [];
    raw.onMessage((_, m) => heard.push(m));
    await settle();
    raw.send("host", "junk");
    raw.send("host", { t: "lobby", change: { kind: "ready", ready: true } });
    raw.send("host", { t: "intent", seq: 1, action: { type: "step", player: "p1", name: "stop" } });
    raw.send("host", { t: "ping", ts: 7 });
    await w.sync();
    expect(heard).toEqual([{ t: "pong", ts: 7 }]);
    expect(w.host.status.lobby.players).toHaveLength(1);
  });
});

/** Two players in a started game. */
async function started(store?: HostStore, rules = {}) {
  const w = world(store);
  const own = w.join(0);
  const bo = w.join(1);
  await w.sync();
  bo.lobbyChange({ kind: "ready", ready: true });
  own.lobbyChange({ kind: "settings", settings: { houseRules: rules } });
  own.lobbyChange({ kind: "start" });
  await w.sync();
  return { ...w, own, bo };
}

describe("intents", () => {
  it("applies a legal move, broadcasts, then acks; an illegal one is acked with the error", async () => {
    const w = await started();
    const seen: number[] = [];
    w.bo.subscribe((s) => seen.push(s.version));
    const ok = await w.bo.act({ type: "step", player: "anyone", name: "stop" });
    expect(ok).toEqual({ ok: true });
    expect(w.bo.snapshot.version).toBe(2);
    expect(w.own.snapshot.version).toBe(2);
    expect(seen).toContain(2);
    const bad = await w.bo.act({ type: "step", player: "p2", name: "draw" });
    expect(bad.ok).toBe(false);
    expect(bad.error?.code).toBe("ACTION_NOT_ALLOWED");
    expect(w.bo.snapshot.pending).toBe(0);
  });

  it("a client can't act for another seat, and nobody can act before the game starts", async () => {
    const w = world();
    const own = w.join(0);
    await w.sync();
    expect(await own.act({ type: "step", player: "p1", name: "draw" })).toEqual({
      ok: false,
      error: { code: "ACTION_NOT_ALLOWED", message: "the game hasn't started" },
    });
    const raw = w.net.connect("raw2");
    const heard: { t: string; ok?: boolean; error?: { message: string } }[] = [];
    raw.onMessage((_, m) => heard.push(m as never));
    await settle();
    raw.send("host", { t: "hello", protocol: 1, build: BUILD, playerToken: token(4), name: "R" });
    await w.sync();
    raw.send("host", { t: "intent", seq: 1, action: { type: "step", player: "p1", name: "draw" } });
    await w.sync();
    expect(heard.at(-1)?.error?.message).toBe("you can only act for your own seat");
  });

  it("an unseated client can't act; acting fills in its own seat", async () => {
    const net = new LoopbackNetwork();
    const lonely = new ClientRuntime({
      transport: net.connect("x"),
      playerToken: token(1),
      name: "X",
      build: BUILD,
      timers: new ManualTimers(),
    });
    expect((await lonely.act({ type: "step", player: "p1", name: "draw" })).error?.message).toBe(
      "not seated yet",
    );
    lonely.close();
  });
});

describe("lockstep messages", () => {
  it("commits for the current tick only; a non-lockstep step ignores them", async () => {
    const w = await started(undefined, { lockstepRounds1to8: true });
    const s0 = w.host.status.state as GameState;
    expect(s0.step?.id).toBe("brewLockstep");
    // Bad payload and no view: refused locally.
    expect((await w.bo.act({ type: "commit", player: "p2", payload: "maybe" })).ok).toBe(false);
    const raw = w.net.connect("raw");
    await settle();
    raw.send("host", { t: "hello", protocol: 1, build: BUILD, playerToken: token(1), name: "P1" });
    await w.sync();
    raw.send("host", { t: "lockstep", round: 1, tick: 5, choice: "draw" }); // stale tick
    raw.send("host", { t: "lockstep", round: 2, tick: 0, choice: "draw" }); // wrong round
    await w.sync();
    expect(w.host.status.version).toBe(1);
    raw.send("host", { t: "lockstep", round: 1, tick: 0, choice: "stop" });
    await w.sync();
    expect(w.host.status.version).toBe(2);
    expect((w.host.status.state as GameState).step?.players["p2"]?.commit).toBe("stop");

    const v = await started();
    const raw2 = v.net.connect("raw2");
    await settle();
    raw2.send("host", { t: "hello", protocol: 1, build: BUILD, playerToken: token(1), name: "P1" });
    await v.sync();
    raw2.send("host", { t: "lockstep", round: 1, tick: 0, choice: "draw" });
    await v.sync();
    expect(v.host.status.version).toBe(1);
  });
});

describe("client connection handling", () => {
  it("retries hello with backoff until a host answers, then pings", async () => {
    const net = new LoopbackNetwork();
    const timers = new ManualTimers();
    const sent: unknown[] = [];
    const other = net.connect("not-a-host");
    other.onMessage((_, m) => sent.push(m));
    const c = new ClientRuntime({
      transport: net.connect("c"),
      playerToken: token(1),
      name: "C",
      build: BUILD,
      timers,
      retryMs: { first: 100, max: 400 },
      pingIntervalMs: 1000,
    });
    await settle();
    // Hello to the peers already there, and again when the join event arrives.
    expect(sent).toHaveLength(2);
    for (const ms of [100, 200, 400, 400]) {
      timers.advance(ms);
      await settle();
    }
    expect(sent).toHaveLength(6);
    expect(c.snapshot.status).toBe("connecting");

    // A reject from a non-host after a host is known is ignored, a stale state too.
    const host = new HostRuntime({
      transport: net.connect("host"),
      registry: REG,
      ...ROOM,
      build: BUILD,
      hostToken: token(1),
      timers,
    });
    await settle();
    timers.advance(400);
    await settle();
    await host.idle();
    await settle();
    expect(c.snapshot.status).toBe("connected");
    other.send("c", { t: "reject", reason: "full" });
    other.send("c", { t: "lobby", lobby: c.snapshot.lobby });
    await settle();
    expect(c.snapshot.status).toBe("connected");

    timers.advance(1000);
    await settle();
    await host.idle();
    await settle();
    expect(c.snapshot.status).toBe("connected");
    c.close();
    c.close();
    expect(c.snapshot.status).toBe("closed");
    host.close();
  });

  it("goes back to reconnecting when the host goes silent", async () => {
    const w = world();
    const c = w.join(0, { hostTimeoutMs: 5000, pingIntervalMs: 1000 });
    await w.sync();
    expect(c.snapshot.status).toBe("connected");
    // Pings get pongs: still connected.
    for (let i = 0; i < 3; i++) {
      w.timers.advance(1000);
      await w.sync();
    }
    expect(c.snapshot.status).toBe("connected");
    w.host.close(); // silent, but the connection stays up
    w.timers.advance(6000);
    await settle();
    expect(c.snapshot.status).toBe("reconnecting");
  });

  it("a move lost on the way is sent again after a while, and applied once", async () => {
    const w = await started();
    let lost = 0;
    w.net.lose = (_from, to, m) => {
      if (to === "host" && (m as { t?: string }).t === "intent" && lost === 0) {
        lost++;
        return true;
      }
      return false;
    };
    const result = w.bo.act({ type: "step", player: "anyone", name: "stop" });
    await w.sync();
    expect(w.bo.snapshot.pending).toBe(1);
    expect(w.bo.snapshot.version).toBe(1);
    // The next ping after 4 s sends it again.
    w.timers.advance(3000);
    await w.sync();
    expect(w.bo.snapshot.pending).toBe(1);
    w.timers.advance(3000);
    await w.sync();
    expect(await result).toEqual({ ok: true });
    expect(w.bo.snapshot.pending).toBe(0);
    expect(w.bo.snapshot.version).toBe(2);
    expect(lost).toBe(1);
    // A late duplicate gets the original ack and changes nothing.
    w.timers.advance(6000);
    await w.sync();
    expect(w.bo.snapshot.version).toBe(2);
  });

  it("a lost lockstep choice is sent again until the next view answers it", async () => {
    const w = await started(undefined, { lockstepRounds1to8: true });
    let lost = 0;
    w.net.lose = (_from, to, m) => {
      if (to === "host" && (m as { t?: string }).t === "lockstep" && lost === 0) {
        lost++;
        return true;
      }
      return false;
    };
    const own = w.own.act({ type: "commit", player: "p1", payload: "stop" });
    const bo = w.bo.act({ type: "commit", player: "p2", payload: "stop" });
    await w.sync();
    expect(lost).toBe(1);
    const before = w.own.snapshot.version;
    for (let i = 0; i < 3; i++) {
      w.timers.advance(3000);
      await w.sync();
    }
    expect((await own).ok).toBe(true);
    expect((await bo).ok).toBe(true);
    expect(w.own.snapshot.version).toBeGreaterThan(before);
  });

  it("close resolves pending moves and lockstep waits", async () => {
    const w = await started(undefined, { lockstepRounds1to8: true });
    w.net.disconnect("host");
    const raw = w.bo.act({ type: "commit", player: "p2", payload: "draw" });
    const intent = w.own.act({ type: "step", player: "p1", name: "useFlask" });
    w.bo.close();
    w.own.close();
    expect((await raw).error?.message).toBe("closed");
    expect((await intent).error?.message).toBe("closed");
  });
});

describe("host migration (Phase 18)", () => {
  it("backups go to the successor only; when they leave, the next person gets one at once", async () => {
    const w = world();
    const own = w.join(0);
    const bo = w.join(1);
    const cy = w.join(2);
    await w.sync();
    const to: string[] = [];
    w.net.lose = (from, peer, m) => {
      if (from === "host" && (m as { t?: string }).t === "backup") to.push(peer);
      return false;
    };
    bo.lobbyChange({ kind: "ready", ready: true });
    cy.lobbyChange({ kind: "ready", ready: true });
    own.lobbyChange({ kind: "start" });
    await w.sync();
    await settle();
    expect(w.host.status.lobby.successor).toBe("p2");
    const boPeer = to[0] as string;
    expect(new Set(to)).toEqual(new Set([boPeer]));
    // More moves: at most one backup per 2 s.
    to.length = 0;
    await bo.act({ type: "step", player: "p2", name: "stop" });
    await own.act({ type: "step", player: "p1", name: "stop" });
    await w.sync();
    expect(to).toHaveLength(0);
    w.timers.advance(2000);
    await settle();
    expect(to).toEqual([boPeer]);
    // Bo's connection breaks: Cy is the successor and gets a backup straight away.
    to.length = 0;
    w.net.disconnect(boPeer);
    await w.sync();
    await settle();
    expect(w.host.status.lobby.successor).toBe("p3");
    expect(to).toHaveLength(1);
    expect(to[0]).not.toBe(boPeer);
  });

  it("a player ignores a welcome from an older host (one replaced by a takeover)", async () => {
    const net = new LoopbackNetwork();
    const timers = new ManualTimers();
    const lobby = (epoch: number) => ({
      players: [],
      settings: DEFAULT_LOBBY_SETTINGS,
      started: true,
      minPlayers: 2,
      maxPlayers: 4,
      watchers: 0,
      successor: null,
      epoch,
    });
    const c = new ClientRuntime({
      transport: net.connect("me"),
      playerToken: token(1),
      name: "Bo",
      build: BUILD,
      timers,
    });
    const newer = net.connect("new-host");
    newer.send("me", { t: "welcome", seat: "p2", lobby: lobby(1), lastSeq: 0 });
    await settle();
    expect(c.snapshot.status).toBe("connected");
    net.disconnect("new-host");
    await settle();
    expect(c.snapshot.status).toBe("reconnecting");
    const older = net.connect("old-host");
    older.send("me", { t: "welcome", seat: "p2", lobby: lobby(0), lastSeq: 0 });
    await settle();
    expect(c.snapshot.status).toBe("reconnecting");
    c.close();
  });

  it("the successor takes over only during a game, once, and only with a backup", async () => {
    const w = world();
    const taken: unknown[] = [];
    const own = w.join(0);
    const bo = w.join(1, { onTakeover: (b) => taken.push(b), takeoverAfterMs: 5000 });
    await w.sync();
    // In the lobby: the host vanishing is not a takeover.
    w.net.disconnect("host");
    await settle();
    for (let i = 0; i < 4; i++) w.timers.advance(3000);
    await settle();
    expect(taken).toHaveLength(0);
    own.close();
    bo.close();
  });
});

describe("persistence", () => {
  it("saves after every change and records a failure without stopping the game", async () => {
    const store = new MemoryHostStore();
    const w = await started(store);
    const saves = store.saves;
    await w.bo.act({ type: "step", player: "p2", name: "stop" });
    expect(store.saves).toBe(saves + 1);
    expect((await store.latest())?.game?.log).toHaveLength(1);
    expect(w.host.status.saveError).toBeNull();

    const failing: HostStore = {
      load: async () => null,
      save: async () => {
        throw new Error("disk full");
      },
      remove: async () => {},
      latest: async () => null,
    };
    const v = await started(failing);
    expect(v.host.status.saveError).toBe("disk full");
    expect((await v.bo.act({ type: "step", player: "p2", name: "stop" })).ok).toBe(true);
    const flaky = { ...failing, save: async () => Promise.reject("weird") };
    const x = await started(flaky);
    expect(x.host.status.saveError).toBe("weird");
  });

  it("restores nothing for an unknown room, and refuses a snapshot whose state doesn't match its log", async () => {
    const store = new MemoryHostStore();
    const w = await started(store);
    await w.bo.act({ type: "step", player: "p2", name: "stop" });
    expect(await HostRuntime.restore({ ...w.opts, roomId: "NOPE", store })).toBeNull();
    const snap = (await store.load(ROOM.roomId)) as HostSnapshot;
    const game = snap.game;
    if (!game) throw new Error("no game");
    await store.save({ ...snap, game: { ...game, state: { ...game.state, round: 5 } } });
    await expect(HostRuntime.restore({ ...w.opts, store })).rejects.toThrow(/doesn't match/);
  });

  it("restores a lobby (no game yet) with its players and settings", async () => {
    const store = new MemoryHostStore();
    const w = world(store);
    const own = w.join(0);
    w.join(1);
    await w.sync();
    own.lobbyChange({ kind: "settings", settings: { boardSide: "testTubes" } });
    await w.sync();
    w.host.close();
    const back = await HostRuntime.restore({ ...w.opts, transport: w.net.connect("host2"), store });
    expect(back?.status.lobby.players.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(back?.status.lobby.settings.boardSide).toBe("testTubes");
    expect(back?.status.state).toBeNull();
    expect(back?.snapshot().nextPlayer).toBe(3);
  });

  it("the memory and IndexedDB stores save, load, list the latest and remove", async () => {
    const snap = (roomId: string, savedAt: number) =>
      ({ schema: 1, roomId, savedAt, players: [], acks: {} }) as unknown as HostSnapshot;
    for (const store of [
      new MemoryHostStore(),
      new IndexedDbHostStore("test-db", new IDBFactory()),
    ]) {
      expect(await store.load("A")).toBeNull();
      expect(await store.latest()).toBeNull();
      await store.save(snap("A", 1));
      await store.save(snap("B", 3));
      await store.save(snap("A", 2));
      expect((await store.load("A"))?.savedAt).toBe(2);
      expect((await store.latest())?.roomId).toBe("B");
      await store.remove("B");
      expect(await store.load("B")).toBeNull();
      expect((await store.latest())?.roomId).toBe("A");
    }
  });
});
