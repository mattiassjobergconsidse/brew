/** The default art pack: flat SVG in the approved style-board look (STYLE_GUIDE §2). */
import type { ArtPack } from "../types";
import {
  basicBubble,
  basicCauldronBody,
  basicFortuneCard,
  basicLadle,
  basicRat,
  basicRecipeBook,
  basicScoreTile,
  basicTube,
} from "./boards";
import { basicChip } from "./chips";
import { basicDieFace, basicIcon } from "./icons";

function defs() {
  return (
    <defs>
      {/* Paper/wood grain: noise at ≤ 0.35 opacity (STYLE_GUIDE §2). */}
      <filter id="basic-grain">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={3} />
        <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .18  0 0 0 .35 0" />
      </filter>
      <filter id="basic-soft" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx={0} dy={2} stdDeviation={1.6} floodColor="#000" floodOpacity={0.45} />
      </filter>
      <filter id="basic-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={2.5} />
      </filter>
      <radialGradient id="basic-broth">
        <stop offset="0" stopColor="var(--broth-300)" />
        <stop offset="1" stopColor="var(--broth-700)" />
      </radialGradient>
      {/* Faint bubbles in the broth. */}
      <pattern id="basic-bubbles" width={60} height={60} patternUnits="userSpaceOnUse">
        <circle cx={12} cy={14} r={3} fill="none" stroke="#fff" strokeOpacity={0.35} />
        <circle cx={44} cy={38} r={2} fill="none" stroke="#fff" strokeOpacity={0.3} />
        <circle cx={30} cy={52} r={1.5} fill="none" stroke="#fff" strokeOpacity={0.3} />
      </pattern>
    </defs>
  );
}

export const basicPack: ArtPack = {
  id: "basic",
  defs,
  surfaces: { wood: "wood-surface", parchment: "parchment" },
  chip: basicChip,
  icon: basicIcon,
  dieFace: basicDieFace,
  cauldronBody: basicCauldronBody,
  bubble: basicBubble,
  ladle: basicLadle,
  tube: basicTube,
  scoreTile: basicScoreTile,
  rat: basicRat,
  fortuneCard: basicFortuneCard,
  recipeBook: basicRecipeBook,
};
