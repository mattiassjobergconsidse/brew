/**
 * Room codes, room secrets and the join link (PLAN.md §6.2).
 *
 *   https://<user>.github.io/<repo>/#/join?r=<roomId>&k=<roomSecret>
 *
 * The secret is the Trystero room password, so it encrypts signaling. It lives
 * in the URL fragment, which browsers never send to the web server.
 * Randomness is passed in (`randomBytes`), so these functions stay pure.
 */

/** Crockford base32: no I, L, O or U, so a code typed by hand is hard to get wrong. */
export const ROOM_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const ROOM_ID_LENGTH = 10;
export const ROOM_SECRET_BYTES = 16;

export type RandomBytes = (n: number) => Uint8Array;

/** A new room ID: 10 base32 characters. */
export function newRoomId(randomBytes: RandomBytes): string {
  return Array.from(randomBytes(ROOM_ID_LENGTH), (b) => ROOM_ALPHABET[b % 32]).join("");
}

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** base64url without padding. */
export function base64url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [a = 0, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    const chars = [n >> 18, (n >> 12) & 63, (n >> 6) & 63, n & 63].map((x) => B64URL[x]);
    out += chars.slice(0, Math.min(4, bytes.length - i + 1)).join("");
  }
  return out;
}

/** A new room secret: 16 random bytes, base64url (22 characters). */
export function newRoomSecret(randomBytes: RandomBytes): string {
  return base64url(randomBytes(ROOM_SECRET_BYTES));
}

/** Normalise a room ID typed by hand: upper case, no spaces or dashes, O→0, I/L→1. */
export function normaliseRoomId(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

export function isRoomId(value: string): boolean {
  return value.length === ROOM_ID_LENGTH && [...value].every((c) => ROOM_ALPHABET.includes(c));
}

export function isRoomSecret(value: string): boolean {
  return /^[A-Za-z0-9_-]{22,}$/.test(value);
}

export interface RoomRef {
  readonly roomId: string;
  readonly secret: string;
}

/** The join link for a room. `appUrl` is the app's base URL, e.g. "https://x.github.io/brew/". */
export function joinUrl(appUrl: string, room: RoomRef): string {
  const base = appUrl.split("#")[0] ?? appUrl;
  return `${base}#/join?r=${room.roomId}&k=${room.secret}`;
}

/** Read the room from a join link or fragment ("#/join?r=…&k=…"); null if it isn't a valid one. */
export function parseJoinFragment(urlOrHash: string): RoomRef | null {
  const hash = urlOrHash.includes("#") ? urlOrHash.slice(urlOrHash.indexOf("#") + 1) : urlOrHash;
  const [path, query = ""] = hash.split("?");
  if (path !== "/join") return null;
  const params = new Map(
    query.split("&").map((pair) => {
      const [key = "", value = ""] = pair.split("=");
      return [key, value] as const;
    }),
  );
  const roomId = normaliseRoomId(params.get("r") ?? "");
  const secret = params.get("k") ?? "";
  return isRoomId(roomId) && isRoomSecret(secret) ? { roomId, secret } : null;
}
