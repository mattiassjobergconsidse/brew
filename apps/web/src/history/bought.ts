/**
 * What this player bought during the current game (for the history's
 * "most bought ingredients"), kept per room in sessionStorage so a reload
 * mid-game doesn't lose it.
 */
import type { ChipColor } from "@brew/engine";

const key = (roomId: string) => `brygd.bought.${roomId}`;

type Counts = Partial<Record<ChipColor, number>>;

function read(roomId: string): Counts {
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(key(roomId)) ?? "{}") as Counts;
  } catch {
    return {};
  }
}

export function addBought(roomId: string, color: ChipColor): void {
  const counts = read(roomId);
  counts[color] = (counts[color] ?? 0) + 1;
  try {
    globalThis.sessionStorage?.setItem(key(roomId), JSON.stringify(counts));
  } catch {
    // Private mode: this game's purchases just aren't counted.
  }
}

/** The purchases so far; cleared once the game is saved (a new game starts at zero). */
export function takeBought(roomId: string): Counts {
  const counts = read(roomId);
  try {
    globalThis.sessionStorage?.removeItem(key(roomId));
  } catch {
    // Nothing to clear.
  }
  return counts;
}
