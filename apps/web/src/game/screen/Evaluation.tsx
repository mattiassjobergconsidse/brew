/**
 * Evaluation A–F (RULES_SPEC R-EVAL) told as a story from the events this
 * device saw, line by line, with a "skip animations" switch. Above the story:
 * where each pot scores, with exploded / protected marks.
 */
import { type BaseTableView, BONUS_DIE_FACES } from "@brew/content";
import type { PlayerView } from "@brew/engine";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Translate, useT } from "../../i18n";
import { chipLabel } from "../Chip";
import { DieFace, rewardLabel } from "../Icon";
import { EVAL_SECTIONS, evaluationStory, type LogEntry, type RoundLog } from "./table";

// ── "Skip animations", remembered on the device ──

const SKIP_KEY = "brygd.skipAnimations";
const listeners = new Set<() => void>();
let skip = (() => {
  try {
    return globalThis.localStorage?.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
})();

export function setSkipAnimations(on: boolean): void {
  skip = on;
  try {
    globalThis.localStorage?.setItem(SKIP_KEY, on ? "1" : "0");
  } catch {
    // Private mode: this visit only.
  }
  for (const l of listeners) l();
}

export function useSkipAnimations(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => skip,
    () => skip,
  );
}

/** One story line for a logged event, or null if it doesn't tell anything. */
export function storyLine(t: Translate, view: PlayerView, entry: LogEntry): string | null {
  const e = entry.event;
  const player = "player" in e ? e.player : undefined;
  const name = view.players.find((p) => p.id === player)?.name ?? "?";
  switch (e.type) {
    case "custom": {
      if (e.name !== "bonusDieRolled") return null;
      const face = BONUS_DIE_FACES[(e.data as { face?: number } | null)?.face ?? -1];
      return face ? t("story.die", { name, face: rewardLabel(t, face) }) : null;
    }
    case "vpGained":
      return t("story.vp", { name, count: e.amount });
    case "rubiesChanged":
      return e.delta >= 0
        ? t("story.rubyPlus", { name, count: e.delta })
        : t("story.rubyMinus", { name, count: -e.delta });
    case "chipGained":
      return t(entry.step === "scoreAndShop" ? "story.buy" : "story.chip", {
        name,
        chip: chipLabel(t, e.color, e.value),
      });
    case "chipReturnedToSupply":
      return t("story.returned", { name, chip: chipLabel(t, e.color, e.value) });
    case "dropletMoved":
      return t("story.droplet", { name, count: e.to - e.from });
    case "tubeAdvanced":
      return t("story.tube", { name });
    case "flaskChanged":
      return e.full ? t("story.flask", { name }) : null;
    default:
      return null;
  }
}

function ScoringSummary({ view, table }: { view: PlayerView; table: BaseTableView }): ReactNode {
  const { t } = useT();
  if (!table.scoring) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 font-ui text-sm">
      {view.players.map((p) => {
        const s = table.scoring?.[p.id];
        if (!s) return null;
        return (
          <li key={p.id} className="flex flex-wrap items-center gap-x-2">
            <span>
              {t("eval.scores", { name: p.name, coins: s.space.coins, vp: s.space.vp })}
              {s.space.kind === "bubble" && s.space.ruby ? ` + ${t("eval.ruby")}` : ""}
              {s.space.kind === "ladle" ? ` (${t("eval.ladle")})` : ""}
            </span>
            {s.mustChoose ? (
              <span className="rounded-full bg-ruby px-2 text-xs font-extrabold text-parch-100">
                {t("eval.mustChoose")}
              </span>
            ) : null}
            {s.protected ? (
              <span className="rounded-full bg-chip-blue px-2 text-xs font-extrabold text-parch-100">
                {t("eval.protected")}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Delay between lines that arrived in the same update. */
export const LINE_DELAY_MS = 450;

export function EvaluationPanel({
  view,
  table,
  log,
  version,
  compact = false,
}: {
  view: PlayerView;
  table: BaseTableView;
  log: RoundLog;
  /** The current snapshot version: lines from it are the new ones. */
  version: number;
  /** Start folded (this player has a panel to act on below): the story opens on a tap. */
  compact?: boolean;
}): ReactNode {
  const { t } = useT();
  const skipping = useSkipAnimations();
  const story = evaluationStory(log);
  const current = view.step?.id ?? "";
  const reached = EVAL_SECTIONS.findIndex((s) => (s.steps as readonly string[]).includes(current));
  let fresh = 0;
  const [open, setOpen] = useState(!compact);
  useEffect(() => setOpen(!compact), [compact]);
  const list = useRef<HTMLDivElement>(null);
  // Keep the newest line in sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll when new lines arrive
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [version, open]);
  return (
    <section
      aria-labelledby="eval-title"
      className="parchment flex shrink-0 flex-col gap-2 p-3"
      data-testid="evaluation"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="eval-title" className="m-0 font-display text-xl font-normal text-wood-900">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1 font-display text-xl text-wood-900"
          >
            <span
              aria-hidden
              className={`inline-block transition-transform ${open ? "rotate-90" : ""}`}
            >
              ▸
            </span>
            {t("eval.title")}
          </button>
        </h2>
        <button
          type="button"
          aria-pressed={skipping}
          onClick={() => setSkipAnimations(!skipping)}
          className="min-h-9 rounded-lg bg-parch-200 px-2 font-ui text-xs font-extrabold text-wood-900"
        >
          {t(skipping ? "eval.animate" : "eval.skip")}
        </button>
      </div>
      {open ? (
        <div ref={list} className="flex max-h-[32dvh] flex-col gap-2 overflow-y-auto md:max-h-none">
          <ScoringSummary view={view} table={table} />
          <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
            {EVAL_SECTIONS.map((section, i) => {
              const entries = story[section.key];
              const done = view.status === "finished" || (reached >= 0 && i < reached);
              const now = i === reached;
              if (section.key === "END" && entries.length === 0) return null;
              if (!done && !now && entries.length === 0) return null;
              const lines = entries.flatMap((entry) => {
                const text = storyLine(t, view, entry);
                return text ? [{ entry, text }] : [];
              });
              return (
                <li key={section.key} className="flex flex-col">
                  <h3 className="m-0 font-ui text-sm font-extrabold text-gold-800">
                    {t(`eval.${section.key}`)}
                  </h3>
                  {lines.length === 0 ? (
                    <p className="m-0 font-body text-sm text-ink-600">
                      {done ? t("eval.nothing") : t("eval.pending")}
                    </p>
                  ) : (
                    <ul className="m-0 flex list-none flex-col p-0 font-body text-sm">
                      {lines.map(({ entry, text }, j) => {
                        const isNew = entry.version === version && !skipping;
                        const delay = isNew ? fresh++ * LINE_DELAY_MS : 0;
                        const e = entry.event;
                        const face =
                          e.type === "custom"
                            ? BONUS_DIE_FACES[(e.data as { face?: number } | null)?.face ?? -1]
                            : undefined;
                        return (
                          <li
                            // biome-ignore lint/suspicious/noArrayIndexKey: log lines never reorder
                            key={j}
                            className={`flex items-center gap-1.5 ${isNew ? "log-line" : ""}`}
                            style={isNew ? { animationDelay: `${delay}ms` } : undefined}
                          >
                            {face ? <DieFace face={face} size={22} /> : null}
                            {text}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
