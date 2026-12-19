/**
 * Brewing controls (STYLE_GUIDE §9): big thumb targets, Stop kept apart from
 * Draw, the flask on the other side. Everything shown is driven by the legal
 * actions the host sent; nothing is enabled on the client's own guess.
 */
import type { ChipView } from "@brew/engine";
import { type ReactNode, useState } from "react";
import { useArt } from "../../art/context";
import { useT } from "../../i18n";
import { Chip, chipLabel } from "../Chip";
import type { BrewControls, Commit } from "./model";

function BagGlyph({ wobble }: { wobble: number }): ReactNode {
  const art = useArt();
  return (
    <svg
      key={wobble}
      aria-hidden
      viewBox="-20 -20 40 40"
      width={34}
      height={34}
      className={wobble ? "bag-wobble" : ""}
    >
      {art.icon("bag")}
    </svg>
  );
}

const BIG =
  "flex min-h-16 flex-col items-center justify-center rounded-2xl font-ui font-extrabold shadow-lg disabled:cursor-not-allowed disabled:opacity-45";

export function ControlBar({
  controls,
  busy,
  lockstep,
  chosen,
  bagSize,
  flaskFull,
  onDraw,
  onStop,
  onFlask,
  onSnapBack,
}: {
  controls: BrewControls;
  busy: boolean;
  lockstep: boolean;
  /** Lockstep: what this player committed this tick (kept on the device; the view hides it). */
  chosen: Commit | null;
  bagSize: number;
  flaskFull: boolean;
  onDraw: () => void;
  onStop: () => void;
  onFlask: () => void;
  onSnapBack: () => void;
}): ReactNode {
  const { t } = useT();
  const art = useArt();
  const [wobble, setWobble] = useState(0);
  const canDraw = lockstep ? controls.commit.includes("draw") : controls.draw;
  const canStop = lockstep ? controls.commit.includes("stop") : controls.stop;
  const lockedIn = lockstep && chosen !== null;
  return (
    <div className="flex flex-col gap-2">
      {controls.snapBack ? (
        <button
          type="button"
          disabled={busy}
          onClick={onSnapBack}
          className="min-h-12 rounded-xl bg-fort-during-bg px-4 font-ui text-base font-extrabold text-wood-900 shadow-md"
        >
          {t("game.snapBack")}{" "}
          <span className="font-body font-normal">({t("game.snapBackHint")})</span>
        </button>
      ) : null}
      <div className="grid grid-cols-[1fr_1.6fr_1fr] items-stretch gap-3">
        <button
          type="button"
          onClick={onFlask}
          disabled={busy || !controls.flask}
          aria-label={`${t("game.flask")}: ${t("game.flaskHint")}`}
          className={`${BIG} bg-broth-700 text-parch-100`}
        >
          <svg aria-hidden viewBox="-20 -20 40 40" width={30} height={30}>
            {art.icon(flaskFull ? "flaskFull" : "flaskEmpty")}
          </svg>
          <span className="text-sm">{t("game.flask")}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setWobble((w) => w + 1);
            onDraw();
          }}
          disabled={busy || !canDraw || lockedIn}
          aria-pressed={lockstep ? chosen === "draw" : undefined}
          data-testid="draw"
          className={`${BIG} bg-gold-400 text-2xl text-wood-900 ${chosen === "draw" ? "ring-4 ring-parch-100" : ""}`}
        >
          <BagGlyph wobble={wobble} />
          <span>{t("game.draw")}</span>
          <span className="font-ui text-xs font-normal">
            {bagSize > 0 ? t("game.bagLeft", { count: bagSize }) : t("game.bagEmpty")}
          </span>
        </button>
        <button
          type="button"
          onClick={onStop}
          disabled={busy || !canStop || lockedIn}
          aria-pressed={lockstep ? chosen === "stop" : undefined}
          className={`${BIG} bg-wood-700 text-xl text-parch-100 ${chosen === "stop" ? "ring-4 ring-gold-300" : ""}`}
        >
          {t("game.stop")}
        </button>
      </div>
    </div>
  );
}

/** Chips set aside this round (red book set 2), each with a "back to the bag" button. */
export function SetAsideTray({
  chips,
  returnable,
  busy,
  onReturn,
  onPlace,
}: {
  chips: readonly ChipView[];
  returnable: readonly string[];
  busy: boolean;
  onReturn: (chip: string) => void;
  /** Only in the red-decisions step. */
  onPlace?: (chip: string) => void;
}): ReactNode {
  const { t } = useT();
  if (chips.length === 0) return null;
  return (
    <section
      aria-label={t("game.setAside")}
      className="flex flex-wrap items-center gap-2 rounded-xl bg-wood-900/70 p-2 text-parch-100"
    >
      <span className="font-ui text-sm font-extrabold">{t("game.setAside")}</span>
      {chips.map((c) => {
        const label = chipLabel(t, c.color, c.value);
        return (
          <span key={c.id} className="flex items-center gap-1 rounded-lg bg-wood-700 p-1">
            <Chip color={c.color} value={c.value} size={36} />
            {onPlace ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onPlace(c.id)}
                className="min-h-10 rounded-lg bg-gold-400 px-2 font-ui text-sm font-extrabold text-wood-900"
              >
                {t("game.place", { chip: label })}
              </button>
            ) : null}
            {returnable.includes(c.id) ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onReturn(c.id)}
                className="min-h-10 rounded-lg bg-parch-200 px-2 font-ui text-sm font-extrabold text-wood-900"
              >
                {t("game.toBag", { chip: label })}
              </button>
            ) : null}
          </span>
        );
      })}
    </section>
  );
}
