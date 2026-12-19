/** A recipe-book panel (STYLE_GUIDE §6): prices per value, the effect in our own words, set bookmarks. */
import { type BookId, bookById } from "@brew/content";
import type { ChipValue } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { type StringKey, useT } from "../i18n";

export function RecipeBook({ book }: { book: BookId }): ReactNode {
  const art = useArt();
  const { t } = useT();
  const b = bookById(book);
  const name = t(`ingredient.${b.color}` as StringKey);
  const title = b.set
    ? t("book.title", { name, set: b.set })
    : book === "black-2p"
      ? t("book.titleBlack2p", { name })
      : book === "black-34p"
        ? t("book.titleBlack34p", { name })
        : t("book.titleSingle", { name });
  const prices = (Object.entries(b.prices) as [string, number][])
    .map(([value, price]) => ({ value: Number(value) as ChipValue, price }))
    .sort((x, y) => x.value - y.value);
  return (
    <article aria-label={title} data-testid="recipe-book">
      {art.recipeBook({
        book,
        color: b.color,
        set: b.set,
        title,
        summary: t(`book.${book}` as StringKey),
        pricesLabel: t("book.prices"),
        prices,
        chip: (value) => art.chip({ color: b.color, value }),
      })}
    </article>
  );
}
