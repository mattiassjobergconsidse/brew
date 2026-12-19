/**
 * The active art pack. Components call `useArt()` and draw through it; game
 * code never imports SVG paths or images directly (STYLE_GUIDE §2).
 */
import { createContext, type ReactNode, useContext } from "react";
import { basicPack } from "./basic";
import type { ArtPack } from "./types";

const ArtContext = createContext<ArtPack>(basicPack);

export const ART_PACKS: Readonly<Record<string, ArtPack>> = { basic: basicPack };

export function ArtProvider({ pack, children }: { pack: ArtPack; children: ReactNode }): ReactNode {
  return <ArtContext.Provider value={pack}>{children}</ArtContext.Provider>;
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
