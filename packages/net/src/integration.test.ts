/**
 * Phase 7 acceptance: a full game through the runtimes and the loopback
 * transport (no UI). A host and four player devices (the host's own UI is
 * one of them) play a bot game to the end, including the "stir the pot" final
 * round; one test drops and rejoins a client mid-game, another restarts the
 * host mid-game from its saved snapshot.
 */
import { createHeuristicBot, createRandomBot } from "@brew/bots";
import { basePack } from "@brew/content";
import {
  type Action,
  buildRegistry,
  type GameState,
  legalActions,
  replay,
  viewFor,
} from "@brew/engine";
import type { HostMessage } from "@brew/protocol";
import { describe, expect, it } from "vitest";
import { ManualTimers, settle } from "./__tests__/manualTimers";
import { ClientRuntime } from "./client";
import { HostRuntime } from "./host";
import { LoopbackNetwork } from "./loopback";
import { adoptBackup } from "./migration";
import { MemoryHostStore } from "./store";

const REG = buildRegistry([basePack]);
const ROOM = { roomId: "ABCDEFGHJK", secret: "s3cret-s3cret-s3cret-xy" };
const BUILD = "test-build";
const token = (i: number) => `token-${i}-0123456789abcdef`;
const seededBytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);

interface Table {
  net: LoopbackNetwork;
  store: MemoryHostStore;
  timers: ManualTimers;
  host: HostRuntime;
  clients: ClientRuntime[];
}

function hostOn(net: LoopbackNetwork, store: MemoryHostStore, timers: ManualTimers) {
  return {
    transport: net.connect("host"),
    registry: REG,
    ...ROOM,
    build: BUILD,
    hostToken: token(0),
    store,
    timers,
    randomBytes: seededBytes,
  };
}

/** A host plus `n` devices in the lobby; the first device is the host's own UI. */
async function table(n: number, names = ["Ada", "Bo", "Cy", "Di"]): Promise<Table> {
  const net = new LoopbackNetwork();
  const store = new MemoryHostStore();
  const timers = new ManualTimers();
  const host = new HostRuntime(hostOn(net, store, timers));
  const clients = names.slice(0, n).map(
    (name, i) =>
      new ClientRuntime({
        transport: net.connect(`dev${i}`),
        playerToken: token(i),
        name,
        build: BUILD,
        timers,
      }),
  );
  // Nobody ever learns what another player drew without placing it (look-ahead draws).
  for (const c of clients) {
    c.subscribe((snap) => {
      const placed = new Set(snap.events.flatMap((e) => (e.type === "chipPlaced" ? [e.chip] : [])));
      for (const e of snap.events) {
        if (e.type === "chipDrawn" && e.player !== snap.seat && !placed.has(e.chip))
          throw new Error(`${snap.seat} saw ${e.player}'s hidden draw`);
      }
    });
  }
  await settle();
  await host.idle();
  return { net, store, timers, host, clients };
}

async function startGame(t: Table, settings = {}) {
  const [own] = t.clients as [ClientRuntime];
  for (const c of t.clients.slice(1)) c.lobbyChange({ kind: "ready", ready: true });
  await settle();
  own.lobbyChange({
    kind: "settings",
    settings: { books: { green: 2, blue: 3, red: 2, yellow: 1, purple: 4 }, ...settings },
  });
  own.lobbyChange({ kind: "start" });
  await settle();
  await t.host.idle();
  await settle();
}

const hostState = (t: Table) => t.host.status.state as GameState;

/** Are all clients showing the host's latest version? */
const inSync = (t: Table) =>
  t.clients.every(
    (c) => c.snapshot.status !== "connected" || c.snapshot.version === t.host.status.version,
  );

/**
 * Play with heuristic bots through the client runtimes until `stop` says so.
 * Before each move, every client's legal actions must equal the engine's for
 * the host's state.
 */
async function play(t: Table, stop: (s: GameState) => boolean, seen?: Set<string>) {
  const bots = new Map(t.clients.map((c, i) => [c, createHeuristicBot({ seed: `b${i}` })]));
  for (let n = 0; n < 5000; n++) {
    await settle(1);
    await t.host.idle();
    const state = hostState(t);
    if (state.status === "finished" || stop(state)) return;
    if (!inSync(t)) continue;
    seen?.add(state.step?.id ?? "");
    const actor = t.clients.find(
      (c) => c.snapshot.status === "connected" && c.snapshot.actions.length > 0,
    );
    if (!actor) throw new Error(`nobody can act in ${state.step?.id}`);
    const seat = actor.snapshot.seat as string;
    expect(actor.snapshot.actions).toEqual(legalActions(state, seat, REG));
    const action = bots.get(actor)?.decide({
      state,
      player: seat,
      actions: actor.snapshot.actions,
      registry: REG,
    }) as Action;
    const result = await actor.act(action);
    expect(result.ok, JSON.stringify({ action, result })).toBe(true);
  }
  throw new Error("game didn't finish");
}

function expectViewsMatch(t: Table) {
  const state = hostState(t);
  for (const c of t.clients) {
    expect(c.snapshot.version).toBe(t.host.status.version);
    expect(c.snapshot.view).toEqual(
      JSON.parse(JSON.stringify(viewFor(state, c.snapshot.seat as string, REG))),
    );
  }
}

describe("Phase 7 acceptance: whole games over the loopback", () => {
  it("host + 3 clients (plus the host's own UI) play a bot game to the end, incl. the lockstep round 9", async () => {
    const t = await table(4);
    expect(t.clients.map((c) => c.snapshot.status)).toEqual([
      "connected",
      "connected",
      "connected",
      "connected",
    ]);
    await startGame(t);
    expect(t.host.status.lobby.started).toBe(true);
    expectViewsMatch(t);

    const steps = new Set<string>();
    await play(t, () => false, steps);
    const state = hostState(t);
    expect(state.status).toBe("finished");
    expect(state.round).toBe(9);
    expect(steps.has("brewLockstep")).toBe(true);
    expectViewsMatch(t);
    // Every client saw the final ranking event, and the saved log replays to the same game.
    for (const c of t.clients) expect(c.snapshot.view?.status).toBe("finished");
    const saved = await t.store.load(ROOM.roomId);
    expect(saved?.game?.state).toEqual(JSON.parse(JSON.stringify(state)));
    const game = saved?.game;
    if (!game) throw new Error("no saved game");
    expect(replay(game.setup, game.seed, game.log, REG)).toEqual(state);

    // "Play again" (Phase 11): only the host can, and only now; same players, ready again.
    const [own, bo] = t.clients as [ClientRuntime, ClientRuntime];
    bo.lobbyChange({ kind: "playAgain" });
    await settle();
    await t.host.idle();
    expect(t.host.status.lobby.started).toBe(true);
    own.lobbyChange({ kind: "playAgain" });
    await settle();
    await t.host.idle();
    await settle();
    expect(t.host.status.lobby.started).toBe(false);
    expect(t.host.status.lobby.players.map((p) => p.ready)).toEqual([true, false, false, false]);
    for (const c of t.clients) {
      expect(c.snapshot.lobby?.started).toBe(false);
      expect(c.snapshot.view).toBeNull();
    }
    await startGame(t);
    expect(t.host.status.lobby.started).toBe(true);
    expect(hostState(t).round).toBe(1);
    expectViewsMatch(t);
  }, 60_000);

  it("in lockstep, a commit shows who committed but not what, until the tick resolves", async () => {
    const t = await table(2);
    await startGame(t, { houseRules: { lockstepRounds1to8: true } });
    await play(t, (s) => s.step?.id === "brewLockstep");
    const [a, b] = t.clients as [ClientRuntime, ClientRuntime];
    const before = hostState(t).players;
    const committed = a.act({ type: "commit", player: "x", payload: "draw" });
    await committed;
    expect(a.snapshot.view?.step?.committed).toEqual([a.snapshot.seat]);
    expect(b.snapshot.view?.step?.committed).toEqual([a.snapshot.seat]);
    // Nothing was drawn yet.
    expect(hostState(t).players).toEqual(before);
    // A stale tick is ignored; the right one resolves the draws for both.
    const tick = b.snapshot.view?.step?.tick ?? 0;
    await b.act({ type: "commit", player: "x", payload: "draw" });
    expect(b.snapshot.view?.step?.tick).toBe(tick + 1);
    const drew = (id: string) =>
      (hostState(t).players[id]?.cauldron.length ?? 0) > (before[id]?.cauldron.length ?? 0);
    expect(
      drew(a.snapshot.seat as string) || hostState(t).players[a.snapshot.seat as string]?.exploded,
    ).toBe(true);
    expect(
      drew(b.snapshot.seat as string) || hostState(t).players[b.snapshot.seat as string]?.exploded,
    ).toBe(true);
  }, 30_000);

  it("a client that drops mid-game rejoins with its token; a move sent while away is applied once", async () => {
    const t = await table(3);
    await startGame(t);
    await play(t, (s) => s.round === 3 && s.step?.id === "brew");
    const c = t.clients[2] as ClientRuntime;
    const seat = c.snapshot.seat as string;

    t.net.disconnect("dev2");
    await settle();
    expect(c.snapshot.status).toBe("reconnecting");
    expect(t.host.status.lobby.players.find((p) => p.id === seat)?.connected).toBe(false);

    // The player taps "stop" while offline: it stays pending.
    const logBefore = (await t.store.load(ROOM.roomId))?.game?.log.length ?? 0;
    const stopping = c.act({ type: "step", player: seat, name: "stop" });
    await settle();
    expect(c.snapshot.pending).toBe(1);

    t.net.reconnect("dev2");
    await settle();
    t.timers.advance(1000); // the hello retry
    await settle();
    await t.host.idle();
    await settle();
    expect(c.snapshot.status).toBe("connected");
    expect(c.snapshot.seat).toBe(seat);
    expect(await stopping).toEqual({ ok: true });
    expect(t.host.status.lobby.players.find((p) => p.id === seat)?.connected).toBe(true);
    const log = (await t.store.load(ROOM.roomId))?.game?.log ?? [];
    expect(log.length).toBe(logBefore + 1);
    expect(log.at(-1)).toEqual({ type: "step", player: seat, name: "stop" });

    // The same player opens the game on another device: the old connection is told it was
    // replaced, and a retried intent (lost ack) gets the original answer, not a second move.
    const spy = t.net.connect("spy");
    const heard: unknown[] = [];
    spy.onMessage((_, m) => heard.push(m));
    await settle();
    spy.send("host", { t: "hello", protocol: 1, build: BUILD, playerToken: token(2), name: "Cy" });
    await settle();
    await t.host.idle();
    expect(c.snapshot.status).toBe("rejected");
    expect(c.snapshot.rejectReason).toBe("replaced");
    const welcome = heard.find((m) => (m as { t: string }).t === "welcome") as { lastSeq: number };
    expect(welcome.lastSeq).toBeGreaterThan(1);
    const seq = welcome.lastSeq; // the offline "stop"
    spy.send("host", { t: "intent", seq, action: { type: "step", player: seat, name: "stop" } });
    await settle();
    await t.host.idle();
    expect(heard.at(-1)).toEqual({ t: "ack", seq, ok: true });
    expect((await t.store.load(ROOM.roomId))?.game?.log.length).toBe(logBefore + 1);

    // A reloaded app on that device continues numbering after the host's last seen intent.
    const again = new ClientRuntime({
      transport: t.net.connect("dev2-reloaded"),
      playerToken: token(2),
      name: "Cy",
      build: BUILD,
      timers: t.timers,
    });
    await settle();
    await t.host.idle();
    await settle();
    expect(again.snapshot.seat).toBe(seat);
    expect(again.snapshot.version).toBe(t.host.status.version);
    t.clients[2] = again;
    await play(t, () => false);
    expect(hostState(t).status).toBe("finished");
  }, 60_000);

  it("the host's network drops for a moment (Phase 13): everyone reconnects and plays on", async () => {
    const t = await table(3);
    await startGame(t);
    await play(t, (s) => s.round === 2 && s.step?.id === "brew");
    const version = t.host.status.version;

    t.net.disconnect("host");
    await settle();
    for (const c of t.clients) expect(c.snapshot.status).toBe("reconnecting");

    t.net.reconnect("host");
    await settle();
    t.timers.advance(1000); // the clients' hello retry
    await settle();
    await t.host.idle();
    await settle();
    for (const c of t.clients) {
      expect(c.snapshot.status).toBe("connected");
      expect(c.snapshot.version).toBe(version);
    }
    await play(t, () => false);
    expect(hostState(t).status).toBe("finished");
  }, 60_000);

  it("host migration (Phase 18): the host disappears, the successor takes over and the game goes on", async () => {
    const net = new LoopbackNetwork();
    const store = new MemoryHostStore();
    const timers = new ManualTimers();
    let superseded = 0;
    const host = new HostRuntime({
      ...hostOn(net, store, timers),
      onSuperseded: () => superseded++,
    });
    const backups: unknown[] = [];
    const takeovers: unknown[] = [];
    const clients = ["Ada", "Bo", "Cy"].map(
      (name, i) =>
        new ClientRuntime({
          transport: net.connect(`dev${i}`),
          playerToken: token(i),
          name,
          build: BUILD,
          timers,
          onTakeover: (b) => takeovers.push(b),
        }),
    );
    const t: Table = { net, store, timers, host, clients };
    await settle();
    await host.idle();
    // No successor before the game starts.
    expect(host.status.lobby.successor).toBeNull();
    await startGame(t);
    const bo = clients[1] as ClientRuntime;
    const boSeat = bo.snapshot.seat as string;
    // Bo is the first person after the host: the successor, and only he gets backups.
    expect(host.status.lobby.successor).toBe(boSeat);
    expect(clients.map((c) => c.snapshot.lobby?.successor)).toEqual([boSeat, boSeat, boSeat]);
    net.lose = (from, to, m) => {
      if (from === "host" && (m as { t?: string }).t === "backup") {
        expect(to).toBe("dev1");
        backups.push((m as { backup: unknown }).backup);
      }
      return false;
    };
    await play(t, (s) => s.round === 2 && s.step?.id === "brew");
    timers.advance(2500);
    await settle();
    expect(backups.length).toBeGreaterThan(0);
    // No device token travels in clear.
    const wire = JSON.stringify(backups.at(-1));
    for (let i = 0; i < 3; i++) expect(wire).not.toContain(token(i));
    expect(wire).not.toContain('"state"');

    // The host's device vanishes. Bo's takes over after 20 s, nobody else's.
    const version = host.status.version;
    const stateBefore = JSON.stringify(host.status.state);
    net.disconnect("host");
    await settle();
    for (let i = 0; i < 6; i++) {
      timers.advance(3000);
      await settle();
    }
    expect(takeovers).toHaveLength(0);
    // The next 3-second check after the 20 s mark.
    timers.advance(4000);
    await settle();
    expect(takeovers).toHaveLength(1);

    // Bo's device hosts from the backup, as host number 1.
    const snapshot = await adoptBackup(takeovers[0], token(1), REG);
    expect(snapshot.epoch).toBe(1);
    expect(snapshot.players.find((p) => p.id === boSeat)?.host).toBe(true);
    expect(JSON.stringify(snapshot.game?.state)).toBe(stateBefore);
    await expect(adoptBackup(takeovers[0], "someone-else-token-000", REG)).rejects.toThrow(
      /no seat/,
    );
    await expect(adoptBackup({ nope: 1 }, token(1), REG)).rejects.toThrow(/not a host backup/);
    bo.close();
    const store2 = new MemoryHostStore();
    const host2 = new HostRuntime(
      { ...hostOn(net, store2, timers), transport: net.connect("host2"), hostToken: token(1) },
      snapshot,
    );
    const bo2 = new ClientRuntime({
      transport: net.connect("dev1-host"),
      playerToken: token(1),
      name: "Bo",
      build: BUILD,
      timers,
    });
    t.host = host2;
    t.clients = [clients[0] as ClientRuntime, bo2, clients[2] as ClientRuntime];
    for (let i = 0; i < 4; i++) {
      timers.advance(2000);
      await settle();
      await host2.idle();
      await settle();
    }
    // Everyone found the new host (by their hashed tokens) in the same seats and version.
    for (const c of t.clients) {
      expect(c.snapshot.status).toBe("connected");
      expect(c.snapshot.version).toBe(version);
      expect(c.snapshot.lobby?.epoch).toBe(1);
    }
    expect(bo2.snapshot.seat).toBe(boSeat);
    expect(t.clients[0]?.snapshot.seat).toBe("p1");
    // Ada (the old host's seat) is now a plain player, and as the first
    // connected person in seat order (her screen here is its own device), the
    // new successor.
    expect(host2.status.lobby.players.find((p) => p.id === "p1")?.host).toBe(false);
    expect(host2.status.lobby.successor).toBe("p1");

    // The old host comes back: it learns it was replaced, and players ignore it.
    net.reconnect("host");
    await settle();
    await host.idle();
    expect(superseded).toBe(1);

    await play(t, () => false);
    expect(hostState(t).status).toBe("finished");
  }, 60_000);

  it("the host restarts mid-game from its saved snapshot and the clients resume", async () => {
    const t = await table(3);
    await startGame(t);
    await play(t, (s) => s.round === 4 && s.step?.id === "scoreAndShop");
    const before = hostState(t);
    const version = t.host.status.version;

    // The host tab reloads: the runtime is gone, the connection drops.
    t.host.close();
    t.net.disconnect("host");
    await settle();
    expect(t.clients.map((c) => c.snapshot.status)).toEqual([
      "reconnecting",
      "reconnecting",
      "reconnecting",
    ]);

    const restored = await HostRuntime.restore({ ...hostOn(t.net, t.store, t.timers) });
    if (!restored) throw new Error("no snapshot");
    t.host = restored;
    expect(t.host.status.state).toEqual(before);
    expect(t.host.status.version).toBe(version);
    await settle();
    await t.host.idle();
    await settle();
    expect(t.clients.map((c) => c.snapshot.status)).toEqual([
      "connected",
      "connected",
      "connected",
    ]);
    expectViewsMatch(t);

    await play(t, () => false);
    expect(hostState(t).status).toBe("finished");
    const game = (await t.store.load(ROOM.roomId))?.game;
    if (!game) throw new Error("no saved game");
    expect(replay(game.setup, game.seed, game.log, REG)).toEqual(hostState(t));
  }, 60_000);

  it("a TV (spectator) sees the whole game but never a secret, and can't act (Phase 11b)", async () => {
    const t = await table(2);
    // Every raw host message the TV receives, before any client-side handling.
    const tvTransport = t.net.connect("tv");
    const raw: HostMessage[] = [];
    tvTransport.onMessage((_peer, data) => raw.push(data as HostMessage));
    const tv = new ClientRuntime({
      transport: tvTransport,
      playerToken: token(9),
      name: "TV",
      build: BUILD,
      timers: t.timers,
      role: "spectator",
    });
    await settle();
    await t.host.idle();
    await settle();
    expect(tv.snapshot.status).toBe("connected");
    expect(tv.snapshot.seat).toBeNull();
    // No seat taken; the lobby counts it as a watcher.
    expect(t.host.status.lobby.players).toHaveLength(2);
    expect(t.host.status.lobby.watchers).toBe(1);
    expect(t.clients[0]?.snapshot.lobby?.watchers).toBe(1);

    // Lobby changes and intents from the TV are ignored.
    tv.lobbyChange({ kind: "start" });
    tvTransport.send("host", {
      t: "intent",
      seq: 1,
      action: { type: "step", player: "p1", name: "draw" },
    });
    await settle();
    await t.host.idle();
    expect(t.host.status.lobby.started).toBe(false);

    await startGame(t);
    await play(t, (s) => s.round === 3);
    // A second TV joins mid-game and catches up at once.
    const late = new ClientRuntime({
      transport: t.net.connect("tv2"),
      playerToken: token(8),
      name: "TV2",
      build: BUILD,
      timers: t.timers,
      role: "spectator",
    });
    await settle();
    await t.host.idle();
    await settle();
    expect(late.snapshot.view?.round).toBe(3);
    expect(t.host.status.lobby.watchers).toBe(2);
    await play(t, () => false);

    const spectatorView = JSON.parse(JSON.stringify(viewFor(hostState(t), "spectator", REG)));
    for (const c of [tv, late]) {
      expect(c.snapshot.view).toEqual(spectatorView);
      expect(c.snapshot.actions).toEqual([]);
    }
    const states = raw.filter((m): m is HostMessage & { t: "state" } => m.t === "state");
    expect(states.length).toBeGreaterThan(20);
    for (const m of states) {
      expect(m.view.viewer).toBe("spectator");
      expect(m.view.you).toBeNull();
      expect(m.actions).toEqual([]);
      const placed = new Set(m.events.flatMap((e) => (e.type === "chipPlaced" ? [e.chip] : [])));
      for (const e of m.events) if (e.type === "chipDrawn") expect(placed.has(e.chip)).toBe(true);
      // No bag contents, look-ahead chips or prompts of anyone.
      const text = JSON.stringify(m.view);
      expect(text).not.toContain('"prompts"');
      expect(text).not.toContain('"lookahead"');
      expect(text).not.toContain('"bag"');
    }
    // A TV leaving updates the count.
    t.net.disconnect("tv");
    await settle();
    await t.host.idle();
    expect(t.host.status.lobby.watchers).toBe(1);
  }, 60_000);

  it("computer players (Phase 18): the host adds them, they play their seats, and a restore carries on", async () => {
    const net = new LoopbackNetwork();
    const store = new MemoryHostStore();
    const timers = new ManualTimers();
    const brains = new Map<string, ReturnType<typeof createHeuristicBot>>();
    const botMove: NonNullable<ConstructorParameters<typeof HostRuntime>[0]["botMove"]> = (i) => {
      const brain =
        brains.get(i.player) ??
        (i.level === "easy"
          ? createRandomBot(`r-${i.player}`)
          : createHeuristicBot({ seed: i.player }));
      brains.set(i.player, brain);
      return brain.decide(i);
    };
    const options = { ...hostOn(net, store, timers), botMove, botDelayMs: 500 };
    let host = new HostRuntime(options);
    const own = new ClientRuntime({
      transport: net.connect("dev0"),
      playerToken: token(0),
      name: "Ada",
      build: BUILD,
      timers,
    });
    const bo = new ClientRuntime({
      transport: net.connect("dev1"),
      playerToken: token(1),
      name: "Bo",
      build: BUILD,
      timers,
    });
    await settle();
    await host.idle();
    // Only the host may add computer players; the names stay unique; at most 4 seats.
    bo.lobbyChange({ kind: "addBot", name: "Dator", level: "easy" });
    for (const level of ["easy", "normal", "normal"] as const)
      own.lobbyChange({ kind: "addBot", name: "Dator", level });
    await settle();
    await host.idle();
    const lobby = host.status.lobby;
    expect(lobby.players.map((p) => [p.name, p.bot, p.ready, p.connected])).toEqual([
      ["Ada", null, true, true],
      ["Bo", null, false, true],
      ["Dator", "easy", true, true],
      ["Dator 2", "normal", true, true],
    ]);
    // The host removes one with the usual kick.
    own.lobbyChange({ kind: "kick", player: lobby.players[3]?.id as string });
    bo.lobbyChange({ kind: "ready", ready: true });
    own.lobbyChange({ kind: "start" });
    await settle();
    await host.idle();
    await settle();
    expect(host.status.state?.seatOrder).toHaveLength(3);

    const people = new Map([
      [own, createHeuristicBot({ seed: "ada" })],
      [bo, createHeuristicBot({ seed: "bo" })],
    ]);
    let botMoves = 0;
    let restored = false;
    for (let n = 0; n < 20000; n++) {
      await settle(1);
      await host.idle();
      const state = host.status.state as GameState;
      if (state.status === "finished") break;
      // Halfway, the host's device restarts: the restored host resumes the computer's turns.
      if (!restored && state.round === 5) {
        host.close();
        net.disconnect("host");
        await settle();
        host = (await HostRuntime.restore({
          ...options,
          transport: net.connect("host"),
        })) as HostRuntime;
        restored = true;
        await settle();
        continue;
      }
      const actor = [own, bo].find(
        (c) => c.snapshot.actions.length > 0 && c.snapshot.version === host.status.version,
      );
      if (actor) {
        const action = people.get(actor)?.decide({
          state,
          player: actor.snapshot.seat as string,
          actions: actor.snapshot.actions,
          registry: REG,
        }) as Action;
        await actor.act(action);
      } else {
        const before = host.status.version;
        timers.advance(500);
        await settle();
        await host.idle();
        if (host.status.version > before) botMoves++;
      }
    }
    expect(restored).toBe(true);
    expect((host.status.state as GameState).status).toBe("finished");
    expect(botMoves).toBeGreaterThan(20);
    host.close();
  }, 120_000);
});
