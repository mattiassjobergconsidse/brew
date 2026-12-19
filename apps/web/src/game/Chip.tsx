/** One ingredient chip (STYLE_GUIDE §5), drawn by the active art pack, labelled "{name} {value}". */
import type { ChipColor, ChipValue } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { type StringKey, useT } from "../i18n";

export function chipLabel(
  t: ReturnType<typeof useT>["t"],
  color: ChipColor,
  value: ChipValue,
): string {
  return t("chip.label", { name: t(`ingredient.${color}` as StringKey), value });
}

export function Chip({
  color,
  value,
  size = 56,
  shadow = true,
}: {
  color: ChipColor;
  value: ChipValue;
  size?: number;
  shadow?: boolean;
}): ReactNode {
  const art = useArt();
  const { t } = useT();
  return (
    <svg
      role="img"
      aria-label={chipLabel(t, color, value)}
      viewBox="-34 -34 68 68"
      width={size}
      height={size}
    >
      {art.chip({ color, value, shadow })}
    </svg>
  );
}
