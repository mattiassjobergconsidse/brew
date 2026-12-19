/**
 * Illustrated pack: icons (box ±20). Shaded versions of the basic icons, same
 * shapes so they read the same; icons not redrawn yet fall back to the basic
 * pack.
 */
import type { ReactNode } from "react";
import { basicIcon } from "../basic/icons";
import type { IconName, IconProps } from "../types";

const INK = "#3a2a1c";

function vpTag(count: number | undefined): ReactNode {
  return (
    <g>
      <path
        d="M-14 -12 H14 V12 H-14 V6 L-18 0 L-14 -6Z"
        fill="url(#ill-parch)"
        stroke="var(--ink-600)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path d="M-11 -9 H11" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} />
      <circle cx={-14} cy={0} r={1.6} fill="var(--wood-700)" />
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

export function illustratedIcon(name: IconName, p: IconProps = {}): ReactNode {
  const player = p.player ?? "red";
  switch (name) {
    case "ruby":
      return (
        <g strokeLinejoin="round">
          <ellipse cy={15} rx={12} ry={2.5} fill="#000" opacity={0.2} />
          <path
            d="M-14 -4 L-6 -14 L6 -14 L14 -4 L0 15Z"
            fill="url(#ill-ruby)"
            stroke="#5a0010"
            strokeWidth={1.2}
          />
          <path d="M-6 -14 L-3 -4 L3 -4 L6 -14Z" fill="#ff8a98" opacity={0.75} />
          <path d="M-14 -4 L-3 -4 L0 15Z" fill="#7e0a1c" opacity={0.35} />
          <path d="M3 -4 L14 -4 L0 15Z" fill="#fff" opacity={0.12} />
          <path d="M-4 -12 L-1 -6" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
        </g>
      );
    case "coin":
      return (
        <g>
          <circle cy={2} r={15} fill="var(--gold-800)" />
          <circle r={15} fill="url(#ill-gold)" stroke="var(--gold-800)" strokeWidth={1.6} />
          <circle
            r={11}
            fill="none"
            stroke="var(--gold-800)"
            strokeOpacity={0.6}
            strokeWidth={1.2}
          />
          <circle
            r={10}
            fill="none"
            stroke="#fff6d8"
            strokeOpacity={0.5}
            strokeWidth={0.8}
            transform="translate(-.6,-.6)"
          />
          <path
            d="M-4 -5 Q0 -9 4 -5 Q0 -1 4 4 Q0 8 -4 4"
            fill="none"
            stroke="var(--gold-800)"
            strokeWidth={2}
          />
          <path
            d="M-9 -8 Q-5 -12 0 -12"
            stroke="#fff"
            strokeOpacity={0.7}
            strokeWidth={1.6}
            fill="none"
            strokeLinecap="round"
          />
        </g>
      );
    case "vp":
      return vpTag(p.count);
    case "droplet":
      return (
        <g>
          <circle cy={2} r={15} fill="#1a1008" opacity={0.5} />
          <circle r={15} fill={`url(#ill-disc-${player})`} stroke="#1a1008" strokeWidth={1.4} />
          <circle r={12} fill="none" stroke="#fff" strokeOpacity={0.25} />
          <path
            d="M0 -9 Q8 2 0 8 Q-8 2 0 -9Z"
            fill="#fff"
            fillOpacity={0.25}
            stroke="#fff"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
        </g>
      );
    case "flaskFull":
    case "flaskEmpty": {
      const full = name === "flaskFull";
      return (
        <g>
          <path
            d="M-4 -16 H4 V-7 Q13 -2 13 6 Q13 16 0 16 Q-13 16 -13 6 Q-13 -2 -4 -7Z"
            fill="#dcecf0"
            fillOpacity={0.85}
            stroke="var(--ink-600)"
            strokeWidth={1.4}
          />
          {full ? (
            <path
              d="M-12.5 4 Q0 -1 12.5 4 Q12.5 15 0 15 Q-12.5 15 -12.5 4Z"
              fill="url(#ill-broth)"
            />
          ) : null}
          {full ? <circle cx={4} cy={9} r={1.6} fill="#e3f1ea" opacity={0.7} /> : null}
          <path
            d="M-8 2 Q-9 9 -5 13"
            fill="none"
            stroke="#fff"
            strokeOpacity={0.8}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
          {full ? (
            <rect
              x={-5}
              y={-20}
              width={10}
              height={5}
              rx={1.5}
              fill="url(#ill-wood)"
              stroke="var(--wood-900)"
            />
          ) : null}
        </g>
      );
    }
    case "bag":
      return (
        <g strokeLinejoin="round">
          <path
            d="M-6 -12 Q0 -16 6 -12 L4 -8 Q14 -2 13 8 Q12 16 0 16 Q-12 16 -13 8 Q-14 -2 -4 -8Z"
            fill="url(#ill-cloth)"
            stroke="#000"
            strokeWidth={1.2}
          />
          <path
            d="M-8 -2 Q-10 6 -6 12 M3 -4 Q6 4 4 13"
            fill="none"
            stroke="#000"
            strokeOpacity={0.35}
            strokeWidth={1.2}
          />
          <path d="M-5 -9 Q0 -6 5 -9" stroke="var(--gold-400)" strokeWidth={1.8} fill="none" />
          <circle cx={5} cy={-8} r={1.6} fill="var(--gold-300)" />
        </g>
      );
    case "ratStone":
      return (
        <g>
          <circle cy={2} r={15} fill="#1a1008" opacity={0.5} />
          <circle r={15} fill={`url(#ill-disc-${player})`} stroke="#1a1008" strokeWidth={1.4} />
          <circle r={12} fill="none" stroke="#fff" strokeOpacity={0.25} />
          <path
            d="M-7 6 Q-8 -4 0 -6 Q7 -6 7 1 Q3 6 -3 5 M7 -4 L10 -8 M-7 6 Q-12 8 -10 12"
            fill="none"
            stroke="#fff"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </g>
      );
    case "die":
      return (
        <g>
          <rect x={-16} y={-15} width={34} height={34} rx={7} fill="#000" opacity={0.22} />
          <rect
            x={-17}
            y={-17}
            width={34}
            height={34}
            rx={7}
            fill="url(#ill-ivory)"
            stroke="#8a8378"
            strokeWidth={1.3}
          />
          <path d="M-12 -14 H10" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
          <circle r={3.4} fill={INK} />
          <circle cx={-0.8} cy={-0.8} r={1} fill="#fff" opacity={0.4} />
        </g>
      );
    case "seal0":
    case "seal50": {
      const side = name === "seal0" ? 0 : 50;
      return (
        <g>
          <ellipse cy={16} rx={14} ry={3} fill="#000" opacity={0.25} />
          <path
            d="M0 -17 Q5 -15 8 -16 Q11 -12 15 -10 Q14 -5 17 0 Q14 5 15 10 Q11 12 8 16 Q4 15 0 17 Q-4 15 -8 16 Q-11 12 -15 10 Q-14 5 -17 0 Q-14 -5 -15 -10 Q-11 -12 -8 -16 Q-5 -15 0 -17Z"
            fill="url(#ill-wax)"
            stroke="#4f0a0e"
            strokeWidth={1.1}
          />
          <circle r={11} fill="none" stroke="#5f0d12" strokeWidth={1.6} />
          <circle
            r={11}
            fill="none"
            stroke="#f08a92"
            strokeOpacity={0.6}
            strokeWidth={0.8}
            transform="translate(-.6,-.6)"
          />
          <text
            y={5}
            textAnchor="middle"
            fontFamily="Fondamento, serif"
            fontSize={side === 0 ? 15 : 12}
            fill="#f6d9c0"
            stroke="#4f0a0e"
            strokeWidth={0.6}
            paintOrder="stroke"
          >
            {side}
          </text>
        </g>
      );
    }
    case "lamp":
      return (
        <g>
          <circle cy={2} r={12} fill="var(--gold-300)" opacity={0.35} filter="url(#ill-glow)" />
          <path d="M-3 -18h6v4h-6z" fill="var(--wood-900)" />
          <path
            d="M-9 -14h18l-3 6h-12z"
            fill="url(#ill-gold)"
            stroke="var(--wood-900)"
            strokeWidth={1.3}
          />
          <path
            d="M-8 -8h16v16a8 8 0 0 1-16 0z"
            fill="#fff3c8"
            opacity={0.9}
            stroke="var(--gold-800)"
            strokeWidth={0.8}
          />
          <path d="M0 -5c3.5 4 3.5 7.5 0 10c-3.5-2.5-3.5-6 0-10z" fill="#f08a2e" />
          <path d="M0 -1c1.6 2 1.6 3.6 0 5c-1.6-1.4-1.6-3 0-5z" fill="#ffe27a" />
          <path
            d="M-10 8h20v4h-20z"
            fill="url(#ill-gold)"
            stroke="var(--wood-900)"
            strokeWidth={1.3}
          />
        </g>
      );
    case "stir":
      return (
        <g>
          <circle r={15.5} fill="url(#ill-metal-red)" stroke="#1a1008" strokeWidth={1.2} />
          <circle r={12} fill="url(#ill-broth)" />
          <circle cx={-4} cy={3} r={1.6} fill="#e3f1ea" opacity={0.7} />
          <circle cx={3} cy={6} r={1} fill="#e3f1ea" opacity={0.7} />
          <path d="M-2 -19 6 8" stroke="url(#ill-wood)" strokeWidth={5} strokeLinecap="round" />
          <path d="M-2 -19 6 8" stroke="#3b2516" strokeOpacity={0.5} strokeWidth={0.8} />
        </g>
      );
    default:
      return basicIcon(name, p);
  }
}
