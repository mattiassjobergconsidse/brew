/**
 * Illustrated pack: the cauldron (metal rim with rivets, an iron lip and a
 * glowing, foamy broth), glossy bubbles and a wooden ladle. Same anchors as
 * the basic pack: positions come from layout.ts.
 */
import type { TrackSpace } from "@brew/content";
import type { PlayerColor } from "@brew/engine";
import type { ReactNode } from "react";

const numeral = {
  fontFamily: "Alegreya Sans, sans-serif",
  fontWeight: 800,
  fontStyle: "italic",
  textAnchor: "middle",
} as const;

/** Deterministic "random" numbers, so every render draws the same foam. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const RIVETS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  return { x: Math.cos(a) * 222, y: Math.sin(a) * 222 };
});

/** Foam bubbles hugging the broth's edge. */
const FOAM = (() => {
  const r = seeded(7);
  return Array.from({ length: 70 }, () => {
    const a = r() * Math.PI * 2;
    const d = 196 + r() * 12;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 2 + r() * 5 };
  });
})();

export function illustratedCauldronBody({
  rim,
  mini,
}: {
  rim: PlayerColor;
  mini: boolean;
}): ReactNode {
  return (
    <g>
      <circle r={229} fill={`url(#ill-metal-${rim})`} stroke="#1a1008" strokeWidth={2} />
      {mini ? null : (
        <>
          <circle r={225} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={1.5} />
          <path
            d="M-200 -90 A218 218 0 0 1 -60 -210"
            fill="none"
            stroke="#fff"
            strokeOpacity={0.35}
            strokeWidth={4}
            strokeLinecap="round"
          />
          {RIVETS.map((p) => (
            <g key={`${p.x},${p.y}`} transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}>
              <circle r={3.2} fill="#1a1008" opacity={0.45} cy={0.8} />
              <circle r={2.6} fill="url(#ill-rivet)" />
            </g>
          ))}
        </>
      )}
      <circle r={216} fill="url(#ill-iron)" />
      <circle r={209} fill="url(#ill-broth)" />
      {mini ? null : (
        <>
          {/* Slow swirls in the broth. */}
          <g
            fill="none"
            stroke="#e3f1ea"
            strokeOpacity={0.16}
            strokeWidth={10}
            strokeLinecap="round"
          >
            <path d="M-150 40 Q-120 -120 30 -140" />
            <path d="M140 -30 Q120 120 -20 150" />
            <path d="M-60 120 Q-150 60 -130 -20" strokeWidth={6} />
          </g>
          {FOAM.map((b) => (
            <circle
              key={`${b.x},${b.y}`}
              cx={b.x}
              cy={b.y}
              r={b.r}
              fill="#e3f1ea"
              fillOpacity={0.18}
              stroke="#e3f1ea"
              strokeOpacity={0.45}
              strokeWidth={0.8}
            />
          ))}
        </>
      )}
      {/* The lip's shadow on the broth. */}
      <circle r={209} fill="url(#ill-lip-shade)" />
    </g>
  );
}

export function illustratedBubble({
  space,
  radius,
  glow,
  mini,
}: {
  space: TrackSpace;
  radius: number;
  glow: boolean;
  mini: boolean;
}): ReactNode {
  return (
    <g>
      {glow ? (
        <circle
          r={radius + 5}
          fill="none"
          stroke="var(--gold-300)"
          strokeWidth={5}
          filter="url(#ill-glow)"
        />
      ) : null}
      <circle cy={1.5} r={radius} fill="#102a24" opacity={0.35} />
      <circle r={radius} fill="url(#ill-bubble)" stroke="var(--broth-900)" strokeWidth={1} />
      <ellipse
        cx={-radius * 0.35}
        cy={-radius * 0.45}
        rx={radius * 0.32}
        ry={radius * 0.2}
        fill="#fff"
        opacity={0.6}
        transform={`rotate(-30 ${-radius * 0.35} ${-radius * 0.45})`}
      />
      <path
        d={`M${-radius * 0.6} ${radius * 0.5} A${radius * 0.8} ${radius * 0.8} 0 0 0 ${radius * 0.6} ${radius * 0.5}`}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.3}
        strokeWidth={1.2}
      />
      {mini ? null : (
        <>
          <text
            y={space.vp ? -1 : 4}
            {...numeral}
            fontSize={space.index < 6 ? 13 : 11}
            fill="#fff"
            stroke="var(--broth-900)"
            strokeWidth={1}
            paintOrder="stroke"
          >
            {space.coins}
          </text>
          {space.vp ? (
            <g>
              <path
                d="M-6 2 H6 V10 L3 11.5 L0 10 L-3 11.5 L-6 10Z"
                fill="url(#ill-parch)"
                stroke="var(--ink-600)"
                strokeWidth={0.6}
              />
              <text y={9} {...numeral} fontStyle="normal" fontSize={7.5} fill="var(--ink-900)">
                {space.vp}
              </text>
            </g>
          ) : null}
        </>
      )}
      {space.ruby ? (
        <g transform={`translate(${radius - 3},${-radius + 2})`}>
          <path
            d="M-4 -1 L-2 -4 L2 -4 L4 -1 L0 4Z"
            fill="url(#ill-ruby)"
            stroke="#5a0010"
            strokeWidth={0.6}
          />
          <path d="M-2 -4 L-1 -1 L1 -1 L2 -4" fill="none" stroke="#ffb3bc" strokeWidth={0.4} />
        </g>
      ) : null}
    </g>
  );
}

export function illustratedLadle({
  coins,
  vp,
  glow,
  mini,
}: {
  coins: number;
  vp: number;
  glow: boolean;
  mini: boolean;
}): ReactNode {
  return (
    <g>
      {glow ? (
        <ellipse
          rx={24}
          ry={19}
          fill="none"
          stroke="var(--gold-300)"
          strokeWidth={5}
          filter="url(#ill-glow)"
        />
      ) : null}
      <ellipse cy={2} rx={19} ry={15} fill="#1a1008" opacity={0.4} />
      <ellipse rx={19} ry={15} fill="url(#ill-wood)" stroke="#3b2516" strokeWidth={1.4} />
      <ellipse
        cy={-1}
        rx={14.5}
        ry={10.5}
        fill="url(#ill-broth)"
        stroke="#3b2516"
        strokeWidth={1}
      />
      <path
        d="M-11 -5 Q-6 -10 2 -10"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.5}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      {mini ? null : (
        <>
          <text
            y={1}
            {...numeral}
            fontSize={11}
            fill="#fff"
            stroke="var(--broth-900)"
            strokeWidth={1}
            paintOrder="stroke"
          >
            {coins}
          </text>
          <text y={11.5} {...numeral} fontStyle="normal" fontSize={7.5} fill="var(--parch-100)">
            {vp} VP
          </text>
        </>
      )}
    </g>
  );
}
