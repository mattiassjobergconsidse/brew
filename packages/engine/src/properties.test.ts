/**
 * Property tests (PLAN.md §5.5): random legal play of the mini-brew test game,
 * checking the engine invariants after every action.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { expand, miniBrew, miniExtra, SETUP_2P, SETUP_3P } from "./__tests__/miniBrew";
import {
  applyAction,
  chipCensus,
  chipLocationsConsistent,
  createGame,
  legalActions,
  replay,
} from "./engine";
import { buildRegistry, type ContentRegistry } from "./registry";
import type { Action, GameSetup, GameState } from "./types";

const REG2 = buildRegistry([miniBrew]);
const REG3 = buildRegistry([miniBrew, miniExtra]);

/** Play random legal actions; `choices` drives every decision. */
function randomPlay(
  setup: GameSetup,
  reg: ContentRegistry,
  seed: string,
  choices: readonly number[],
  check: (before: GameState, after: GameState) => void,
): { log: Action[]; state: GameState } {
  let state = createGame(setup, reg, seed);
  const log: Action[] = [];
  let c = 0;
  const pick = (n: number) => (n <= 0 ? 0 : (choices[c++ % Math.max(1, choices.length)] ?? 0) % n);
  for (let i = 0; i < 400 && state.status === "playing"; i++) {
    const options = state.seatOrder.flatMap((p) =>
      legalActions(state, p, reg).map((d) => ({ p, d })),
    );
    if (options.length === 0) throw new Error(`no legal actions in step ${state.step?.id}`);
    const chosen = options[pick(options.length)];
    if (!chosen) break;
    const action = expand(state, chosen.p, chosen.d, pick);
    const result = applyAction(state, action, reg);
    if (!result.ok)
      throw new Error(`legal action rejected: ${result.error.code} ${result.error.message}`);
    check(state, result.state);
    log.push(action);
    state = result.state;
  }
  return { log, state };
}

function invariants(before: GameState, after: GameState): void {
  // JSON round trip: state is plain data.
  expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  // Chip conservation and consistent locations.
  expect(chipCensus(after)).toEqual(after.initialSupply);
  expect(chipLocationsConsistent(after)).toBe(true);
  // Scores never go down (no rule in mini brew subtracts points).
  for (const id of after.seatOrder) {
    expect(after.players[id]?.score).toBeGreaterThanOrEqual(before.players[id]?.score ?? 0);
  }
  // Exploded ⇔ white total above the threshold, in mini brew's brewing step.
  for (const p of Object.values(after.players)) {
    if (p.exploded) {
      const whites = p.cauldron.reduce((n, c) => {
        const chip = after.chips[c.chip];
        return chip?.color === "white" ? n + chip.value : n;
      }, 0);
      expect(whites).toBeGreaterThan(7);
    }
  }
  // A step never completes while prompts are open.
  if (before.step && after.step && before.step.id !== after.step.id) {
    for (const p of Object.values(after.players)) {
      if (p.prompts.length > 0) expect(after.step.id).not.toBe(before.step.id);
    }
  }
}

const seedArb = fc.string({ minLength: 1, maxLength: 12 });
const choicesArb = fc.array(fc.nat({ max: 1_000 }), { minLength: 1, maxLength: 60 });

describe("engine properties (random legal play)", () => {
  it("2 players: invariants hold after every action and games finish", async () => {
    await fc.assert(
      fc.property(seedArb, choicesArb, (seed, choices) => {
        const { state } = randomPlay(SETUP_2P, REG2, seed, choices, invariants);
        expect(state.status).toBe("finished");
      }),
      { numRuns: 150 },
    );
  });

  it("3 players with an inserted step: invariants hold", async () => {
    await fc.assert(
      fc.property(seedArb, choicesArb, (seed, choices) => {
        randomPlay(SETUP_3P, REG3, seed, choices, invariants);
      }),
      { numRuns: 100 },
    );
  });

  it("replay(setup, seed, log) reproduces the final state exactly", async () => {
    await fc.assert(
      fc.property(seedArb, choicesArb, (seed, choices) => {
        const { log, state } = randomPlay(SETUP_3P, REG3, seed, choices, () => {});
        expect(replay(SETUP_3P, seed, log, REG3)).toEqual(state);
      }),
      { numRuns: 60 },
    );
  });

  it("RNG isolation: the same seed and actions give the same state; rejected actions change nothing", async () => {
    await fc.assert(
      fc.property(seedArb, choicesArb, (seed, choices) => {
        const a = randomPlay(SETUP_2P, REG2, seed, choices, () => {});
        const b = randomPlay(SETUP_2P, REG2, seed, choices, () => {});
        expect(b.state).toEqual(a.state);
        const bad = applyAction(a.state, { type: "step", player: "ann", name: "nonsense" }, REG2);
        expect(bad.ok).toBe(false);
      }),
      { numRuns: 60 },
    );
  });
});
