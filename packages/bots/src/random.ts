/**
 * RandomBot: picks a uniformly random legal action with a random valid payload
 * or answer. Drawing is weighted up a little so pots fill and explode now and
 * then. Used for fuzz-like coverage of odd but legal play.
 */
import type { ActionDescriptor, Json, Prompt, Rng } from "@brew/engine";
import { answer, cauldronChoices, fromDescriptor, supplyChoices } from "./answers";
import { type Bot, type BotInput, botRng } from "./types";

/** How many times more likely "draw" is than any other single choice. */
const DRAW_WEIGHT = 3;

function pick<T>(rng: Rng, items: readonly T[]): T | undefined {
  return items.length === 0 ? undefined : items[rng.int(items.length)];
}

function randomAnswer(rng: Rng, input: BotInput, prompt: Prompt): Json {
  const { state, player } = input;
  switch (prompt.kind) {
    case "chooseOne":
      return rng.int(prompt.options.length);
    case "chooseNumber":
      return prompt.min + rng.int(prompt.max - prompt.min + 1);
    case "confirm":
      return rng.int(2) === 1;
    case "chooseChipFrom":
      return pick(rng, prompt.optional ? [...prompt.chips, null] : prompt.chips) ?? null;
    case "chooseSupplyChip": {
      // Anything the filter allows, not only the offered kinds: exercises the "not offered" path.
      const kinds: Json[] = supplyChoices(state, { ...prompt, data: null }).map((k) => ({
        color: k.color,
        value: k.value,
      }));
      return pick(rng, prompt.optional ? [...kinds, null] : kinds) ?? null;
    }
    case "chooseCauldronChip": {
      const chips: Json[] = cauldronChoices(state, player, prompt);
      return pick(rng, prompt.optional ? [...chips, null] : chips) ?? null;
    }
  }
}

function weight(d: ActionDescriptor): number {
  if (d.type === "step" && d.name === "draw") return DRAW_WEIGHT;
  if (d.type === "commit" && d.payloads.includes("draw")) return DRAW_WEIGHT;
  return 1;
}

export function createRandomBot(seed: string): Bot {
  const rng = botRng(seed);
  return {
    name: "random",
    decide(input) {
      const { actions, player } = input;
      if (actions.length === 0) return null;
      const weighted = actions.flatMap((d) => Array.from({ length: weight(d) }, () => d));
      const d = pick(rng, weighted) as ActionDescriptor;
      if (d.type === "answerPrompt")
        return answer(player, d.prompt, randomAnswer(rng, input, d.prompt));
      if (d.type === "commit") {
        // Lean towards drawing in "stir the pot" too.
        const draw = d.payloads.includes("draw") && rng.int(4) !== 0;
        return fromDescriptor(player, d, draw ? "draw" : (pick(rng, d.payloads) ?? null));
      }
      const payload = d.payloads ? pick(rng, d.payloads) : undefined;
      return fromDescriptor(player, d, payload);
    },
  };
}
