/**
 * Steps D–F for this player (RULES_SPEC R-EVAL-D/E/DE/F, R-EVAL-ROUND9):
 * the exploded pot's choice, the shop and spending rubies. What can be bought
 * is exactly the host's list of legal purchases; the panel only helps pick one.
 */
import { ACTION, type BaseTableView, COINS_PER_VP, RUBIES_PER_USE } from "@brew/content";
import {
  CHIP_COLORS,
  type ChipColor,
  type ChipValue,
  type Json,
  type PlayerView,
} from "@brew/engine";
import { type ReactNode, useState } from "react";
import { useT } from "../../i18n";
import { Chip, chipLabel } from "../Chip";
import { RecipeBook } from "../RecipeBook";
import { bookIdFor } from "./table";

const BTN =
  "min-h-12 rounded-xl px-4 py-2 font-ui text-lg font-extrabold shadow-md disabled:opacity-45";

export interface ShopKind {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

const keyOf = (k: ShopKind) => `${k.color}-${k.value}`;
const purchaseKey = (p: readonly ShopKind[]) => p.map(keyOf).sort().join("|");

/** The legal purchases from the `buy` action's payloads. */
export function purchasesFrom(payloads: readonly Json[] | undefined): ShopKind[][] {
  return (payloads ?? []).filter(Array.isArray) as unknown as ShopKind[][];
}

/**
 * Pick `kind`: it joins the selection (replacing a chip of the same colour)
 * if that's a legal purchase, else it starts a new selection on its own.
 * Picking a selected chip removes it.
 */
export function toggleKind(
  selection: readonly ShopKind[],
  kind: ShopKind,
  legal: ReadonlySet<string>,
): ShopKind[] {
  if (selection.some((k) => keyOf(k) === keyOf(kind)))
    return selection.filter((k) => keyOf(k) !== keyOf(kind));
  const joined = [...selection.filter((k) => k.color !== kind.color), kind].slice(-2);
  if (legal.has(purchaseKey(joined))) return joined;
  return legal.has(purchaseKey([kind])) ? [kind] : [...selection];
}

export function ChoicePanel({
  coins,
  vp,
  busy,
  onVP,
  onShop,
}: {
  coins: number;
  vp: number;
  busy: boolean;
  onVP: () => void;
  onShop: () => void;
}): ReactNode {
  const { t } = useT();
  return (
    <section className="parchment sheet-in flex flex-col gap-3 p-4" data-testid="explode-choice">
      <h2 className="m-0 font-display text-2xl font-normal text-ruby">{t("choice.title")}</h2>
      <p className="m-0 font-body text-base">{t("choice.note")}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={onVP}
          className={`${BTN} bg-gold-400 text-wood-900`}
        >
          {t("choice.vp", { vp })}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onShop}
          className={`${BTN} bg-wood-700 text-parch-100`}
        >
          {t("choice.shop", { coins })}
        </button>
      </div>
    </section>
  );
}

export function ShopPanel({
  view,
  table,
  coins,
  purchases,
  coinsToVP,
  busy,
  onBuy,
  onCoinsToVP,
}: {
  view: PlayerView;
  table: BaseTableView;
  coins: number;
  /** Legal purchases (the `buy` payloads). */
  purchases: readonly ShopKind[][];
  /** Final round: coins may become VP instead. */
  coinsToVP: boolean;
  busy: boolean;
  onBuy: (chips: ShopKind[]) => void;
  onCoinsToVP: () => void;
}): ReactNode {
  const { t } = useT();
  const [selection, setSelection] = useState<ShopKind[]>([]);
  const [books, setBooks] = useState(false);
  const legal = new Set(purchases.map(purchaseKey));
  const priceOf = (k: ShopKind) => table.prices[k.color]?.[k.value] ?? 0;
  const total = selection.reduce((n, k) => n + priceOf(k), 0);
  const ok = selection.length > 0 && legal.has(purchaseKey(selection));
  const colors = CHIP_COLORS.filter((c) => table.prices[c]);
  return (
    <section
      aria-labelledby="shop-title"
      className="parchment sheet-in flex flex-col gap-3 p-4"
      data-testid="shop"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="shop-title" className="m-0 font-display text-2xl font-normal text-wood-900">
          {t("shop.title")}
        </h2>
        <span className="font-ui text-lg font-extrabold text-gold-800">
          {t("shop.budget", { coins })}
        </span>
      </div>
      <p className="m-0 font-body text-sm text-ink-600">{t("shop.note")}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {colors.map((color) => (
          <li key={color} className="flex flex-wrap gap-2">
            {Object.entries(table.prices[color] ?? {}).map(([v, price]) => {
              const kind = { color, value: Number(v) as ChipValue };
              const left = view.supply[keyOf(kind)] ?? 0;
              const affordable = legal.has(purchaseKey([kind]));
              const picked = selection.some((k) => keyOf(k) === keyOf(kind));
              return (
                <button
                  key={v}
                  type="button"
                  disabled={busy || !affordable}
                  aria-pressed={picked}
                  aria-label={t("shop.item", {
                    chip: chipLabel(t, color, kind.value),
                    price: price as number,
                    count: left,
                  })}
                  onClick={() => setSelection((s) => toggleKind(s, kind, legal))}
                  className={`flex min-w-16 flex-col items-center rounded-xl p-1 shadow-md disabled:opacity-40 ${
                    picked ? "bg-gold-400 ring-4 ring-gold-600" : "bg-parch-200"
                  }`}
                >
                  <Chip color={color} value={kind.value} size={40} shadow={false} />
                  <span aria-hidden className="font-ui text-sm font-extrabold">
                    {t("shop.price", { price: price as number })}
                  </span>
                  <span aria-hidden className="font-ui text-xs text-ink-600">
                    {left > 0 ? t("shop.left", { count: left }) : t("shop.soldOut")}
                  </span>
                </button>
              );
            })}
          </li>
        ))}
      </ul>
      <p className="m-0 font-ui text-base font-extrabold" aria-live="polite">
        {t("shop.total", { total, coins })}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || !ok}
          onClick={() => onBuy(selection)}
          className={`${BTN} bg-gold-400 text-wood-900`}
        >
          {t("shop.buy")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onBuy([])}
          className={`${BTN} bg-wood-700 text-parch-100`}
        >
          {t("shop.nothing")}
        </button>
      </div>
      {coinsToVP ? (
        <div className="flex flex-col gap-2 rounded-xl bg-parch-200 p-3">
          <p className="m-0 font-body text-sm">{t("shop.finalNote")}</p>
          <button
            type="button"
            disabled={busy}
            onClick={onCoinsToVP}
            className={`${BTN} bg-gold-400 text-wood-900`}
          >
            {t("shop.coinsToVP", { vp: Math.floor(coins / COINS_PER_VP) })}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={books}
        onClick={() => setBooks((b) => !b)}
        className="self-start font-ui text-base font-extrabold text-gold-800 underline underline-offset-4"
      >
        {t("shop.books")}
      </button>
      {books ? (
        <div className="flex flex-wrap justify-center gap-3">
          {colors.map((c) => {
            const id = bookIdFor(view, c);
            return id ? <RecipeBook key={c} book={id} /> : null;
          })}
        </div>
      ) : null}
    </section>
  );
}

export function RubyPanel({
  rubies,
  actions,
  busy,
  onAct,
}: {
  rubies: number;
  /** The legal step action names now. */
  actions: readonly string[];
  busy: boolean;
  onAct: (name: string) => void;
}): ReactNode {
  const { t } = useT();
  return (
    <section className="parchment sheet-in flex flex-col gap-3 p-4" data-testid="rubies">
      <h2 className="m-0 font-display text-2xl font-normal text-wood-900">{t("rubies.title")}</h2>
      <p className="m-0 font-body text-base">{t("rubies.have", { count: rubies })}</p>
      <div className="flex flex-wrap gap-3">
        {actions.includes(ACTION.buyDroplet) ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(ACTION.buyDroplet)}
            className={`${BTN} bg-gold-400 text-wood-900`}
          >
            {t("rubies.droplet", { cost: RUBIES_PER_USE })}
          </button>
        ) : null}
        {actions.includes(ACTION.refillFlask) ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(ACTION.refillFlask)}
            className={`${BTN} bg-broth-700 text-parch-100`}
          >
            {t("rubies.flask", { cost: RUBIES_PER_USE })}
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => onAct(ACTION.doneRubies)}
          className={`${BTN} bg-wood-700 text-parch-100`}
        >
          {t("rubies.done")}
        </button>
      </div>
    </section>
  );
}
