/**
 * The active art pack. Components call `useArt()` and draw through it; game
 * code never imports SVG paths or images directly (STYLE_GUIDE §2). The app
 * draws with the look chosen in the settings (Phase 19, default "detailed").
 */
import { createContext, type ReactNode, useContext } from "react";
import { type Look, useLook } from "../settings/settings";
import { basicPack } from "./basic";
import { illustratedOwnDefs, illustratedPack } from "./illustrated";
import { detailedOwnDefs, detailedPack } from "./illustrated/detailed";
import { lifelikeOwnDefs, lifelikePack } from "./illustrated/lifelike";
import type { ArtPack } from "./types";

const ArtContext = createContext<ArtPack>(basicPack);

export const ART_PACKS: Readonly<Record<Look, ArtPack>> = {
  basic: basicPack,
  illustrated: illustratedPack,
  detailed: detailedPack,
  lifelike: lifelikePack,
};

export function ArtProvider({ pack, children }: { pack: ArtPack; children: ReactNode }): ReactNode {
  return <ArtContext.Provider value={pack}>{children}</ArtContext.Provider>;
}

/** Draws everything inside with the look chosen in the settings. */
export function ChosenArt({ children }: { children: ReactNode }): ReactNode {
  return <ArtProvider pack={ART_PACKS[useLook()]}>{children}</ArtProvider>;
}

export function useArt(): ArtPack {
  return useContext(ArtContext);
}

/** The pack's shared SVG definitions; mount once near the root. */
export function ArtDefs(): ReactNode {
  const art = useArt();
  return (
    <svg width={0} height={0} aria-hidden className="absolute">
      {art.defs()}
    </svg>
  );
}

/**
 * Every look's definitions, each once (ids are prefixed per look), so a
 * preview of another look (the settings, the gallery) draws correctly.
 */
export function AllArtDefs(): ReactNode {
  return (
    <svg width={0} height={0} aria-hidden className="absolute">
      {basicPack.defs()}
      {illustratedOwnDefs()}
      {detailedOwnDefs()}
      {lifelikeOwnDefs()}
    </svg>
  );
}
