/**
 * Prompt answer validation (PLAN.md §5.1.6). The engine checks every answer
 * against the prompt before routing it to the owner, so handlers can trust it.
 */
import type { ChipColor, ChipValue } from "./domain";
import {
  type ChipFilter,
  chipKey,
  type GameState,
  type Prompt,
  type PromptAnswer,
  RuleViolation,
} from "./types";

function invalid(message: string): never {
  throw new RuleViolation("INVALID_ANSWER", message);
}

function matches(filter: ChipFilter, color: ChipColor, value: ChipValue): boolean {
  return (
    (!filter.colors || filter.colors.includes(color)) &&
    (!filter.values || filter.values.includes(value))
  );
}

/** Throws a RuleViolation unless `answer` is valid for `player`'s `prompt` in `state`. */
export function validateAnswer(
  state: Readonly<GameState>,
  playerId: string,
  prompt: Prompt,
  answer: PromptAnswer,
): void {
  const player = state.players[playerId];
  switch (prompt.kind) {
    case "chooseOne":
      if (
        !Number.isInteger(answer) ||
        (answer as number) < 0 ||
        (answer as number) >= prompt.options.length
      ) {
        invalid(`expected an option index 0–${prompt.options.length - 1}`);
      }
      return;
    case "chooseNumber":
      if (
        !Number.isInteger(answer) ||
        (answer as number) < prompt.min ||
        (answer as number) > prompt.max
      ) {
        invalid(`expected an integer ${prompt.min}–${prompt.max}`);
      }
      return;
    case "confirm":
      if (typeof answer !== "boolean") invalid("expected true or false");
      return;
    case "chooseChipFrom":
      if (answer === null && prompt.optional) return;
      if (typeof answer !== "string" || !prompt.chips.includes(answer))
        invalid("expected one of the offered chips");
      return;
    case "chooseCauldronChip": {
      if (answer === null && prompt.optional) return;
      const placed = player?.cauldron.find((p) => p.chip === answer);
      const chip = typeof answer === "string" ? state.chips[answer] : undefined;
      if (!placed || !chip || !matches(prompt.filter, chip.color, chip.value)) {
        invalid("expected a matching chip in your cauldron");
      }
      return;
    }
    case "chooseSupplyChip": {
      if (answer === null && prompt.optional) return;
      if (typeof answer !== "object" || answer === null || Array.isArray(answer))
        invalid("expected { color, value }");
      const { color, value } = answer as { color?: unknown; value?: unknown };
      if (typeof color !== "string" || typeof value !== "number")
        invalid("expected { color, value }");
      const c = color as ChipColor;
      const v = value as ChipValue;
      if (!matches(prompt.filter, c, v)) invalid("that chip kind isn't allowed here");
      if ((state.supply[chipKey(c, v)] ?? 0) <= 0)
        invalid("none of that chip kind left in the supply");
      return;
    }
  }
}
