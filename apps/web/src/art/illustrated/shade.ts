/** Colour helpers for the illustrated pack: tints and shades of a hex colour. */

function parse(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex(rgb: readonly number[]): string {
  return `#${rgb
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Mix `color` toward `other` by `t` (0 = color, 1 = other). */
export function mix(color: string, other: string, t: number): string {
  const a = parse(color);
  const b = parse(other);
  return hex(a.map((v, i) => v + ((b[i] as number) - v) * t));
}

export const lighten = (c: string, t: number): string => mix(c, "#ffffff", t);
export const darken = (c: string, t: number): string => mix(c, "#1a1008", t);

/** Chip colours (tokens.css `--chip-*`); gradients need the hex values. */
export const CHIP_HEX = {
  white: "#e9eef0",
  orange: "#e07b2a",
  green: "#4f9a4a",
  blue: "#4a86b8",
  red: "#d0333a",
  yellow: "#e8c63a",
  purple: "#a24d9a",
  black: "#2f2935",
} as const;

/** Player colours (tokens.css `--p-*`). */
export const PLAYER_HEX = {
  yellow: "#e2b324",
  blue: "#2c4fa8",
  green: "#2f8a46",
  red: "#c0262b",
} as const;
