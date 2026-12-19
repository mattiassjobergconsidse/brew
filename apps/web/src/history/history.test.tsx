/** Phase 18: game history and stats, and computer players. */
import { basePack } from "@brew/content";
import {
  applyAction,
  buildRegistry,
  createGame,
  type GameState,
  legalActions,
  viewFor,
} from "@brew/engine";
import type { LobbyPlayer } from "@brew/protocol";
import { IDBFactory } from "fake-indexeddb";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { tableOf } from "../game/screen/table";
import { setLanguage } from "../i18n";
import { AddBot, botName } from "../lobby/AddBot";
import { PlayerList } from "../lobby/PlayerList";
import { HistoryList } from "../pages/HistoryPage";
import { computerPlayers } from "../session/session";
import {
  clearGames,
  type GameRecord,
  loadGames,
  MAX_GAMES,
  recordOf,
  saveGame,
  statsOf,
} from "./history";

const REG = buildRegistry([basePack]);
afterEach(() => setLanguage("sv"));

/** A whole game played by the app's computer players only. */
function botGame(): GameState {
  let s = createGame(
    {
      players: [
        { id: "p1", name: "Ada", color: "red" },
        { id: "p2", name: "Dator 1", color: "blue" },
        { id: "p3", name: "Dator 2", color: "green" },
      ],
      startPlayer: "p1",
      packs: ["base"],
    },
    REG,
    "history",
  );
  const move = computerPlayers("ROOM");
  for (let n = 0; n < 20000 && s.status !== "finished"; n++) {
    const player = s.seatOrder.find((p) => legalActions(s, p, REG).length > 0);
    if (!player) throw new Error(`stuck in ${s.step?.id}`);
    const action = move({
      state: s,
      player,
      level: player === "p2" ? "easy" : "normal",
      actions: legalActions(s, player, REG),
      registry: REG,
    });
    if (!action) throw new Error("no move");
    const r = applyAction(s, action, REG);
    if (!r.ok) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const lobby: LobbyPlayer[] = [
  { id: "p1", name: "Ada", color: "red", ready: true, connected: true, host: true, bot: null },
  {
    id: "p2",
    name: "Dator 1",
    color: "blue",
    ready: true,
    connected: true,
    host: false,
    bot: "easy",
  },
  {
    id: "p3",
    name: "Dator 2",
    color: "green",
    ready: true,
    connected: true,
    host: false,
    bot: "normal",
  },
];

describe("computer players", () => {
  it("the app's easy and medium computers play a whole game with legal moves", () => {
    expect(botGame().status).toBe("finished");
  });

  it("names count up and the lobby marks them", () => {
    expect(botName("Dator", lobby)).toBe("Dator 3");
    expect(botName("Dator", [])).toBe("Dator 1");
    setLanguage("en");
    const list = renderToStaticMarkup(<PlayerList players={lobby} me="p1" editable />);
    expect(list).toContain("Computer · Easy");
    expect(list).toContain("Computer · Medium");
    expect(list).toContain("Remove Dator 1");
    const add = renderToStaticMarkup(<AddBot players={lobby} max={4} onAdd={() => {}} />);
    expect(add).toContain("Add a computer player");
    expect(
      renderToStaticMarkup(
        <AddBot players={[...lobby, lobby[0] as LobbyPlayer]} max={4} onAdd={() => {}} />,
      ),
    ).toContain("All seats are taken.");
  });
});

describe("game history", () => {
  const finished = botGame();
  const view = viewFor(finished, "p1", REG);
  const record = recordOf("ROOM", view, tableOf(view), lobby, { orange: 2, blue: 1 }, 1_000);

  it("a record has the standings, who I was, the computers and what I bought", () => {
    expect(record.me).toBe("p1");
    expect(record.players.map((p) => p.place)).toEqual(
      [...record.players.map((p) => p.place)].sort(),
    );
    expect(record.players.find((p) => p.id === "p2")?.bot).toBe(true);
    expect(record.players.find((p) => p.id === "p1")?.bot).toBe(false);
    expect(record.id).toMatch(/^ROOM:/);
  });

  it("stats over several games", () => {
    const won: GameRecord = {
      ...record,
      id: "b",
      players: record.players.map((p) => ({
        ...p,
        place: p.id === "p1" ? 1 : 2,
        score: p.id === "p1" ? 60 : 10,
      })),
      bought: { orange: 1, green: 4 },
    };
    const lost: GameRecord = {
      ...record,
      id: "c",
      players: record.players.map((p) => ({
        ...p,
        place: p.id === "p1" ? 3 : 1,
        score: p.id === "p1" ? 20 : 50,
      })),
      bought: {},
    };
    const stats = statsOf([won, lost]);
    expect(stats).toMatchObject({ played: 2, wins: 1, best: 60, average: 40, averagePlace: 2 });
    expect(stats.favourites[0]).toEqual({ color: "green", count: 4 });
    expect(statsOf([]).best).toBeNull();
  });

  it("saves each game once, newest first, keeps at most MAX_GAMES, and clears", async () => {
    const db = new IDBFactory();
    await saveGame(record, db);
    await saveGame({ ...record, bought: {} }, db);
    expect(await loadGames(db)).toEqual([record]);
    for (let i = 0; i < MAX_GAMES + 3; i++)
      await saveGame({ ...record, id: `g${i}`, finishedAt: 2_000 + i }, db);
    const all = await loadGames(db);
    expect(all).toHaveLength(MAX_GAMES);
    expect(all[0]?.id).toBe(`g${MAX_GAMES + 2}`);
    await clearGames(db);
    expect(await loadGames(db)).toEqual([]);
  });

  it("the history page lists games and stats", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(<HistoryList games={[record]} />);
    expect(html).toContain("Played");
    expect(html).toContain("Ada (you)");
    expect(html).toContain("Dator 1 · Computer");
    expect(html).toContain("Most bought ingredients");
    expect(renderToStaticMarkup(<HistoryList games={[]} />)).toContain("No finished games");
  });
});
