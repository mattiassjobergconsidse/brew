/**
 * Basic pack: icons and bonus-die faces (STYLE_GUIDE §6), drawn in a box of
 * ±20. Ported from the approved style board; the empty flask, the seal and the
 * die faces are new in the same style.
 */
import type { PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";
import type { IconName, IconProps } from "../types";
import { basicChip } from "./chips";

const INK = "#3a2a1c";
const DARK: Readonly<Record<PlayerColor, string>> = {
  yellow: "#6b5208",
  blue: "#0e1d47",
  green: "#123d1f",
  red: "#5b0c0e",
};

function vpTag(count: number | undefined, scale = 1): ReactNode {
  return (
    <g transform={`scale(${scale})`}>
      <rect
        x={-14}
        y={-12}
        width={28}
        height={24}
        rx={3}
        fill="var(--parch-200)"
        stroke="var(--ink-600)"
        strokeWidth={1.5}
      />
      <path
        d="M-14 -6 L-18 0 L-14 6"
        fill="var(--parch-200)"
        stroke="var(--ink-600)"
        strokeWidth={1.5}
      />
      <text
        y={6}
        textAnchor="middle"
        fontFamily="Alegreya Sans, sans-serif"
        fontWeight={800}
        fontSize={16}
        fill={INK}
      >
        {count ?? ""}
      </text>
    </g>
  );
}

const ruby: ReactNode = (
  <g>
    <path d="M-14 -4 L-6 -14 L6 -14 L14 -4 L0 15Z" fill="var(--ruby)" stroke="#5a0010" />
    <path
      d="M-6 -14 L-2 -4 L2 -4 L6 -14 M-14 -4 H14 M-2 -4 L0 15 M2 -4 L0 15"
      stroke="#ff9aa6"
      strokeWidth={0.8}
      fill="none"
    />
  </g>
);

const dropGlyph = (stroke = "#fff", width = 2.4) => (
  <path d="M0 -9 Q8 2 0 8 Q-8 2 0 -9Z" fill="none" stroke={stroke} strokeWidth={width} />
);

function flask(full: boolean): ReactNode {
  return (
    <g>
      <path
        d="M-4 -16 H4 V-7 Q13 -2 13 6 Q13 16 0 16 Q-13 16 -13 6 Q-13 -2 -4 -7Z"
        fill="#cfe3e8"
        stroke="var(--ink-600)"
        strokeWidth={1.5}
      />
      {full ? (
        <path d="M-12 4 Q0 0 12 4 Q12 15 0 15 Q-12 15 -12 4Z" fill="var(--broth-500)" />
      ) : (
        <path d="M-7 12 Q0 14 7 12" fill="none" stroke="var(--broth-500)" strokeWidth={1.5} />
      )}
      <rect
        x={-5}
        y={-19}
        width={10}
        height={4}
        rx={1.5}
        fill={full ? "var(--wood-500)" : "none"}
        stroke={full ? "var(--wood-900)" : "none"}
      />
    </g>
  );
}

function seal(side: 0 | 50): ReactNode {
  return (
    <g>
      <path
        d="M0 -17 Q5 -15 8 -16 Q11 -12 15 -10 Q14 -5 17 0 Q14 5 15 10 Q11 12 8 16 Q4 15 0 17 Q-4 15 -8 16 Q-11 12 -15 10 Q-14 5 -17 0 Q-14 -5 -15 -10 Q-11 -12 -8 -16 Q-5 -15 0 -17Z"
        fill="#9c1b22"
        stroke="#4f0a0e"
        strokeWidth={1.2}
      />
      <circle r={11} fill="none" stroke="#d8606a" strokeWidth={1.2} />
      <text
        y={5}
        textAnchor="middle"
        fontFamily="Fondamento, serif"
        fontSize={side === 0 ? 15 : 12}
        fill="#f6d9c0"
      >
        {side}
      </text>
    </g>
  );
}

export function basicIcon(name: IconName, p: IconProps = {}): ReactNode {
  const player = p.player ?? "red";
  switch (name) {
    case "ruby":
      return ruby;
    case "coin":
      return (
        <g>
          <circle r={15} fill="var(--gold-400)" stroke="var(--gold-800)" strokeWidth={2} />
          <circle r={10} fill="none" stroke="var(--gold-600)" />
          <path
            d="M-4 -5 Q0 -9 4 -5 Q0 -1 4 4 Q0 8 -4 4"
            fill="none"
            stroke="var(--gold-800)"
            strokeWidth={1.8}
          />
        </g>
      );
    case "vp":
      return vpTag(p.count);
    case "droplet":
      return (
        <g>
          <circle r={15} fill={`var(--p-${player})`} stroke={DARK[player]} strokeWidth={2} />
          {dropGlyph()}
        </g>
      );
    case "ratStone":
      return (
        <g>
          <circle r={15} fill={`var(--p-${player})`} stroke={DARK[player]} strokeWidth={2} />
          <path
            d="M-7 6 Q-8 -4 0 -6 Q7 -6 7 1 Q3 6 -3 5 M7 -4 L10 -8 M-7 6 Q-12 8 -10 12"
            fill="none"
            stroke="#fff"
            strokeWidth={2}
          />
        </g>
      );
    case "flaskFull":
      return flask(true);
    case "flaskEmpty":
      return flask(false);
    case "bag":
      return (
        <g>
          <path
            d="M-6 -12 Q0 -16 6 -12 L4 -8 Q14 -2 13 8 Q12 16 0 16 Q-12 16 -13 8 Q-14 -2 -4 -8Z"
            fill="#2b2420"
            stroke="#000"
            strokeWidth={1.2}
          />
          <path d="M-5 -9 Q0 -6 5 -9" stroke="var(--gold-400)" strokeWidth={1.5} fill="none" />
        </g>
      );
    case "die":
      return dieBody(<circle r={3.2} fill={INK} />);
    case "seal0":
      return seal(0);
    case "seal50":
      return seal(50);
    case "lamp":
      // The round marker's brass lamp (status bar).
      return (
        <g>
          <path d="M-3 -18h6v4h-6z" fill="var(--wood-900)" />
          <path
            d="M-9 -14h18l-3 6h-12z"
            fill="var(--gold-600)"
            stroke="var(--wood-900)"
            strokeWidth={1.5}
          />
          <path d="M-8 -8h16v16a8 8 0 0 1-16 0z" fill="var(--gold-300)" opacity={0.9} />
          <path d="M0 -4c3 4 3 7 0 9c-3-2-3-5 0-9z" fill="var(--chip-orange)" />
          <path
            d="M-10 8h20v4h-20z"
            fill="var(--gold-600)"
            stroke="var(--wood-900)"
            strokeWidth={1.5}
          />
        </g>
      );
    case "stir":
      // A pot of broth with a wooden spoon ("stir the pot" banner).
      return (
        <g>
          <circle r={15} fill="var(--broth-500)" stroke="var(--parch-100)" strokeWidth={3} />
          <path d="M-2 -19 6 8" stroke="var(--wood-500)" strokeWidth={5} strokeLinecap="round" />
        </g>
      );
  }
}

function dieBody(face: ReactNode): ReactNode {
  return (
    <g>
      <rect
        x={-17}
        y={-17}
        width={34}
        height={34}
        rx={7}
        fill="#f4f1ea"
        stroke="#8a8378"
        strokeWidth={1.5}
      />
      {face}
    </g>
  );
}

/** A bonus-die face's glyph (without the die), so other packs can reuse it. */
export function basicDieGlyph(face: Reward): ReactNode {
  switch (face.kind) {
    case "vp":
      return vpTag(face.amount, 0.7);
    case "ruby":
      return <g transform="scale(.75)">{ruby}</g>;
    case "droplet":
      return (
        <g>
          <g transform="translate(-4,0) scale(.9)">{dropGlyph(INK, 2.2)}</g>
          <path d="M5 0 H13 M10 -3 L13 0 L10 3" fill="none" stroke={INK} strokeWidth={2} />
        </g>
      );
    case "chip":
      return <g transform="scale(.42)">{basicChip({ color: face.color, value: face.value })}</g>;
  }
}

/** A bonus-die face: black line icons on cream (pumpkin, droplet + arrow, ruby, VP tags). */
export function basicDieFace(face: Reward): ReactNode {
  return dieBody(basicDieGlyph(face));
}
