/**
 * The illustrated art pack (Phase 19): the same pieces and slots as `basic`,
 * drawn richer (shaded tokens, a riveted metal cauldron, glossy bubbles). Pure
 * SVG: shared gradients in `defs()`, one blur filter for glows, no images.
 */
import type { ReactNode } from "react";
import { basicPack } from "../basic";
import type { ArtPack } from "../types";
import { illustratedBubble, illustratedCauldronBody, illustratedLadle } from "./boards";
import { chipDefs, illustratedChip } from "./chips";
import { illustratedIcon } from "./icons";
import {
  illustratedDieFace,
  illustratedFortuneCard,
  illustratedRat,
  illustratedRecipeBook,
  illustratedScoreTile,
  illustratedTube,
} from "./pieces";
import { darken, lighten, PLAYER_HEX } from "./shade";

const PLAYERS = Object.keys(PLAYER_HEX) as (keyof typeof PLAYER_HEX)[];

/** This look's own gradients and filters (without the basic pack's). */
export function illustratedOwnDefs(): ReactNode {
  return (
    <defs>
      {chipDefs()}
      <filter id="ill-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={2.5} />
      </filter>
      {PLAYERS.map((p) => (
        <g key={p}>
          <linearGradient id={`ill-metal-${p}`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={lighten(PLAYER_HEX[p], 0.35)} />
            <stop offset="0.45" stopColor={PLAYER_HEX[p]} />
            <stop offset="1" stopColor={darken(PLAYER_HEX[p], 0.5)} />
          </linearGradient>
          <radialGradient id={`ill-disc-${p}`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={lighten(PLAYER_HEX[p], 0.3)} />
            <stop offset="0.6" stopColor={PLAYER_HEX[p]} />
            <stop offset="1" stopColor={darken(PLAYER_HEX[p], 0.35)} />
          </radialGradient>
        </g>
      ))}
      <radialGradient id="ill-rivet" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff4d6" />
        <stop offset="0.5" stopColor="#b8862b" />
        <stop offset="1" stopColor="#5a3d10" />
      </radialGradient>
      <radialGradient id="ill-iron" r="0.5">
        <stop offset="0.9" stopColor="#141820" />
        <stop offset="1" stopColor="#3a4152" />
      </radialGradient>
      <radialGradient id="ill-broth" cx="0.45" cy="0.42" r="0.6">
        <stop offset="0" stopColor="#bfe3d3" />
        <stop offset="0.45" stopColor="var(--broth-500)" />
        <stop offset="1" stopColor="var(--broth-700)" />
      </radialGradient>
      <radialGradient id="ill-lip-shade" r="0.5">
        <stop offset="0.86" stopColor="#000" stopOpacity={0} />
        <stop offset="1" stopColor="#000" stopOpacity={0.45} />
      </radialGradient>
      <radialGradient id="ill-bubble" cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="var(--broth-100)" />
        <stop offset="0.55" stopColor="var(--broth-300)" />
        <stop offset="1" stopColor="var(--broth-500)" />
      </radialGradient>
      <linearGradient id="ill-parch" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--parch-100)" />
        <stop offset="1" stopColor="var(--parch-300)" />
      </linearGradient>
      <linearGradient id="ill-ruby" x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stopColor="#ff6b7d" />
        <stop offset="0.5" stopColor="#c8102e" />
        <stop offset="1" stopColor="#6e0616" />
      </linearGradient>
      <radialGradient id="ill-gold" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff0b8" />
        <stop offset="0.5" stopColor="var(--gold-400)" />
        <stop offset="1" stopColor="var(--gold-600)" />
      </radialGradient>
      <linearGradient id="ill-wood" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#c99a68" />
        <stop offset="0.5" stopColor="var(--wood-500)" />
        <stop offset="1" stopColor="var(--wood-700)" />
      </linearGradient>
      <linearGradient id="ill-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#f4fafb" stopOpacity={0.9} />
        <stop offset="0.5" stopColor="#dcecf0" stopOpacity={0.7} />
        <stop offset="1" stopColor="#a9c4cc" stopOpacity={0.9} />
      </linearGradient>
      <linearGradient id="ill-tube-full" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dcecf0" stopOpacity={0.8} />
        <stop offset="0.4" stopColor="#dcecf0" stopOpacity={0.8} />
        <stop offset="0.41" stopColor="var(--broth-300)" />
        <stop offset="1" stopColor="var(--broth-700)" />
      </linearGradient>
      <linearGradient id="ill-cork" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9b07a" />
        <stop offset="1" stopColor="#8a5a34" />
      </linearGradient>
      <radialGradient id="ill-fur" cx="0.45" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#b9a998" />
        <stop offset="0.6" stopColor="#8b7b6b" />
        <stop offset="1" stopColor="#5a4c40" />
      </radialGradient>
      <linearGradient id="ill-ivory" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#f2eee4" />
        <stop offset="1" stopColor="#cfc7b6" />
      </linearGradient>
      <radialGradient id="ill-wax" cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#d8505a" />
        <stop offset="0.6" stopColor="#9c1b22" />
        <stop offset="1" stopColor="#5f0d12" />
      </radialGradient>
      <radialGradient id="ill-cloth" cx="0.35" cy="0.3" r="0.85">
        <stop offset="0" stopColor="#5a4b40" />
        <stop offset="0.6" stopColor="#2b2420" />
        <stop offset="1" stopColor="#100c0a" />
      </radialGradient>
    </defs>
  );
}

function defs(): ReactNode {
  // Some pieces still draw basic glyphs (die faces), which use its filters.
  return (
    <>
      {basicPack.defs()}
      {illustratedOwnDefs()}
    </>
  );
}

export const illustratedPack: ArtPack = {
  ...basicPack,
  id: "illustrated",
  defs,
  chip: illustratedChip,
  icon: illustratedIcon,
  cauldronBody: illustratedCauldronBody,
  bubble: illustratedBubble,
  ladle: illustratedLadle,
  dieFace: illustratedDieFace,
  tube: illustratedTube,
  scoreTile: illustratedScoreTile,
  rat: illustratedRat,
  fortuneCard: (p) => illustratedFortuneCard(p),
  recipeBook: (p) => illustratedRecipeBook(p),
};
