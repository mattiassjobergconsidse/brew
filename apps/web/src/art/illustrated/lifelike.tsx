/**
 * Proposal C (Phase 19): a more lifelike look. Same slots and shapes, but no
 * ink outlines; SVG lighting filters give the chips a printed-card grain and a
 * bevel highlight, the rim hammered metal and the broth a liquid sheen.
 * Filters cost more to draw than gradients, so this look needs a performance
 * check on a mid-range phone before it could ship.
 */
import type { TrackSpace } from "@brew/content";
import type { ChipColor, ChipValue, PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";
import { numeralColors } from "../basic/chips";
import type { ArtPack, FortuneCardArt, IconName, IconProps, RecipeBookArt } from "../types";
import { ILLUSTRATED_PICTOGRAMS } from "./chips";
import { illustratedIcon } from "./icons";
import { illustratedPack } from "./index";
import {
  illustratedDieFace,
  illustratedFortuneCard,
  illustratedRat,
  illustratedRecipeBook,
  illustratedScoreTile,
  illustratedTube,
} from "./pieces";
import { CHIP_HEX, darken } from "./shade";

const numeral = {
  fontFamily: "Alegreya Sans, sans-serif",
  fontWeight: 800,
  fontStyle: "italic",
  textAnchor: "middle",
} as const;

function lifelikeChip({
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
      <use
        href={blob}
        transform="translate(1.5,4.5)"
        fill="#000"
        opacity={shadow ? 0.5 : 0.3}
        filter="url(#ll-blur)"
      />
      <use href={blob} transform="translate(0,2.6)" fill={darken(base, 0.6)} />
      <g filter="url(#ll-card)">
        <use href={blob} fill={`url(#ill-rim-${color})`} />
        <use href={blob} transform="scale(.875)" fill={`url(#ill-face-${color})`} />
      </g>
      <g className="ll-pic" transform="translate(-6,0) scale(.82)">
        {ILLUSTRATED_PICTOGRAMS[color]}
      </g>
      <use href={blob} fill="#000" filter="url(#ll-bevel)" />
      <text
        x={15}
        y={12}
        {...numeral}
        fontSize={22}
        fill={num.fill}
        stroke={num.stroke}
        strokeOpacity={0.7}
        strokeWidth={1.2}
        paintOrder="stroke"
      >
        {value}
      </text>
    </g>
  );
}

const RIVETS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  return { x: Math.cos(a) * 222, y: Math.sin(a) * 222 };
});

function lifelikeCauldronBody({ rim, mini }: { rim: PlayerColor; mini: boolean }): ReactNode {
  return (
    <g>
      <circle
        r={229}
        fill={`url(#ill-metal-${rim})`}
        filter={mini ? undefined : "url(#ll-hammered)"}
      />
      {mini ? null : (
        <>
          <circle r={229} fill="#000" filter="url(#ll-bevel-big)" />
          {RIVETS.map((p) => (
            <g key={`${p.x},${p.y}`} transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}>
              <circle r={3.4} cy={1.2} fill="#000" opacity={0.4} filter="url(#ll-blur)" />
              <circle r={2.8} fill="url(#ill-rivet)" />
            </g>
          ))}
        </>
      )}
      <circle r={216} fill="url(#ill-iron)" />
      <circle r={209} fill="url(#ill-broth)" />
      {mini ? null : <circle r={209} fill="#fff" filter="url(#ll-liquid)" />}
      <circle r={209} fill="url(#ill-lip-shade)" />
    </g>
  );
}

function lifelikeBubble({
  space,
  radius: r,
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
          r={r + 5}
          fill="none"
          stroke="var(--gold-300)"
          strokeWidth={5}
          filter="url(#ill-glow)"
        />
      ) : null}
      <ellipse
        cy={r * 0.75}
        rx={r * 0.85}
        ry={r * 0.3}
        fill="#0b221c"
        opacity={0.35}
        filter="url(#ll-blur)"
      />
      <circle r={r} fill="url(#ll-bubble)" />
      <path
        d={`M${-r * 0.8} ${-r * 0.2} A${r * 0.85} ${r * 0.85} 0 0 1 ${r * 0.3} ${-r * 0.8}`}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.75}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <circle cx={-r * 0.35} cy={-r * 0.45} r={r * 0.12} fill="#fff" />
      <path
        d={`M${-r * 0.5} ${r * 0.7} A${r * 0.8} ${r * 0.8} 0 0 0 ${r * 0.6} ${r * 0.55}`}
        fill="none"
        stroke="#e3f1ea"
        strokeOpacity={0.5}
        strokeWidth={1.2}
      />
      {mini ? null : (
        <>
          <text
            y={space.vp ? -1 : 4}
            {...numeral}
            fontSize={space.index < 6 ? 13 : 11}
            fill="#fff"
            stroke="#163a31"
            strokeOpacity={0.8}
            strokeWidth={1}
            paintOrder="stroke"
          >
            {space.coins}
          </text>
          {space.vp ? (
            <g>
              <path d="M-6 2 H6 V10 L3 11.5 L0 10 L-3 11.5 L-6 10Z" fill="url(#ill-parch)" />
              <text y={9} {...numeral} fontStyle="normal" fontSize={7.5} fill="var(--ink-900)">
                {space.vp}
              </text>
            </g>
          ) : null}
        </>
      )}
      {space.ruby ? (
        <g transform={`translate(${r - 3},${-r + 2})`}>
          <path d="M-4 -1 L-2 -4 L2 -4 L4 -1 L0 4Z" fill="url(#ill-ruby)" />
          <path d="M-2 -4 L-1 -1 L1 -1 L2 -4Z" fill="#ffb3bc" opacity={0.7} />
        </g>
      ) : null}
    </g>
  );
}

/** Specular highlights on the round icons, from the icon's own shape. */
const SHAPES: Partial<Record<IconName, ReactNode>> = {
  coin: <circle r={15} />,
  droplet: <circle r={15} />,
  ruby: <path d="M-14 -4 L-6 -14 L6 -14 L14 -4 L0 15Z" />,
  ratStone: <circle r={15} />,
  seal0: <circle r={15.5} />,
  seal50: <circle r={15.5} />,
  die: <rect x={-17} y={-17} width={34} height={34} rx={7} />,
};

function lifelikeIcon(name: IconName, p: IconProps = {}): ReactNode {
  const shape = SHAPES[name];
  return (
    <g>
      <g className="ll-pic">{illustratedIcon(name, p)}</g>
      {shape ? (
        <g fill="#000" filter="url(#ll-bevel)">
          {shape}
        </g>
      ) : null}
    </g>
  );
}

/** Paper grain for HTML surfaces (cards, books): a tiny tiling noise image. */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .12 0 0 0 .3 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const LEATHER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.18' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .45 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

function lifelikeTube(p: { reward: Reward | null; reached: boolean }): ReactNode {
  return (
    <g>
      <g className="ll-pic">{illustratedTube(p)}</g>
      <path d="M-13 -42 H13 V30 A13 13 0 0 1 -13 30 Z" fill="#000" filter="url(#ll-bevel)" />
    </g>
  );
}

function lifelikeScoreTile(p: { n: number }): ReactNode {
  return <g filter="url(#ll-card)">{illustratedScoreTile(p)}</g>;
}

function lifelikeRat(): ReactNode {
  return <g className="ll-pic">{illustratedRat()}</g>;
}

function lifelikeDieFace(face: Reward): ReactNode {
  return (
    <g>
      <g className="ll-pic">{illustratedDieFace(face)}</g>
      <rect x={-17} y={-17} width={34} height={34} rx={7} fill="#000" filter="url(#ll-bevel)" />
    </g>
  );
}

function lifelikeFortuneCard(p: FortuneCardArt): ReactNode {
  return illustratedFortuneCard(p, { frame: LEATHER, paper: GRAIN });
}

function lifelikeRecipeBook(p: RecipeBookArt): ReactNode {
  return illustratedRecipeBook(p, { frame: LEATHER, paper: GRAIN });
}

/** This look's own definitions (on top of the illustrated look's). */
export function lifelikeOwnDefs(): ReactNode {
  return (
    <defs>
      {/* Soften the drawings' ink lines: painted, not outlined. */}
      <style>{".ll-pic *{stroke-opacity:.35}"}</style>
      <filter id="ll-blur" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation={2} />
      </filter>
      {/* Printed card: lit paper grain multiplied into the colours. */}
      <filter id="ll-card" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency={2.4} numOctaves={3} seed={4} result="n" />
        <feDiffuseLighting in="n" surfaceScale={0.6} lightingColor="#fff" result="l">
          <feDistantLight azimuth={225} elevation={58} />
        </feDiffuseLighting>
        <feComposite
          in="SourceGraphic"
          in2="l"
          operator="arithmetic"
          k1={0.45}
          k2={0.6}
          result="m"
        />
        <feComposite in="m" in2="SourceAlpha" operator="in" />
      </filter>
      {/* A bevel: light catching the upper-left edge. */}
      <filter id="ll-bevel" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceAlpha" stdDeviation={1.8} result="b" />
        <feSpecularLighting
          in="b"
          surfaceScale={3}
          specularConstant={0.75}
          specularExponent={16}
          lightingColor="#fff"
          result="s"
        >
          <feDistantLight azimuth={225} elevation={42} />
        </feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" />
      </filter>
      <filter id="ll-bevel-big" x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur in="SourceAlpha" stdDeviation={6} result="b" />
        <feSpecularLighting
          in="b"
          surfaceScale={6}
          specularConstant={0.6}
          specularExponent={20}
          lightingColor="#fff"
          result="s"
        >
          <feDistantLight azimuth={225} elevation={40} />
        </feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" />
      </filter>
      {/* Hammered metal: coarse dents, lit. */}
      <filter id="ll-hammered" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency={0.09} numOctaves={2} seed={9} result="n" />
        <feDiffuseLighting in="n" surfaceScale={2.2} lightingColor="#fff" result="l">
          <feDistantLight azimuth={225} elevation={50} />
        </feDiffuseLighting>
        <feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1={1.25} result="m" />
        <feComposite in="m" in2="SourceAlpha" operator="in" />
      </filter>
      {/* Broth: slow currents as soft light on the surface. */}
      <filter id="ll-liquid" x="0" y="0" width="100%" height="100%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency={0.012}
          numOctaves={3}
          seed={2}
          result="n"
        />
        <feSpecularLighting
          in="n"
          surfaceScale={9}
          specularConstant={0.9}
          specularExponent={22}
          lightingColor="#e3f1ea"
          result="s"
        >
          <feDistantLight azimuth={235} elevation={38} />
        </feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" result="c" />
        <feColorMatrix in="c" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .55 0" />
      </filter>
      <radialGradient id="ll-bubble" cx="0.45" cy="0.4" r="0.65">
        <stop offset="0" stopColor="#d7eee4" stopOpacity={0.55} />
        <stop offset="0.7" stopColor="var(--broth-300)" stopOpacity={0.75} />
        <stop offset="1" stopColor="var(--broth-700)" stopOpacity={0.95} />
      </radialGradient>
    </defs>
  );
}

function defs(): ReactNode {
  return (
    <>
      {illustratedPack.defs()}
      {lifelikeOwnDefs()}
    </>
  );
}

export const lifelikePack: ArtPack = {
  ...illustratedPack,
  id: "lifelike",
  defs,
  chip: lifelikeChip,
  icon: lifelikeIcon,
  cauldronBody: lifelikeCauldronBody,
  bubble: lifelikeBubble,
  tube: lifelikeTube,
  scoreTile: lifelikeScoreTile,
  rat: lifelikeRat,
  dieFace: lifelikeDieFace,
  fortuneCard: lifelikeFortuneCard,
  recipeBook: lifelikeRecipeBook,
};
