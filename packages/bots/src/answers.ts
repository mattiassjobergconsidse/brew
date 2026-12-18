/**
 * Shared helpers for building valid answers and actions from descriptors.
 * Everything a bot returns is built here, so every bot only ever sends
 * answers the engine's validator accepts.
 */
import {
  type Action,
  type ActionDescriptor,
  type ChipColor,
  type ChipFilter,
  type ChipId,
  type ChipValue,
  type GameState,
  type Json,
  type PlayerId,
  type Prompt,
  parseChipKey,
} from "@brew/engine";

export interface Kind {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

function matches(filter: ChipFilter, color: ChipColor, value: ChipValue): boolean {
  return (
    (!filter.colors || filter.colors.includes(color)) &&
    (!filter.values || filter.values.includes(value))
  );
}

/**
 * Chip kinds a `chooseSupplyChip` prompt accepts right now. When the prompt
 * lists the offered kinds in its data (fortune cards do), only those count.
 */
export function supplyChoices(
  state: GameState,
  prompt: Prompt & { kind: "chooseSupplyChip" },
): Kind[] {
  const offered = (prompt.data as { kinds?: Kind[] } | null)?.kinds;
  const out: Kind[] = [];
  for (const [key, count] of Object.entries(state.supply)) {
    if (count <= 0) continue;
    const { color, value } = parseChipKey(key as `${ChipColor}-${ChipValue}`);
    if (!matches(prompt.filter, color, value)) continue;
    if (offered && !offered.some((k) => k.color === color && k.value === value)) continue;
    out.push({ color, value });
  }
  return out;
}

/** Chips in the player's cauldron that a `chooseCauldronChip` prompt accepts. */
export function cauldronChoices(
  state: GameState,
  player: PlayerId,
  prompt: Prompt & { kind: "chooseCauldronChip" },
): ChipId[] {
  return (state.players[player]?.cauldron ?? [])
    .map((c) => c.chip)
    .filter((id) => {
      const c = state.chips[id];
      return c !== undefined && matches(prompt.filter, c.color, c.value);
    });
}

export function answer(player: PlayerId, prompt: Prompt, value: Json): Action {
  return { type: "answerPrompt", player, prompt: prompt.id, answer: value };
}

export function stepAction(player: PlayerId, name: string, payload?: Json): Action {
  return payload === undefined
    ? { type: "step", player, name }
    : { type: "step", player, name, payload };
}

/** Turn a descriptor plus a chosen payload into an action. */
export function fromDescriptor(player: PlayerId, d: ActionDescriptor, payload?: Json): Action {
  if (d.type === "commit") return { type: "commit", player, payload: payload ?? null };
  if (d.type === "answerPrompt") return answer(player, d.prompt, payload ?? null);
  return stepAction(player, d.name, payload);
}

/** Find a step descriptor by action name. */
export function findStep(
  actions: readonly ActionDescriptor[],
  name: string,
): (ActionDescriptor & { type: "step" }) | undefined {
  return actions.find(
    (d): d is ActionDescriptor & { type: "step" } => d.type === "step" && d.name === name,
  );
}
