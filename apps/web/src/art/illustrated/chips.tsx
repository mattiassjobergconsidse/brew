/**
 * Illustrated pack: ingredient chips (Phase 19). Same slots as the basic pack
 * (box ±34, outline radius 28, pictogram left, numeral lower right) and the
 * same lobe counts, but drawn as thick card tokens: an edge, a bevelled rim,
 * a lit face and shaded pictograms. Pure SVG with shared gradients (defined
 * once in `illustratedDefs`), so a chip costs no images and no filters.
 */
import type { ChipColor, ChipValue } from "@brew/engine";
import type { ReactNode } from "react";
import { blobPath, LOBES, numeralColors } from "../basic/chips";
import { CHIP_HEX, darken, lighten } from "./shade";

const INK = "#3a2a1c";
const COLORS = Object.keys(LOBES) as ChipColor[];

/** The face sits inside the rim: the same outline scaled (radius 24.5 of 28). */
const FACE = "scale(.875)";

/** Gradients for every chip colour, mounted once with the pack's defs. */
export function chipDefs(): ReactNode {
  return (
    <>
      {COLORS.map((c) => {
        const base = CHIP_HEX[c];
        return (
          <g key={c}>
            {/* Each outline is defined once and reused (edge, rim, face). */}
            <path id={`ill-blob-${c}`} d={blobPath(LOBES[c], 28)} />
            <linearGradient id={`ill-rim-${c}`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor={lighten(base, 0.3)} />
              <stop offset="0.55" stopColor={darken(base, 0.18)} />
              <stop offset="1" stopColor={darken(base, 0.45)} />
            </linearGradient>
            <radialGradient id={`ill-face-${c}`} cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" stopColor={lighten(base, c === "black" ? 0.2 : 0.38)} />
              <stop offset="0.55" stopColor={base} />
              <stop offset="1" stopColor={darken(base, 0.2)} />
            </radialGradient>
          </g>
        );
      })}
      {/* Pictogram materials, shared by all chips. */}
      <radialGradient id="ill-berry" cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#ece6cf" />
        <stop offset="1" stopColor="#b9b08f" />
      </radialGradient>
      <radialGradient id="ill-pumpkin" cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffc27a" />
        <stop offset="0.6" stopColor="#f08a2e" />
        <stop offset="1" stopColor="#a8501a" />
      </radialGradient>
      <radialGradient id="ill-spider" cx="0.4" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#e4f5c4" />
        <stop offset="0.6" stopColor="#a9d77c" />
        <stop offset="1" stopColor="#5d8f3a" />
      </radialGradient>
      <linearGradient id="ill-bone" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#e6ecf2" />
        <stop offset="1" stopColor="#a9b6c4" />
      </linearGradient>
      <radialGradient id="ill-cap" cx="0.4" cy="0.25" r="0.85">
        <stop offset="0" stopColor="#ff8a78" />
        <stop offset="0.55" stopColor="#e2382f" />
        <stop offset="1" stopColor="#8e1715" />
      </radialGradient>
      <radialGradient id="ill-root" cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#f0cf98" />
        <stop offset="0.6" stopColor="#c99556" />
        <stop offset="1" stopColor="#80582a" />
      </radialGradient>
      <radialGradient id="ill-wisp" cx="0.45" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#f4d6f3" stopOpacity="0.95" />
        <stop offset="1" stopColor="#c58cc4" stopOpacity="0.7" />
      </radialGradient>
      <linearGradient id="ill-wing" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c9c1d4" />
        <stop offset="1" stopColor="#7b7189" />
      </linearGradient>
    </>
  );
}

/** Shaded, original pictograms, each in a box of about ±16. */
export const ILLUSTRATED_PICTOGRAMS: Readonly<Record<ChipColor, ReactNode>> = {
  // A cluster of pale berries on a twig.
  white: (
    <g stroke={INK} strokeWidth={1}>
      <path d="M1 7 Q2 13 -3 17" fill="none" stroke="#6b4a2a" strokeWidth={1.8} />
      <path d="M2 9 Q9 8 11 13 Q5 14 2 9Z" fill="#7ba653" />
      {(
        [
          [-8, -5, 5],
          [1, -9, 5.2],
          [9, -4, 4.8],
          [-4, 3, 5],
          [5, 4, 4.6],
          [-1, -2, 5.2],
        ] as const
      ).map(([x, y, r]) => (
        <g key={`${x},${y}`}>
          <circle cx={x} cy={y} r={r} fill="url(#ill-berry)" />
          <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.25} fill="#fff" stroke="none" />
          <circle cx={x + r * 0.3} cy={y + r * 0.45} r={0.7} fill="#8c7f5c" stroke="none" />
        </g>
      ))}
    </g>
  ),
  // A ribbed pumpkin with a curled vine.
  orange: (
    <g stroke={INK} strokeWidth={1}>
      <ellipse cx={-6} cy={3} rx={8} ry={10.5} fill="url(#ill-pumpkin)" />
      <ellipse cx={6} cy={3} rx={8} ry={10.5} fill="url(#ill-pumpkin)" />
      <ellipse cx={0} cy={3} rx={7} ry={11.5} fill="url(#ill-pumpkin)" />
      <path d="M-3 -6 Q-4 3 -2 13 M3 -6 Q4 3 2 13" fill="none" stroke="#a8501a" strokeWidth={0.9} />
      <path d="M-2 -6 Q-1 -12 3 -14 L5 -12 Q2 -10 2 -6Z" fill="#6b8a35" />
      <path d="M3 -13 Q10 -17 12 -11 Q13 -7 9 -8" fill="none" stroke="#5d7f2c" strokeWidth={1.3} />
      <ellipse cx={-3} cy={-1} rx={2} ry={4} fill="#fff" opacity={0.45} stroke="none" />
    </g>
  ),
  // A round spider with a pale cross and jointed legs.
  green: (
    <g stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path
        d="M-5 -2 L-11 -9 L-15 -4 M-5 1 L-12 -1 L-16 4 M-5 4 L-11 7 L-14 13 M-4 7 L-8 12 L-9 17 M5 -2 L11 -9 L15 -4 M5 1 L12 -1 L16 4 M5 4 L11 7 L14 13 M4 7 L8 12 L9 17"
        fill="none"
        strokeWidth={1.3}
      />
      <ellipse cx={0} cy={4} rx={7.5} ry={9} fill="url(#ill-spider)" />
      <circle cx={0} cy={-7} r={4.5} fill="url(#ill-spider)" />
      <path d="M0 -1 V10 M-4.5 3.5 H4.5" stroke="#fbfff0" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={-1.6} cy={-8} r={0.9} fill={INK} stroke="none" />
      <circle cx={1.6} cy={-8} r={0.9} fill={INK} stroke="none" />
      <ellipse cx={-3} cy={0} rx={1.6} ry={3} fill="#fff" opacity={0.5} stroke="none" />
    </g>
  ),
  // A small bird skull in profile, with a hooked beak.
  blue: (
    <g stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path
        d="M-12 -3 Q-13 -15 -1 -15 Q11 -15 12 -5 L17 9 Q11 7 6 3 L4 7 Q-2 9 -7 6 Q-12 3 -12 -3Z"
        fill="url(#ill-bone)"
      />
      <circle cx={1} cy={-6} r={4.2} fill="#2a2433" />
      <circle cx={2.2} cy={-7.4} r={1.1} fill="#7d8da0" stroke="none" />
      <path d="M-8 -11 Q-5 -8 -7 -4 M9 -2 L14 7" fill="none" strokeWidth={0.8} />
      <path d="M-9 1 L-7 4 M-5 2 L-4 6" fill="none" strokeWidth={0.8} />
      <path
        d="M-10 -9 Q-7 -13 -2 -13"
        fill="none"
        stroke="#fff"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </g>
  ),
  // A spotted toadstool on a tuft of grass.
  red: (
    <g stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path d="M-4 1 Q-5 9 -6 13 H6 Q5 9 4 1Z" fill="#f4ead8" />
      <path d="M-5 6 Q0 8 5 6" fill="none" strokeWidth={0.8} />
      <path d="M-15 1 Q-15 -16 0 -16 Q15 -16 15 1 Q0 5 -15 1Z" fill="url(#ill-cap)" />
      <path d="M-12 1 Q0 4 12 1" fill="none" stroke="#f0d2bd" strokeWidth={1.2} />
      {(
        [
          [-8, -7, 2.6],
          [1, -11, 2.2],
          [8, -5, 2.4],
          [-1, -4, 1.8],
          [-11, -2, 1.4],
        ] as const
      ).map(([x, y, r]) => (
        <ellipse
          key={`${x},${y}`}
          cx={x}
          cy={y}
          rx={r}
          ry={r * 0.8}
          fill="#fff7ea"
          strokeWidth={0.6}
        />
      ))}
      <path
        d="M-11 15 L-8 11 L-6 15 M6 15 L8 10 L11 15"
        fill="none"
        stroke="#4f7a2c"
        strokeWidth={1.4}
      />
    </g>
  ),
  // A knobbly root creature with a leafy tuft.
  yellow: (
    <g stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path
        d="M-3 -10 L-8 -17 M0 -11 L0 -18 M3 -10 L8 -17"
        fill="none"
        stroke="#5c8a2c"
        strokeWidth={2}
      />
      <path
        d="M-4 9 L-9 15 M-1 10 L-2 17 M3 9 L7 15"
        fill="none"
        stroke="#80582a"
        strokeWidth={1.6}
      />
      <path d="M-6 -3 L-13 -7 M6 -3 L13 -8" fill="none" stroke="#80582a" strokeWidth={1.6} />
      <path d="M0 -12 Q8 -11 7 0 Q7 10 0 11 Q-7 10 -7 0 Q-8 -11 0 -12Z" fill="url(#ill-root)" />
      <circle cx={-2.5} cy={-3} r={1.3} fill={INK} stroke="none" />
      <circle cx={2.5} cy={-3} r={1.3} fill={INK} stroke="none" />
      <path d="M-2 2 Q0 4 2 2" fill="none" strokeWidth={0.9} />
      <path d="M-4 6 L-2 6 M3 -8 L5 -7" fill="none" strokeWidth={0.7} />
    </g>
  ),
  // A ghostly wisp with a curling tail.
  purple: (
    <g stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path
        d="M-9 -5 Q-9 -16 0 -16 Q10 -16 10 -5 Q11 4 5 8 Q11 12 6 17 Q4 12 -1 13 Q-4 16 -8 14 Q-5 11 -8 7 Q-11 2 -9 -5Z"
        fill="url(#ill-wisp)"
      />
      <ellipse cx={-3.5} cy={-7} rx={2} ry={2.6} fill="#3d2540" stroke="none" />
      <ellipse cx={4} cy={-7} rx={2} ry={2.6} fill="#3d2540" stroke="none" />
      <path d="M-2 -1 Q1 1 3 -1" fill="none" strokeWidth={0.9} />
      <path
        d="M-6 -12 Q-3 -14 0 -14"
        fill="none"
        stroke="#fff"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </g>
  ),
  // A moth with eye-spots on its wings and feathered antennae.
  black: (
    <g stroke="#e9e3d2" strokeWidth={1} strokeLinejoin="round">
      <path d="M-1 -9 Q-5 -15 -8 -16 M1 -9 Q5 -15 8 -16" fill="none" strokeWidth={1.1} />
      <path
        d="M-6 -15 L-7 -13 M-4 -13 L-6 -12 M6 -15 L7 -13 M4 -13 L6 -12"
        fill="none"
        strokeWidth={0.7}
      />
      <path
        d="M0 -5 Q-12 -17 -16 -6 Q-16 3 -2 1Z M0 -5 Q12 -17 16 -6 Q16 3 2 1Z"
        fill="url(#ill-wing)"
      />
      <path d="M-1 2 Q-12 6 -9 14 Q-4 13 -1 6Z M1 2 Q12 6 9 14 Q4 13 1 6Z" fill="url(#ill-wing)" />
      <circle cx={-9} cy={-5} r={2.6} fill="#f2c45a" strokeWidth={0.6} />
      <circle cx={9} cy={-5} r={2.6} fill="#f2c45a" strokeWidth={0.6} />
      <circle cx={-9} cy={-5} r={1.1} fill="#2a2330" stroke="none" />
      <circle cx={9} cy={-5} r={1.1} fill="#2a2330" stroke="none" />
      <ellipse cx={0} cy={0} rx={2.8} ry={9} fill="#e9e3d2" stroke="#2a2330" strokeWidth={0.8} />
      <path d="M-2 -3 H2 M-2.4 1 H2.4 M-2 5 H2" stroke="#9c927f" strokeWidth={0.8} />
    </g>
  ),
};

export function illustratedChip({
  color,
  value,
  shadow = false,
}: {
  color: ChipColor;
  value: ChipValue;
  shadow?: boolean;
}): ReactNode {
  const blob = `#ill-blob-${color}`;
  const num = numeralColors(color);
  const base = CHIP_HEX[color];
  return (
    <g>
      {shadow ? <ellipse cx={1.5} cy={5} rx={29} ry={27} fill="#000" opacity={0.3} /> : null}
      {/* The token's thickness. */}
      <use
        href={blob}
        transform="translate(0,2.6)"
        fill={darken(base, 0.55)}
        stroke={INK}
        strokeWidth={1.2}
      />
      <use href={blob} fill={`url(#ill-rim-${color})`} stroke={INK} strokeWidth={1.2} />
      {/* The face, with a thin shaded bevel where it meets the rim. */}
      <use
        href={blob}
        transform={FACE}
        fill={`url(#ill-face-${color})`}
        stroke={darken(base, 0.4)}
        strokeOpacity={0.55}
        strokeWidth={1.4}
      />
      <path
        d="M-22 -6 Q-18 -20 -4 -23"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.55}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <g transform="translate(-6,0) scale(.82)">{ILLUSTRATED_PICTOGRAMS[color]}</g>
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
        strokeWidth={1.6}
        paintOrder="stroke"
      >
        {value}
      </text>
    </g>
  );
}
