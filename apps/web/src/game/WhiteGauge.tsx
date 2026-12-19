/**
 * The snapberry (white chip) gauge under the cauldron (STYLE_GUIDE §6–7): one
 * cell per point up to the limit. One below the limit it pulses amber, at the
 * limit red; over it, the pot has exploded.
 */
import type { ReactNode } from "react";
import { useT } from "../i18n";

export type GaugeState = "calm" | "warning" | "danger" | "exploded";

export function gaugeState(total: number, limit: number): GaugeState {
  if (total > limit) return "exploded";
  if (total === limit) return "danger";
  if (total === limit - 1) return "warning";
  return "calm";
}

const FILL: Record<GaugeState, string> = {
  calm: "bg-broth-500",
  warning: "bg-gold-400 motion-safe:animate-pulse",
  danger: "bg-chip-red motion-safe:animate-pulse",
  exploded: "bg-ruby",
};

/** Above this the limit is a "can't explode" marker (F08's first five chips), not a real gauge. */
export const SAFE_LIMIT = 30;

export function WhiteGauge({ total, limit }: { total: number; limit: number }): ReactNode {
  const { t } = useT();
  if (limit > SAFE_LIMIT)
    return (
      <div data-state="safe" className="flex items-center gap-2">
        <p className="m-0 flex-1 rounded-lg bg-wood-900/80 px-3 py-1 font-ui text-base text-parch-100">
          {t("gauge.safe", { total })}
        </p>
      </div>
    );
  const state = gaugeState(total, limit);
  const cells = Math.max(limit, total);
  return (
    <div data-state={state} className="flex items-center gap-2">
      <meter
        className="sr-only"
        min={0}
        max={limit}
        value={Math.min(total, limit)}
        aria-label={t("gauge.label", { total, limit })}
      />
      <div aria-hidden className="flex flex-1 gap-0.5 rounded-lg bg-wood-900/80 p-1">
        {Array.from({ length: cells }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed cells
            key={i}
            className={`h-4 flex-1 rounded-sm ${i < total ? FILL[state] : "bg-parch-100/25"} ${i >= limit ? "outline-2 outline-ruby" : ""}`}
          />
        ))}
      </div>
      <span
        aria-hidden
        className="min-w-12 text-right font-ui text-lg font-extrabold text-parch-100 italic"
      >
        {total}/{limit}
      </span>
    </div>
  );
}
