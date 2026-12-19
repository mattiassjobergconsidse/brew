/**
 * Help (PLAN.md Phase 12): the rules in brief (our own words, `quickRef.ts`)
 * and the ingredients of the current game — tap one to see its recipe book.
 * Also every recipe book for the rules page outside a game.
 */
import { BOOKS, type BookId, COLOR_AVAILABLE_FROM } from "@brew/content";
import { CHIP_COLORS, type ChipColor, type HouseRules, type PlayerView } from "@brew/engine";
import { type ReactNode, useState } from "react";
import { Chip } from "../game/Chip";
import { RecipeBook } from "../game/RecipeBook";
import { bookIdFor } from "../game/screen/table";
import { type StringKey, useT } from "../i18n";
import { changedRules, ruleTitle, ruleValue, valueLabel } from "../lobby/model";
import { QUICK_REFERENCE } from "../rules/quickRef";

export function QuickReference({ headingLevel = 2 }: { headingLevel?: 2 | 3 }): ReactNode {
  const { t, lang } = useT();
  const H = headingLevel === 2 ? "h2" : "h3";
  const Sub = headingLevel === 2 ? "h3" : "h4";
  return (
    <section
      aria-labelledby="quickref-title"
      className="flex flex-col gap-3"
      data-testid="quickref"
    >
      <H id="quickref-title" className="m-0 font-display text-2xl font-normal text-wood-900">
        {t("quickref.title")}
      </H>
      {QUICK_REFERENCE[lang].map((section) => (
        <section key={section.id} aria-labelledby={`qr-${section.id}`}>
          <Sub
            id={`qr-${section.id}`}
            className="m-0 mb-1 font-ui text-lg font-extrabold text-gold-800"
          >
            {section.title}
          </Sub>
          <ul className="m-0 flex flex-col gap-1 pl-5 font-body text-base">
            {section.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

/** One ingredient row: tap to open its recipe book. */
function IngredientRow({
  color,
  book,
  note,
  children,
}: {
  color: ChipColor;
  book: BookId | null;
  note?: string;
  children?: ReactNode;
}): ReactNode {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const name = t(`ingredient.${color}` as StringKey);
  return (
    <li className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={book ? open : undefined}
        disabled={!book}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 items-center gap-2 rounded-xl bg-parch-200 px-2 text-left font-ui text-base font-extrabold text-wood-900 disabled:cursor-default"
      >
        <Chip color={color} value={1} size={36} shadow={false} />
        <span className="flex-1">
          {name}
          {note ? <span className="ml-2 font-normal text-ink-600">({note})</span> : null}
        </span>
        {book ? (
          <span aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`}>
            ▾
          </span>
        ) : null}
      </button>
      {children}
      {book && open ? (
        <div className="flex justify-center">
          <RecipeBook book={book} />
        </div>
      ) : null}
    </li>
  );
}

/** The ingredients of this game, with the books chosen in the lobby. */
export function GameIngredients({ view, limit }: { view: PlayerView; limit: number }): ReactNode {
  const { t } = useT();
  return (
    <section aria-labelledby="ingredients-title" className="flex flex-col gap-2">
      <h2 id="ingredients-title" className="m-0 font-display text-2xl font-normal text-wood-900">
        {t("help.ingredients")}
      </h2>
      <p className="m-0 font-body text-sm text-ink-600">{t("help.tapHint")}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        <IngredientRow color="white" book={null}>
          <p className="m-0 px-1 font-body text-sm">{t("help.white", { limit })}</p>
        </IngredientRow>
        {CHIP_COLORS.filter((c) => c !== "white").map((c) => {
          const from = COLOR_AVAILABLE_FROM[c as keyof typeof COLOR_AVAILABLE_FROM] ?? 1;
          return (
            <IngredientRow
              key={c}
              color={c}
              book={bookIdFor(view, c)}
              {...(from > view.round ? { note: t("help.fromRound", { round: from }) } : {})}
            />
          );
        })}
      </ul>
    </section>
  );
}

/** The house rules this game changed from the standard ones. */
export function GameHouseRules({ rules }: { rules: Partial<HouseRules> }): ReactNode {
  const { t } = useT();
  const changed = changedRules(rules);
  return (
    <section aria-labelledby="hr-title" className="flex flex-col gap-1">
      <h2 id="hr-title" className="m-0 font-display text-2xl font-normal text-wood-900">
        {t("help.houseRules")}
      </h2>
      {changed.length === 0 ? (
        <p className="m-0 font-body text-base">{t("help.noHouseRules")}</p>
      ) : (
        <ul className="m-0 flex flex-col gap-1 pl-5 font-body text-base">
          {changed.map((k) => (
            <li key={k}>
              {ruleTitle(t, k)}: <strong>{valueLabel(t, k, ruleValue(rules, k))}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Every recipe book, by ingredient (the rules page, outside a game). */
export function AllBooks(): ReactNode {
  const { t } = useT();
  const colors = CHIP_COLORS.filter((c) => c !== "white");
  return (
    <section aria-labelledby="books-title" className="flex flex-col gap-2">
      <h2 id="books-title" className="m-0 font-display text-2xl font-normal text-wood-900">
        {t("help.allBooks")}
      </h2>
      <p className="m-0 font-body text-sm text-ink-600">{t("help.tapHint")}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {colors.map((c) => (
          <BookGroup key={c} color={c} />
        ))}
      </ul>
    </section>
  );
}

function BookGroup({ color }: { color: ChipColor }): ReactNode {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const books = BOOKS.filter((b) => b.color === color);
  return (
    <li className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 items-center gap-2 rounded-xl bg-parch-200 px-2 text-left font-ui text-base font-extrabold text-wood-900"
      >
        <Chip color={color} value={1} size={36} shadow={false} />
        <span className="flex-1">{t(`ingredient.${color}` as StringKey)}</span>
        <span aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {open ? (
        <div className="flex flex-wrap justify-center gap-3">
          {books.map((b) => (
            <RecipeBook key={b.id} book={b.id} />
          ))}
        </div>
      ) : null}
    </li>
  );
}
