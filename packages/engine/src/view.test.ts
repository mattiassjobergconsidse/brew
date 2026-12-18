import { describe, expect, it } from "vitest";
import { miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { applyAction, createGame } from "./engine";
import { buildRegistry } from "./registry";
import { viewFor } from "./view";

const REG = buildRegistry([miniBrew]);

describe("viewFor (redaction, PLAN.md §5.1.8)", () => {
  const state = createGame(SETUP_2P, REG, "s3cret-seed-42");

  it("never exposes the RNG, the seed, chip draw order or pack data", () => {
    const text = JSON.stringify(viewFor(state, "ann", REG));
    expect(text).not.toContain("rng");
    expect(text).not.toContain(state.seed);
    const v = viewFor(state, "ann", REG);
    expect(v).not.toHaveProperty("data");
    expect(v.players[0]).not.toHaveProperty("bag");
  });

  it("shows your own bag as counts per kind (showBagContents on)", () => {
    expect(viewFor(state, "ann", REG).you?.bag).toEqual({
      "white-1": 3,
      "white-2": 1,
      "blue-1": 1,
      "orange-1": 1,
    });
    expect(viewFor(state, "ann", REG).players.find((p) => p.id === "bo")?.bagSize).toBe(6);
  });

  it("hides bag contents when the house rule is off", () => {
    const hidden = createGame(
      { ...SETUP_2P, options: { houseRules: { showBagContents: false } } },
      REG,
      "view",
    );
    expect(viewFor(hidden, "ann", REG).you?.bag).toBeNull();
  });

  it("spectators see only public information", () => {
    const v = viewFor(state, "spectator", REG);
    expect(v.you).toBeNull();
    expect(v.players).toHaveLength(2);
  });

  it("shows the step, whose turn it is, and placed chips with white totals", () => {
    let s = state;
    for (const a of [
      { type: "commit", player: "ann", payload: "draw" },
      { type: "commit", player: "bo", payload: "stop" },
    ] as const) {
      const r = applyAction(s, a, REG);
      if (!r.ok) throw new Error(r.error.message);
      s = r.state;
    }
    const v = viewFor(s, "bo", REG);
    expect(v.step).toMatchObject({ id: "brew", kind: "lockstep", turn: null, tick: 1 });
    const annView = v.players.find((p) => p.id === "ann");
    expect(annView?.cauldron).toHaveLength(1);
    const placed = annView?.cauldron[0];
    expect(annView?.whiteTotal).toBe(placed?.color === "white" ? placed.value : 0);
    expect(v.step?.done).toEqual(["bo"]);
  });

  it("includes public step data from the step's view()", () => {
    const reg = buildRegistry([
      {
        ...miniBrew,
        steps: (miniBrew.steps ?? []).map((st) =>
          st.id === "brew" ? { ...st, view: () => ({ hint: "stir" }) } : st,
        ),
      },
    ]);
    expect(viewFor(createGame(SETUP_2P, reg, "v"), "ann", reg).step?.data).toEqual({
      hint: "stir",
    });
  });
});
