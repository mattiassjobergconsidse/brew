/**
 * A bottom sheet for the open prompt: one UI per prompt kind (choose one,
 * pick a chip from a set, a number, a supply chip, a cauldron chip, yes/no).
 * The cauldron stays visible above it.
 */
import type { ChipView, Json, PlayerView, Prompt } from "@brew/engine";
import type { ReactNode } from "react";
import { useT } from "../../i18n";
import { Chip, chipLabel } from "../Chip";
import { cauldronChoices, supplyChoices } from "./model";
import { optionLabel, promptCopy } from "./prompts";

const CHOICE =
  "min-h-12 rounded-xl px-4 py-2 font-ui text-lg font-extrabold shadow-md disabled:opacity-50";
const PRIMARY = `${CHOICE} bg-gold-400 text-wood-900 hover:bg-gold-300`;
const SECONDARY = `${CHOICE} bg-wood-700 text-parch-100 hover:bg-wood-500`;

function ChipButton({
  chip,
  busy,
  onClick,
  note,
}: {
  chip: Pick<ChipView, "color" | "value">;
  busy: boolean;
  onClick: () => void;
  note?: string;
}): ReactNode {
  const { t } = useT();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      aria-label={chipLabel(t, chip.color, chip.value) + (note ? `, ${note}` : "")}
      className="flex min-h-12 flex-col items-center rounded-xl bg-parch-200 p-1.5 shadow-md hover:bg-parch-300 disabled:opacity-50"
    >
      <Chip color={chip.color} value={chip.value} size={48} shadow={false} />
      {note ? (
        <span aria-hidden className="font-ui text-xs text-ink-600">
          {note}
        </span>
      ) : null}
    </button>
  );
}

export function PromptSheet({
  prompt,
  view,
  chips,
  busy,
  onAnswer,
}: {
  prompt: Prompt;
  view: PlayerView;
  /** Chips this viewer can identify (look-ahead, cauldrons …). */
  chips: ReadonlyMap<string, ChipView>;
  busy: boolean;
  onAnswer: (answer: Json) => void;
}): ReactNode {
  const { t } = useT();
  const copy = promptCopy(t, prompt);
  let body: ReactNode;
  switch (prompt.kind) {
    case "confirm":
      body = (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} className={PRIMARY} onClick={() => onAnswer(true)}>
            {copy.yes}
          </button>
          <button
            type="button"
            disabled={busy}
            className={SECONDARY}
            onClick={() => onAnswer(false)}
          >
            {copy.no}
          </button>
        </div>
      );
      break;
    case "chooseOne":
      body = (
        <div className="flex flex-wrap gap-3">
          {prompt.options.map((o, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: options are fixed for this prompt
              key={i}
              type="button"
              disabled={busy}
              className={i === 0 ? PRIMARY : SECONDARY}
              onClick={() => onAnswer(i)}
            >
              {optionLabel(t, prompt, o)}
            </button>
          ))}
        </div>
      );
      break;
    case "chooseNumber":
      body = (
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: prompt.max - prompt.min + 1 }, (_, i) => prompt.min + i).map(
            (n) => (
              <button
                key={n}
                type="button"
                disabled={busy}
                className={`${n === prompt.min ? SECONDARY : PRIMARY} min-w-14`}
                onClick={() => onAnswer(n)}
              >
                {n}
              </button>
            ),
          )}
        </div>
      );
      break;
    case "chooseChipFrom":
      body = (
        <div className="flex flex-wrap items-end gap-2">
          {prompt.chips.map((id) => {
            const c = chips.get(id);
            return c ? (
              <ChipButton key={id} chip={c} busy={busy} onClick={() => onAnswer(id)} />
            ) : (
              <button
                key={id}
                type="button"
                disabled={busy}
                className={SECONDARY}
                onClick={() => onAnswer(id)}
              >
                ?
              </button>
            );
          })}
          {prompt.optional ? (
            <button
              type="button"
              disabled={busy}
              className={SECONDARY}
              onClick={() => onAnswer(null)}
            >
              {copy.none}
            </button>
          ) : null}
        </div>
      );
      break;
    case "chooseSupplyChip":
      body = (
        <div className="flex flex-wrap items-end gap-2">
          {supplyChoices(view, prompt.filter).map((k) => (
            <ChipButton
              key={`${k.color}-${k.value}`}
              chip={k}
              busy={busy}
              note={`×${k.count}`}
              onClick={() => onAnswer({ color: k.color, value: k.value })}
            />
          ))}
          {prompt.optional ? (
            <button
              type="button"
              disabled={busy}
              className={SECONDARY}
              onClick={() => onAnswer(null)}
            >
              {copy.none}
            </button>
          ) : null}
        </div>
      );
      break;
    case "chooseCauldronChip":
      body = (
        <div className="flex flex-wrap items-end gap-2">
          {cauldronChoices(view, prompt.filter).map((c) => (
            <ChipButton key={c.id} chip={c} busy={busy} onClick={() => onAnswer(c.id)} />
          ))}
          {prompt.optional ? (
            <button
              type="button"
              disabled={busy}
              className={SECONDARY}
              onClick={() => onAnswer(null)}
            >
              {copy.none}
            </button>
          ) : null}
        </div>
      );
      break;
  }
  return (
    <section
      aria-labelledby={`prompt-${prompt.id}`}
      className="parchment sheet-in flex flex-col gap-3 p-4"
      data-testid="prompt"
      data-topic={prompt.topic}
    >
      <h2
        id={`prompt-${prompt.id}`}
        className="m-0 font-display text-2xl font-normal text-wood-900"
      >
        {copy.title}
      </h2>
      {copy.note ? <p className="m-0 font-body text-base">{copy.note}</p> : null}
      {copy.question ? (
        <p className="m-0 font-ui text-lg font-extrabold text-wood-900">{copy.question}</p>
      ) : null}
      {body}
    </section>
  );
}
