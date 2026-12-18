/**
 * Bot decisions, one rule at a time: the heuristic bot's brewing, shopping and
 * prompt answers, and the random bot's always-valid choices.
 */
import { ACTION, DATA, TOPIC } from "@brew/content";
import {
  type Action,
  type ActionDescriptor,
  applyAction,
  createGame,
  type GameState,
  type Json,
  legalActions,
  type Prompt,
  type PromptSpec,
} from "@brew/engine";
import { describe, expect, it } from "vitest";
import { cauldronChoices, fromDescriptor, supplyChoices } from "./answers";
import { chipWorth, createHeuristicBot, explosionRisk } from "./heuristic";
import { createRandomBot } from "./random";
import { baseRegistry, gameConfig } from "./sim";
import type { Bot } from "./types";

const REG = baseRegistry();
const P = "a";
const fresh = () => createGame(gameConfig("bots", 0, { playerCounts: [2] }).setup, REG, "bots");

const edit = (s: GameState, fn: (d: GameState) => void): GameState => {
  const copy = JSON.parse(JSON.stringify(s)) as GameState;
  fn(copy);
  return copy;
};

/** Chip IDs in `a`'s bag of one kind. */
function bagChips(s: GameState, color: string, value: number): string[] {
  return (s.players[P]?.bag ?? []).filter(
    (id) => s.chips[id]?.color === color && s.chips[id]?.value === value,
  );
}

/** Move chips from the bag to the cauldron (no rules, for setting up a pot). */
function pot(s: GameState, chips: string[]): GameState {
  return edit(s, (d) => {
    const p = d.players[P];
    if (!p) return;
    p.bag = p.bag.filter((id) => !chips.includes(id));
    p.cauldron.push(...chips.map((chip, i) => ({ chip, index: p.cauldron.length + i + 1 })));
  });
}

function decide(bot: Bot, state: GameState, actions: ActionDescriptor[]): Action | null {
  return bot.decide({ state, player: P, actions, registry: REG });
}

function prompt(spec: PromptSpec, topic = "x", data: Json = null): Prompt {
  return { ...spec, id: "p1", owner: { kind: "step", step: "brew" }, topic, data } as Prompt;
}

const ask = (bot: Bot, state: GameState, p: Prompt) =>
  (decide(bot, state, [{ type: "answerPrompt", prompt: p }]) as Action & { answer: Json }).answer;

const step = (name: string, payloads?: Json[]): ActionDescriptor =>
  payloads ? { type: "step", name, payloads } : { type: "step", name };

const brewState = (s: GameState) =>
  edit(s, (d) => {
    d.step = {
      id: "brew",
      involved: [P],
      players: { [P]: { done: false, commit: null } },
      turn: 0,
      tick: 0,
      data: {},
    };
  });

describe("chipWorth and explosionRisk", () => {
  it("values chips by colour and value; whites are worth nothing", () => {
    expect(chipWorth("white", 3)).toBe(0);
    expect(chipWorth("orange", 1)).toBe(2);
    expect(chipWorth("black", 1)).toBe(5);
    expect(chipWorth("purple", 1)).toBe(5);
    expect(chipWorth("blue", 4)).toBeCloseTo(6.6);
    expect(chipWorth("green", 1)).toBeCloseTo(2.4);
  });

  it("is the share of bag chips that would push the whites over the threshold", () => {
    const s = fresh();
    expect(explosionRisk(s, P)).toBe(0); // 7 to spare: no single white explodes
    const five = pot(s, [...bagChips(s, "white", 2), ...bagChips(s, "white", 1).slice(0, 1)]);
    // Whites 5, threshold 7: only the white 3 explodes.
    const bag = five.players[P]?.bag.length ?? 0;
    expect(explosionRisk(five, P)).toBeCloseTo(1 / bag);
    const raised = edit(five, (d) => {
      const p = d.players[P];
      if (p) p.thresholds = { test: 8 };
    });
    expect(explosionRisk(raised, P)).toBe(0);
    const empty = edit(s, (d) => {
      const p = d.players[P];
      if (p) p.bag = [];
    });
    expect(explosionRisk(empty, P)).toBe(0);
    expect(explosionRisk(s, "nobody")).toBe(0);
  });
});

describe("HeuristicBot brewing", () => {
  const bot = createHeuristicBot({ riskLimit: 0.1 });
  const brewing = [step(ACTION.draw), step(ACTION.stop)];

  it("draws while the risk is low and stops above its limit", () => {
    const s = brewState(fresh());
    expect(decide(bot, s, brewing)).toEqual({ type: "step", player: P, name: ACTION.draw });
    const six = brewState(
      pot(fresh(), [
        ...bagChips(fresh(), "white", 3),
        ...bagChips(fresh(), "white", 2).slice(0, 1),
        ...bagChips(fresh(), "white", 1).slice(0, 1),
      ]),
    );
    expect(explosionRisk(six, P)).toBeGreaterThan(0.1);
    expect(decide(bot, six, brewing)).toEqual({ type: "step", player: P, name: ACTION.stop });
    // A bolder bot keeps drawing at the same risk.
    expect(decide(createHeuristicBot({ riskLimit: 0.9 }), six, brewing)?.type).toBe("step");
  });

  it("commits draw or stop in “stir the pot”", () => {
    const commit: ActionDescriptor = { type: "commit", payloads: [ACTION.draw, ACTION.stop] };
    expect(decide(bot, fresh(), [commit])).toEqual({ type: "commit", player: P, payload: "draw" });
    const onlyStop: ActionDescriptor = { type: "commit", payloads: [ACTION.stop] };
    expect(decide(bot, fresh(), [onlyStop])).toEqual({
      type: "commit",
      player: P,
      payload: "stop",
    });
  });

  it("always uses snap back, and the flask only when the pot is tight", () => {
    const s = fresh();
    expect(
      decide(bot, s, [...brewing, step(ACTION.snapBack)])?.type === "step" &&
        (decide(bot, s, [...brewing, step(ACTION.snapBack)]) as { name: string }).name,
    ).toBe(ACTION.snapBack);
    expect((decide(bot, s, [...brewing, step(ACTION.useFlask)]) as { name: string }).name).toBe(
      ACTION.draw,
    );
    const tight = pot(s, bagChips(s, "white", 2));
    expect((decide(bot, tight, [...brewing, step(ACTION.useFlask)]) as { name: string }).name).toBe(
      ACTION.useFlask,
    );
  });
});

describe("HeuristicBot other steps", () => {
  const bot = createHeuristicBot({ seed: "x" });
  const name = (a: Action | null) => (a as { name: string } | null)?.name;
  const payload = (a: Action | null) => (a as { payload?: Json } | null)?.payload;

  it("places set-aside chips, then keeps the rest", () => {
    const a = decide(bot, fresh(), [step(ACTION.placeSetAside, ["c1"]), step(ACTION.keepSetAside)]);
    expect([name(a), payload(a)]).toEqual([ACTION.placeSetAside, "c1"]);
    expect(
      name(decide(bot, fresh(), [step(ACTION.placeSetAside, []), step(ACTION.keepSetAside)])),
    ).toBe(ACTION.keepSetAside);
  });

  it("draws as many extra chips as allowed", () => {
    expect(payload(decide(bot, fresh(), [step(ACTION.extraDraw, [0, 1, 2, 3])]))).toBe(3);
  });

  it("an exploded pot: shop early with good coins, points late or with poor coins", () => {
    const choose = [step(ACTION.chooseVP), step(ACTION.chooseShop)];
    const at = (round: number, last: number) =>
      edit(fresh(), (d) => {
        d.round = round;
        const p = d.players[P];
        if (p) p.data[DATA.scoring] = { last, start: 0, mustChoose: true };
      });
    expect(name(decide(bot, at(2, 20), choose))).toBe(ACTION.chooseShop);
    expect(name(decide(bot, at(2, 2), choose))).toBe(ACTION.chooseVP);
    expect(name(decide(bot, at(7, 20), choose))).toBe(ACTION.chooseVP);
    // No scoring data yet: treated as the start.
    expect(name(decide(bot, fresh(), choose))).toBe(ACTION.chooseVP);
  });

  it("buys the most valuable purchase, and converts coins in the last round", () => {
    const cheap = [{ color: "orange", value: 1 }];
    const big = [{ color: "blue", value: 4 }];
    expect(payload(decide(bot, fresh(), [step(ACTION.buy, [[], cheap, big])]))).toEqual(big);
    expect(payload(decide(bot, fresh(), [step(ACTION.buy)]))).toEqual([]);
    expect(name(decide(bot, fresh(), [step(ACTION.buy, [[]]), step(ACTION.coinsToVP)]))).toBe(
      ACTION.coinsToVP,
    );
  });

  it("refills the flask, then moves the droplet, then is done", () => {
    const all = [step(ACTION.buyDroplet), step(ACTION.refillFlask), step(ACTION.doneRubies)];
    expect(name(decide(bot, fresh(), all))).toBe(ACTION.refillFlask);
    expect(name(decide(bot, fresh(), all.slice(0, 1)))).toBe(ACTION.buyDroplet);
    expect(name(decide(bot, fresh(), all.slice(2)))).toBe(ACTION.doneRubies);
  });

  it("falls back to the first legal option for anything unknown", () => {
    expect(decide(bot, fresh(), [step("future", [7])])).toEqual({
      type: "step",
      player: P,
      name: "future",
      payload: 7,
    });
    expect(decide(bot, fresh(), [step("future")])).toEqual({
      type: "step",
      player: P,
      name: "future",
    });
    expect(decide(bot, fresh(), [])).toBeNull();
  });
});

describe("HeuristicBot prompts", () => {
  const bot = createHeuristicBot({ riskLimit: 0.2 });
  const s = fresh();

  it("chooseOne: F08 restarts a risky pot, tiers take the top, fortunes by round", () => {
    const decideF08 = prompt(
      { kind: "chooseOne", options: ["continue", "restart"] },
      TOPIC.secondChanceDecide,
    );
    expect(ask(bot, s, decideF08)).toBe(0);
    const risky = pot(s, [...bagChips(s, "white", 3), ...bagChips(s, "white", 2)]);
    expect(ask(bot, risky, decideF08)).toBe(1);

    expect(ask(bot, s, prompt({ kind: "chooseOne", options: [1, 2, 3] }, TOPIC.purple1Tier))).toBe(
      2,
    );
    expect(
      ask(bot, s, prompt({ kind: "chooseOne", options: ["blue", "black"] }, TOPIC.green2Pick)),
    ).toBe(1);

    const card = prompt(
      { kind: "chooseOne", options: ["vp", "removeWhite"] },
      "F18-in-good-time/choice",
    );
    expect(ask(bot, s, card)).toBe(1);
    expect(
      ask(
        bot,
        edit(s, (d) => {
          d.round = 8;
        }),
        card,
      ),
    ).toBe(0);
    const odd = prompt({ kind: "chooseOne", options: ["a", "b"] }, "F99/choice");
    expect(ask(bot, s, odd)).toBe(1);
  });

  it("chooseOne: the test-tube droplet goes to the tubes early, the cauldron late", () => {
    const target = prompt({ kind: "chooseOne", options: ["cauldron", "tubes"] }, "droplet/target");
    expect(ask(bot, s, target)).toBe(1);
    expect(
      ask(
        bot,
        edit(s, (d) => {
          d.round = 9;
        }),
        target,
      ),
    ).toBe(0);
    expect(
      ask(
        bot,
        edit(s, (d) => {
          const p = d.players[P];
          if (p) p.tube = 3;
        }),
        target,
      ),
    ).toBe(0);
  });

  it("chooseNumber: one rat tail for a ruby, the most rubies for droplet moves", () => {
    expect(
      ask(bot, s, prompt({ kind: "chooseNumber", min: 0, max: 3 }, "F07-good-start/forgo")),
    ).toBe(1);
    const pay = prompt({ kind: "chooseNumber", min: 0, max: 2 }, TOPIC.green4Pay);
    expect(ask(bot, s, pay)).toBe(2);
    expect(
      ask(
        bot,
        edit(s, (d) => {
          d.round = 9;
        }),
        pay,
      ),
    ).toBe(0);
  });

  it("confirm: yes", () => {
    expect(ask(bot, s, prompt({ kind: "confirm" }, TOPIC.yellow1ReturnWhite))).toBe(true);
  });

  it("chooseChipFrom: the best chip; no white while brewing if skipping is allowed", () => {
    const [w] = bagChips(s, "white", 3);
    const [o] = bagChips(s, "orange", 1);
    const [g] = bagChips(s, "green", 1);
    expect(
      ask(bot, s, prompt({ kind: "chooseChipFrom", chips: [w, o, g] as string[], optional: true })),
    ).toBe(g);
    const brewing = brewState(s);
    expect(
      ask(bot, brewing, prompt({ kind: "chooseChipFrom", chips: [w] as string[], optional: true })),
    ).toBeNull();
    expect(
      ask(
        bot,
        brewing,
        prompt({ kind: "chooseChipFrom", chips: [w] as string[], optional: false }),
      ),
    ).toBe(w);
    // After brewing (F22) a white can't explode the pot: take it rather than nothing.
    const after = edit(s, (d) => {
      d.step = null;
    });
    expect(
      ask(bot, after, prompt({ kind: "chooseChipFrom", chips: [w] as string[], optional: true })),
    ).toBe(w);
    expect(
      ask(bot, after, prompt({ kind: "chooseChipFrom", chips: ["ghost"], optional: true })),
    ).toBe("ghost");
  });

  it("chooseSupplyChip: the most valuable offered kind; optional gains skipped late", () => {
    const any4 = prompt({ kind: "chooseSupplyChip", filter: { values: [4] }, optional: false });
    expect(ask(bot, s, any4)).toEqual({ color: expect.any(String), value: 4 });
    const offered = prompt(
      {
        kind: "chooseSupplyChip",
        filter: { colors: ["blue", "red"], values: [2] },
        optional: false,
      },
      "F06-hard-choice/chip",
      { kinds: [{ color: "red", value: 2 }] },
    );
    expect(ask(bot, s, offered)).toEqual({ color: "red", value: 2 });
    const optional = prompt({ kind: "chooseSupplyChip", filter: { values: [1] }, optional: true });
    expect(ask(bot, s, optional)).not.toBeNull();
    expect(
      ask(
        bot,
        edit(s, (d) => {
          d.round = 8;
        }),
        optional,
      ),
    ).toBeNull();
    const none = prompt({
      kind: "chooseSupplyChip",
      filter: { colors: ["white"], values: [4] },
      optional: false,
    });
    expect(ask(bot, s, none)).toBeNull();
  });

  it("chooseCauldronChip: the matching chip worth most when upgraded", () => {
    const [o] = bagChips(s, "orange", 1);
    const [g] = bagChips(s, "green", 1);
    const [w] = bagChips(s, "white", 1);
    const potted = pot(s, [o, g, w] as string[]);
    const any1 = prompt({ kind: "chooseCauldronChip", filter: { values: [1] }, optional: true });
    expect(ask(bot, potted, any1)).toBe(g);
    expect(cauldronChoices(potted, P, any1 as never)).toEqual([o, g, w]);
    const none = prompt({
      kind: "chooseCauldronChip",
      filter: { colors: ["purple"] },
      optional: true,
    });
    expect(ask(bot, potted, none)).toBeNull();
  });
});

describe("RandomBot", () => {
  it("is deterministic per seed and plays only legal actions", () => {
    const play = (seed: string) => {
      const bot = createRandomBot(seed);
      let state = fresh();
      const log: Action[] = [];
      for (let i = 0; i < 300 && state.status === "playing"; i++) {
        const id = state.seatOrder.find((p) => legalActions(state, p, REG).length > 0) as string;
        const action = bot.decide({
          state,
          player: id,
          actions: legalActions(state, id, REG),
          registry: REG,
        }) as Action;
        const r = applyAction(state, action, REG);
        expect(r.ok, JSON.stringify(action)).toBe(true);
        if (r.ok) state = r.state;
        log.push(action);
      }
      return log;
    };
    expect(play("r1")).toEqual(play("r1"));
    expect(play("r1")).not.toEqual(play("r2"));
  });

  it("answers every prompt kind validly", () => {
    const bot = createRandomBot("p");
    const s = pot(fresh(), bagChips(fresh(), "orange", 1));
    const chips = bagChips(s, "white", 1);
    for (let i = 0; i < 30; i++) {
      const one = ask(bot, s, prompt({ kind: "chooseOne", options: ["x", "y", "z"] })) as number;
      expect([0, 1, 2]).toContain(one);
      const n = ask(bot, s, prompt({ kind: "chooseNumber", min: 2, max: 4 })) as number;
      expect(n >= 2 && n <= 4).toBe(true);
      expect(typeof ask(bot, s, prompt({ kind: "confirm" }))).toBe("boolean");
      expect([...chips, null]).toContain(
        ask(bot, s, prompt({ kind: "chooseChipFrom", chips, optional: true })),
      );
      expect(chips).toContain(
        ask(bot, s, prompt({ kind: "chooseChipFrom", chips, optional: false })),
      );
      const kind = ask(
        bot,
        s,
        prompt({ kind: "chooseSupplyChip", filter: { values: [2] }, optional: false }),
      ) as { value: number };
      expect(kind.value).toBe(2);
      const pick = ask(
        bot,
        s,
        prompt({ kind: "chooseCauldronChip", filter: { colors: ["orange"] }, optional: false }),
      );
      expect(s.players[P]?.cauldron.map((c) => c.chip)).toContain(pick);
      const maybe = ask(bot, s, prompt({ kind: "chooseCauldronChip", filter: {}, optional: true }));
      expect([...(s.players[P]?.cauldron.map((c) => c.chip) ?? []), null]).toContain(maybe);
      expect([null, expect.anything()]).toContainEqual(
        ask(bot, s, prompt({ kind: "chooseSupplyChip", filter: {}, optional: true })),
      );
    }
    expect(ask(bot, s, prompt({ kind: "chooseChipFrom", chips: [], optional: false }))).toBeNull();
  });

  it("commits, picks payloads, and returns null with nothing to do", () => {
    const bot = createRandomBot("c");
    const s = fresh();
    const commits = new Set<Json>();
    for (let i = 0; i < 40; i++) {
      const a = decide(bot, s, [{ type: "commit", payloads: ["draw", "stop"] }]) as {
        payload: Json;
      };
      commits.add(a.payload);
      const only = decide(bot, s, [{ type: "commit", payloads: ["stop"] }]) as { payload: Json };
      expect(only.payload).toBe("stop");
      const b = decide(bot, s, [step("buy", [[], ["x"]])]) as { payload: Json };
      expect([[], ["x"]]).toContainEqual(b.payload);
    }
    expect(commits).toEqual(new Set(["draw", "stop"]));
    expect(decide(bot, s, [])).toBeNull();
  });
});

describe("answer helpers", () => {
  it("supplyChoices honours the filter, the supply and the offered kinds", () => {
    const s = edit(fresh(), (d) => {
      d.supply["blue-2"] = 0;
    });
    const p = prompt({
      kind: "chooseSupplyChip",
      filter: { values: [2] },
      optional: false,
    }) as Prompt & {
      kind: "chooseSupplyChip";
    };
    const kinds = supplyChoices(s, p);
    expect(kinds.every((k) => k.value === 2)).toBe(true);
    expect(kinds.some((k) => k.color === "blue")).toBe(false);
    expect(supplyChoices(s, { ...p, data: { kinds: [{ color: "red", value: 2 }] } })).toEqual([
      { color: "red", value: 2 },
    ]);
  });

  it("fromDescriptor builds each action type", () => {
    expect(fromDescriptor(P, { type: "commit", payloads: [] })).toEqual({
      type: "commit",
      player: P,
      payload: null,
    });
    const p = prompt({ kind: "confirm" });
    expect(fromDescriptor(P, { type: "answerPrompt", prompt: p }, true)).toEqual({
      type: "answerPrompt",
      player: P,
      prompt: "p1",
      answer: true,
    });
    expect(fromDescriptor(P, { type: "answerPrompt", prompt: p })).toMatchObject({ answer: null });
    expect(fromDescriptor(P, step("x"), 1)).toEqual({
      type: "step",
      player: P,
      name: "x",
      payload: 1,
    });
  });
});
