/** The test-tube rack (variant side, R-VAR-TUBE): 13 tubes with their rewards and the droplet. */
import { TUBES } from "@brew/content";
import type { PlayerColor } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { useT } from "../i18n";

export function TubeRack({
  position,
  player,
}: {
  position: number;
  player: PlayerColor;
}): ReactNode {
  const art = useArt();
  const { t } = useT();
  const w = 44;
  return (
    <svg
      role="img"
      aria-label={t("tubes.label", { index: position })}
      viewBox={`${-w / 2} -76 ${w * TUBES.length} 132`}
      width="100%"
      className="block"
    >
      <rect
        x={-w / 2}
        y={30}
        width={w * TUBES.length}
        height={14}
        rx={4}
        fill="var(--wood-500)"
        stroke="var(--wood-900)"
      />
      {TUBES.map((reward, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tubes are a fixed row
        <g key={i} transform={`translate(${i * w},0)`}>
          {art.tube({ reward, reached: i <= position })}
        </g>
      ))}
      <g transform={`translate(${position * w},-62) scale(.6)`}>
        {art.icon("droplet", { player })}
      </g>
    </svg>
  );
}
