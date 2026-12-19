/**
 * Panels for the steps around brewing: "stir the pot" banner, waiting,
 * red set-aside decisions, F22's extra ingredient, and a generic panel for
 * later steps (evaluation, shop, rubies) until Phase 11 brings their screens.
 */
import { ACTION, RUBIES_PER_USE } from "@brew/content";
import type { ActionDescriptor, ChipColor, ChipValue, ChipView, Json } from "@brew/engine";
import type { ReactNode } from "react";
import { hasKey, useT } from "../../i18n";
import { Chip, chipLabel } from "../Chip";
import { Icon } from "../Icon";
import type { Commit } from "./model";

type StepAction = Extract<ActionDescriptor, { type: "step" }>;

const BTN =
  "min-h-12 rounded-xl px-4 py-2 font-ui text-lg font-extrabold shadow-md disabled:opacity-50";

export function StirBanner({
  done,
  total,
  chosen,
}: {
  done: number;
  total: number;
  chosen: Commit | null;
}): ReactNode {
  const { t } = useT();
  return (
    <section
      aria-live="polite"
      className="flex items-center gap-3 rounded-2xl bg-fort-before px-3 py-2 text-parch-100 shadow-md"
    >
      <span className="stir-pulse inline-flex shrink-0">
        <Icon name="stir" size={40} label="" />
      </span>
      <div className="flex-1">
        <h2 className="m-0 font-display text-2xl font-normal">{t("game.stirTitle")}</h2>
        <p className="m-0 font-ui text-sm">
          {chosen ? `${t(`game.stirChose.${chosen}`)} ` : `${t("game.stirNote")} `}
          <strong>{t("game.stirCount", { done, total })}</strong>
        </p>
      </div>
    </section>
  );
}

export function WaitingBanner({ names }: { names: readonly string[] }): ReactNode {
  const { t } = useT();
  if (names.length === 0) return null;
  const text =
    names.length === 1
      ? t("game.waitingOne", { name: names[0] as string })
      : t("game.waiting", { count: names.length });
  return (
    <p
      role="status"
      className="m-0 rounded-xl bg-wood-900/80 px-3 py-2 text-center font-ui text-base font-extrabold text-parch-100"
    >
      <span className="mr-1 inline-block motion-safe:animate-pulse" aria-hidden>
        ●
      </span>
      {text}
    </p>
  );
}

export function RedDecisionsPanel({
  done,
  busy,
  onKeep,
  children,
}: {
  done: boolean;
  busy: boolean;
  onKeep: () => void;
  /** The set-aside tray with place / return buttons. */
  children: ReactNode;
}): ReactNode {
  const { t } = useT();
  return (
    <section className="parchment sheet-in flex flex-col gap-3 p-4" data-testid="red-decisions">
      <h2 className="m-0 font-display text-2xl font-normal text-wood-900">{t("game.redTitle")}</h2>
      <p className="m-0 font-body text-base">{t("game.redNote")}</p>
      {children}
      {done ? null : (
        <button
          type="button"
          disabled={busy}
          onClick={onKeep}
          className={`${BTN} bg-gold-400 text-wood-900`}
        >
          {t("game.redKeep")}
        </button>
      )}
    </section>
  );
}

export function ExtraIngredientPanel({
  counts,
  busy,
  title,
  onDraw,
}: {
  counts: readonly number[];
  busy: boolean;
  title: string;
  onDraw: (n: number) => void;
}): ReactNode {
  const { t } = useT();
  const max = Math.max(0, ...counts);
  return (
    <section className="parchment sheet-in flex flex-col gap-3 p-4" data-testid="extra-ingredient">
      <h2 className="m-0 font-display text-2xl font-normal text-wood-900">{title}</h2>
      <p className="m-0 font-body text-base">{t("game.extraNote", { max })}</p>
      <div className="flex flex-wrap gap-2">
        {counts.map((n) => (
          <button
            key={n}
            type="button"
            disabled={busy}
            onClick={() => onDraw(n)}
            className={`${BTN} ${n === 0 ? "bg-wood-700 text-parch-100" : "bg-gold-400 text-wood-900"}`}
          >
            {n === 0 ? t("game.extraSkip") : t("game.extraDraw", { count: n })}
          </button>
        ))}
      </div>
    </section>
  );
}

function isChipKinds(p: Json): p is { color: ChipColor; value: ChipValue }[] {
  return (
    Array.isArray(p) &&
    p.every((x) => typeof x === "object" && x !== null && !Array.isArray(x) && "color" in x)
  );
}

/** Generic buttons for any other step's actions (Phase 11 replaces these with real screens). */
export function OtherStepPanel({
  actions,
  chips,
  busy,
  onAct,
}: {
  actions: readonly StepAction[];
  chips: ReadonlyMap<string, ChipView>;
  busy: boolean;
  onAct: (name: string, payload?: Json) => void;
}): ReactNode {
  const { t } = useT();
  const name = (a: string) => {
    const key = `action.${a}`;
    return hasKey(key) ? t(key, { cost: RUBIES_PER_USE }) : a;
  };
  const payloadLabel = (p: Json): ReactNode => {
    if (isChipKinds(p)) {
      if (p.length === 0) return t("action.buyNothing");
      return (
        <span className="flex items-center gap-1">
          {p.map((k, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pair of chips
            <Chip key={i} color={k.color} value={k.value} size={30} shadow={false} />
          ))}
        </span>
      );
    }
    if (typeof p === "string") {
      const c = chips.get(p);
      return c ? chipLabel(t, c.color, c.value) : p;
    }
    return typeof p === "number" ? String(p) : JSON.stringify(p);
  };
  const ariaFor = (p: Json): string | undefined =>
    isChipKinds(p) && p.length > 0
      ? p.map((k) => chipLabel(t, k.color, k.value)).join(", ")
      : undefined;
  return (
    <section className="parchment sheet-in flex flex-col gap-3 p-4" data-testid="other-step">
      <h2 className="m-0 font-display text-2xl font-normal text-wood-900">
        {t("game.otherTitle")}
      </h2>
      <p className="m-0 font-body text-sm text-ink-600">{t("game.otherNote")}</p>
      {actions.map((a) =>
        a.payloads ? (
          <div key={a.name} className="flex flex-col gap-1">
            <h3 className="m-0 font-ui text-base font-extrabold">{name(a.name)}</h3>
            <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
              {a.payloads.map((p, i) => (
                <button
                  // biome-ignore lint/suspicious/noArrayIndexKey: payload order is fixed per update
                  key={i}
                  type="button"
                  disabled={busy}
                  aria-label={ariaFor(p) ? `${name(a.name)}: ${ariaFor(p)}` : undefined}
                  onClick={() => onAct(a.name, p)}
                  className="min-h-11 rounded-lg bg-parch-200 px-3 font-ui text-base font-extrabold text-wood-900 shadow"
                >
                  {payloadLabel(p)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            key={a.name}
            type="button"
            disabled={busy}
            onClick={() => onAct(a.name)}
            className={`${BTN} ${a.name === ACTION.doneRubies ? "bg-wood-700 text-parch-100" : "bg-gold-400 text-wood-900"}`}
          >
            {name(a.name)}
          </button>
        ),
      )}
    </section>
  );
}
