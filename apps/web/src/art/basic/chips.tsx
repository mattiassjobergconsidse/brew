/**
 * Basic pack: ingredient chips (STYLE_GUIDE §5), ported from the approved style
 * board. A lobed outline per colour (the lobe count tells chips apart without
 * colour), an original pictogram on the left and the numeral lower right.
 */
import type { ChipColor, ChipValue } from "@brew/engine";
import type { ReactNode } from "react";

const INK = "#3a2a1c";

/** Lobes per colour (STYLE_GUIDE §5); every count differs. */
export const LOBES: Readonly<Record<ChipColor, number>> = {
  white: 6,
  orange: 8,
  green: 4,
  blue: 5,
  red: 7,
  yellow: 3,
  purple: 9,
  black: 2,
};

/** Darker rim tone per colour (one shadow tone per shape). */
const RIM: Readonly<Record<ChipColor, string>> = {
  white: "#9fb3bd",
  orange: "#9a4c12",
  green: "#2c5f29",
  blue: "#244f75",
  red: "#7e1a1e",
  yellow: "#9a7a10",
  purple: "#5e2459",
  black: "#0f0c12",
};

/** A lobed "bubble" outline: `n` lobes around radius `r`, `wobble` deep. */
export function blobPath(n: number, r: number, wobble = 0.12): string {
  const steps = n * 24;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const rr = r * (1 + wobble * Math.abs(Math.cos((a * n) / 2)) ** 0.6 - wobble * 0.5);
    d += `${i ? "L" : "M"}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return `${d}Z`;
}

const PATHS: Record<ChipColor, { rim: string; fill: string }> = Object.fromEntries(
  (Object.keys(LOBES) as ChipColor[]).map((c) => [
    c,
    { rim: blobPath(LOBES[c], 28), fill: blobPath(LOBES[c], 25.5) },
  ]),
) as Record<ChipColor, { rim: string; fill: string }>;

/** Original pictograms, each drawn in a box of about ±16. */
export const PICTOGRAMS: Readonly<Record<ChipColor, ReactNode>> = {
  white: (
    <g fill="#f7f0d8" stroke={INK} strokeWidth={1.2}>
      {(
        [
          [-8, -6],
          [0, -9],
          [8, -5],
          [-5, 2],
          [4, 3],
          [-1, -2],
        ] as const
      ).map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={5} />
      ))}
      <path d="M0 6 Q1 12 -3 16" fill="none" />
    </g>
  ),
  orange: (
    <g stroke={INK} strokeWidth={1.2}>
      <ellipse cx={0} cy={2} rx={13} ry={11} fill="#f29a45" />
      <path d="M-5 -8 Q-7 2 -5 12 M5 -8 Q7 2 5 12 M0 -9 V13" fill="none" />
      <path d="M0 -9 Q2 -15 6 -16" fill="none" stroke="#3e6b2a" strokeWidth={2.4} />
    </g>
  ),
  green: (
    <g stroke={INK} strokeWidth={1.3} fill="#b9e08f">
      <path
        d="M-14 -10 L-6 -3 M-15 0 L-7 0 M-14 10 L-6 4 M14 -10 L6 -3 M15 0 L7 0 M14 10 L6 4"
        fill="none"
      />
      <ellipse cx={0} cy={3} rx={7} ry={9} />
      <circle cx={0} cy={-8} r={4} />
      <path d="M0 -3 V10 M-5 3 H5" stroke="#f3f8e6" strokeWidth={1.6} />
    </g>
  ),
  blue: (
    <g stroke={INK} strokeWidth={1.3}>
      <path d="M-10 -6 Q-10 -15 0 -15 Q12 -15 12 -4 L16 10 L4 4 Q-10 6 -10 -6Z" fill="#eef4fa" />
      <circle cx={1} cy={-6} r={3.6} fill={INK} />
    </g>
  ),
  red: (
    <g stroke={INK} strokeWidth={1.3}>
      <path d="M-14 0 Q-13 -15 0 -15 Q13 -15 14 0 Z" fill="#e2403c" />
      <rect x={-4} y={0} width={8} height={12} rx={3} fill="#f4ead8" />
      {(
        [
          [-7, -7],
          [1, -10],
          [7, -4],
          [-1, -3],
        ] as const
      ).map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={2} fill="#fff" stroke="none" />
      ))}
    </g>
  ),
  yellow: (
    <g stroke={INK} strokeWidth={1.3} fill="#c79a5a">
      <path d="M-4 -10 Q0 -14 4 -10 L5 2 L9 12 M5 2 L1 13 M-4 -10 L-5 2 L-9 12 M-5 2 L-1 13 M-4 -4 L-12 -8 M4 -4 L12 -9" />
      <path
        d="M-3 -12 L-6 -18 M0 -13 L0 -19 M3 -12 L6 -18"
        stroke="#5c8a2c"
        strokeWidth={1.8}
        fill="none"
      />
    </g>
  ),
  purple: (
    <g stroke={INK} strokeWidth={1.2} fill="#f1cdf0">
      <path d="M-8 -6 Q-8 -16 0 -16 Q9 -16 9 -6 Q10 4 4 8 Q8 14 2 17 Q-2 12 -6 10 Q-10 4 -8 -6Z" />
      <circle cx={-3} cy={-8} r={2} fill={INK} />
      <circle cx={4} cy={-8} r={2} fill={INK} />
      <path d="M-2 -2 Q1 0 3 -2" fill="none" />
    </g>
  ),
  black: (
    <g stroke="#d8d2dc" strokeWidth={1.2} fill="#9a93a6">
      <path d="M0 -6 Q-14 -18 -16 -4 Q-14 6 -2 2Z M0 -6 Q14 -18 16 -4 Q14 6 2 2Z M-2 3 Q-10 14 -3 12 M2 3 Q10 14 3 12" />
      <ellipse cx={0} cy={0} rx={3} ry={9} fill="#e9e3d2" />
    </g>
  ),
};

/** Numeral colours: white chips get a dark numeral, all others white with a dark stroke. */
export function numeralColors(color: ChipColor): { fill: string; stroke: string } {
  return color === "white"
    ? { fill: INK, stroke: "#ffffff" }
    : { fill: "#ffffff", stroke: "#1a120b" };
}

export function basicChip({
  color,
  value,
  shadow = false,
}: {
  color: ChipColor;
  value: ChipValue;
  shadow?: boolean;
}): ReactNode {
  const p = PATHS[color];
  const num = numeralColors(color);
  return (
    <g filter={shadow ? "url(#basic-soft)" : undefined}>
      <path d={p.rim} fill={RIM[color]} />
      <path d={p.fill} fill={`var(--chip-${color})`} />
      <ellipse cx={-8} cy={-12} rx={12} ry={6} fill="#fff" opacity={0.22} />
      <g transform="translate(-6,0) scale(.8)">{PICTOGRAMS[color]}</g>
      <text
        x={15}
        y={12}
        fontFamily="Alegreya Sans, sans-serif"
        fontWeight={800}
        fontStyle="italic"
        fontSize={22}
        textAnchor="middle"
        fill={num.fill}
        stroke={num.stroke}
        strokeWidth={1.4}
        paintOrder="stroke"
      >
        {value}
      </text>
    </g>
  );
}
