/**
 * Seat order helpers (PLAN.md §5.1.9). Seats are clockwise; "left" is the next
 * seat clockwise (R-SETUP-6).
 */
import type { PlayerId } from "./types";

interface Seating {
  readonly seatOrder: readonly PlayerId[];
  readonly startPlayer: PlayerId;
}

function seatIndex(seating: Seating, player: PlayerId): number {
  const i = seating.seatOrder.indexOf(player);
  if (i < 0) throw new RangeError(`unknown player ${player}`);
  return i;
}

/** The player to the left (next clockwise). */
export function leftOf(seating: Seating, player: PlayerId): PlayerId {
  const n = seating.seatOrder.length;
  return seating.seatOrder[(seatIndex(seating, player) + 1) % n] as PlayerId;
}

/** The player to the right (previous clockwise). */
export function rightOf(seating: Seating, player: PlayerId): PlayerId {
  const n = seating.seatOrder.length;
  return seating.seatOrder[(seatIndex(seating, player) - 1 + n) % n] as PlayerId;
}

/** Turn order for this round: start player first, then clockwise. */
export function turnOrder(seating: Seating): PlayerId[] {
  const start = seatIndex(seating, seating.startPlayer);
  const n = seating.seatOrder.length;
  return Array.from({ length: n }, (_, k) => seating.seatOrder[(start + k) % n] as PlayerId);
}
