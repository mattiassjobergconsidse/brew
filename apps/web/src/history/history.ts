/**
 * Game history and stats (PLAN.md Phase 18): every finished game this device
 * played is saved in IndexedDB — who played, scores and places, and what this
 * player bought (as far as this device saw). Nothing leaves the device.
 */
import type { BaseTableView } from "@brew/content";
import type { ChipColor, PlayerColor, PlayerId, PlayerView } from "@brew/engine";
import type { LobbyPlayer } from "@brew/protocol";

export interface HistoryPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: PlayerColor;
  readonly score: number;
  readonly place: number;
  readonly bot: boolean;
}

export interface GameRecord {
  /** Room + final standings: the same finished game is saved once. */
  readonly id: string;
  readonly finishedAt: number;
  readonly rounds: number;
  /** This device's player, if it had a seat. */
  readonly me: PlayerId | null;
  readonly players: readonly HistoryPlayer[];
  /** Ingredients this player bought, by colour (what this device saw). */
  readonly bought: Readonly<Partial<Record<ChipColor, number>>>;
}

/** Build the record of a finished game from the final view. */
export function recordOf(
  roomId: string,
  view: PlayerView,
  table: BaseTableView | null,
  lobby: readonly LobbyPlayer[],
  bought: Readonly<Partial<Record<ChipColor, number>>>,
  now: number,
): GameRecord {
  const places = new Map((table?.result ?? []).map((r) => [r.player, r.place] as const));
  const sorted = [...view.players].sort((a, b) => b.score - a.score);
  const players = view.players.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color as PlayerColor,
    score: p.score,
    place: places.get(p.id) ?? sorted.findIndex((q) => q.id === p.id) + 1,
    bot: lobby.find((l) => l.id === p.id)?.bot != null,
  }));
  const standings = [...players].sort((a, b) => a.place - b.place || a.id.localeCompare(b.id));
  return {
    id: `${roomId}:${standings.map((p) => `${p.id}=${p.score}`).join(",")}`,
    finishedAt: now,
    rounds: view.rounds,
    me: view.viewer === "spectator" ? null : (view.viewer as PlayerId),
    players: standings,
    bought,
  };
}

export interface Stats {
  readonly played: number;
  readonly wins: number;
  readonly best: number | null;
  readonly average: number | null;
  readonly averagePlace: number | null;
  /** Most bought colours, most first. */
  readonly favourites: readonly { color: ChipColor; count: number }[];
}

export function statsOf(games: readonly GameRecord[]): Stats {
  const mine = games.flatMap((g) => {
    const me = g.players.find((p) => p.id === g.me);
    return me ? [me] : [];
  });
  const totals = new Map<ChipColor, number>();
  for (const g of games)
    for (const [c, n] of Object.entries(g.bought) as [ChipColor, number][])
      totals.set(c, (totals.get(c) ?? 0) + n);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    played: mine.length,
    wins: mine.filter((p) => p.place === 1).length,
    best: mine.length ? Math.max(...mine.map((p) => p.score)) : null,
    average: avg(mine.map((p) => p.score)),
    averagePlace: avg(mine.map((p) => p.place)),
    favourites: [...totals]
      .map(([color, count]) => ({ color, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  };
}

// ── IndexedDB ─────────────────────────────────────────────────────────────────

const DB = "brygd-history";
const STORE = "games";
/** Keep the newest games only. */
export const MAX_GAMES = 200;

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function loadGames(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<GameRecord[]> {
  if (!factory) return [];
  try {
    const db = await open(factory);
    try {
      const all = await request(db.transaction(STORE).objectStore(STORE).getAll());
      return (all as GameRecord[]).sort((a, b) => b.finishedAt - a.finishedAt);
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

/** Save a finished game (once; a second save of the same game changes nothing). */
export async function saveGame(
  record: GameRecord,
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<void> {
  if (!factory) return;
  const db = await open(factory);
  try {
    const store = db.transaction(STORE, "readwrite").objectStore(STORE);
    if (await request(store.get(record.id))) return;
    await request(store.add(record));
  } finally {
    db.close();
  }
  const games = await loadGames(factory);
  if (games.length > MAX_GAMES) {
    const db2 = await open(factory);
    try {
      const store = db2.transaction(STORE, "readwrite").objectStore(STORE);
      for (const old of games.slice(MAX_GAMES)) await request(store.delete(old.id));
    } finally {
      db2.close();
    }
  }
}

export async function clearGames(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<void> {
  if (!factory) return;
  const db = await open(factory);
  try {
    await request(db.transaction(STORE, "readwrite").objectStore(STORE).clear());
  } finally {
    db.close();
  }
}
