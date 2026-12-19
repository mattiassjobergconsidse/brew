/** Icons and bonus-die faces (STYLE_GUIDE §6), drawn by the active art pack. */
import type { PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import type { IconName } from "../art/types";
import { type StringKey, type Translate, useT } from "../i18n";

export function iconLabel(t: Translate, name: IconName, count?: number): string {
  return name === "vp" ? t("icon.vp", { count: count ?? 0 }) : t(`icon.${name}` as StringKey);
}

export function Icon({
  name,
  size = 32,
  player,
  count,
  label,
}: {
  name: IconName;
  size?: number;
  player?: PlayerColor;
  count?: number;
  /** Override the spoken label (or "" to hide a decorative icon). */
  label?: string;
}): ReactNode {
  const art = useArt();
  const { t } = useT();
  const text = label ?? iconLabel(t, name, count);
  const drawing = art.icon(name, {
    ...(player ? { player } : {}),
    ...(count !== undefined ? { count } : {}),
  });
  return text ? (
    <svg role="img" aria-label={text} viewBox="-20 -20 40 40" width={size} height={size}>
      {drawing}
    </svg>
  ) : (
    <svg aria-hidden viewBox="-20 -20 40 40" width={size} height={size}>
      {drawing}
    </svg>
  );
}

export function rewardLabel(t: Translate, face: Reward): string {
  switch (face.kind) {
    case "vp":
      return t("die.vp", { count: face.amount });
    case "ruby":
      return t("die.ruby");
    case "droplet":
      return t("die.droplet");
    case "chip":
      return t("die.chip", {
        name: t(`ingredient.${face.color}` as StringKey).toLowerCase(),
        value: face.value,
      });
  }
}

export function DieFace({ face, size = 40 }: { face: Reward; size?: number }): ReactNode {
  const art = useArt();
  const { t } = useT();
  return (
    <svg
      role="img"
      aria-label={rewardLabel(t, face)}
      viewBox="-20 -20 40 40"
      width={size}
      height={size}
    >
      {art.dieFace(face)}
    </svg>
  );
}
