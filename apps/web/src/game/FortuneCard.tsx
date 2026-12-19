/** A fortune-teller card (STYLE_GUIDE §6): violet = before the round, sky blue = this round. */
import { FORTUNES, type FortuneId } from "@brew/content";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { type StringKey, useT } from "../i18n";

export function FortuneCard({ id }: { id: FortuneId }): ReactNode {
  const art = useArt();
  const { t } = useT();
  const card = FORTUNES.find((f) => f.id === id);
  if (!card) return null;
  const title = t(`fortune.${id}.name` as StringKey);
  const text = t(`fortune.${id}.text` as StringKey);
  return (
    <article aria-label={title} data-timing={card.timing}>
      {art.fortuneCard({
        timing: card.timing,
        title,
        text,
        timingLabel: t(
          card.timing === "beforeRound" ? "fortune.beforeRound" : "fortune.duringRound",
        ),
      })}
    </article>
  );
}
