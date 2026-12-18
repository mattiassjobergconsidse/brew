/**
 * Phase 6 acceptance, CI size: seeded games with mixed bots, random book sets,
 * 2–4 players, both board sides and lockstep on/off, with every §5.5 invariant
 * checked after every action and junk actions fuzzed in between. The full
 * 10,000-game run is `pnpm sim --games 10000` (see docs/PROGRESS.md).
 */
import { TOPIC } from "@brew/content";
import { HOUSE_RULES_META, type HouseRuleKey } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { formatReport, percentile } from "./report";
import { BOT_KINDS, createBot, gameConfig, randomHouseRules, runGame, runSimulation } from "./sim";
import { botRng } from "./types";

describe("simulation acceptance (CI size)", () => {
  it("standard rules: 60 games, every invariant holds, every game finishes", () => {
    const report = runSimulation({ games: 60, seed: "ci-standard" });
    expect(report.violations).toEqual([]);
    expect(report.finished).toBe(60);
    // Every bot kind played, and the heuristic bots beat the random one.
    for (const kind of BOT_KINDS) expect(report.byBot[kind]?.seats ?? 0).toBeGreaterThan(0);
    const winRate = (k: string) => (report.byBot[k]?.wins ?? 0) / (report.byBot[k]?.seats ?? 1);
    expect(winRate("heuristic")).toBeGreaterThan(winRate("random"));
    expect(report.explosions).toBeGreaterThan(0);
  }, 120_000);

  it("random house rules with 20 % junk actions: no throw, no corruption", () => {
    const report = runSimulation({
      games: 40,
      seed: "ci-fuzz",
      houseRules: "random",
      fuzzRate: 0.2,
    });
    expect(report.violations).toEqual([]);
    expect(report.finished).toBe(40);
    expect(report.fuzz.sent).toBeGreaterThan(1000);
    // Some junk is legal by chance (e.g. a valid answer to the open prompt) and is applied.
    expect(report.fuzz.accepted).toBeGreaterThan(0);
    expect(report.fuzz.accepted).toBeLessThan(report.fuzz.sent);
  }, 120_000);

  it("the heuristic bots meet every kind of decision (all book sets, random rules)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 48; i++) {
      const base = gameConfig("topics", i, { houseRules: "random", bots: ["heuristic", "bold"] });
      const set = ((i % 4) + 1) as 1 | 2 | 3 | 4;
      const books = { green: set, blue: set, red: set, yellow: set, purple: set };
      const run = runGame(
        { ...base, setup: { ...base.setup, options: { ...base.setup.options, books } } },
        { checkReplay: false },
      );
      expect(run.violations).toEqual([]);
      for (const topic of Object.keys(run.prompts)) seen.add(topic);
    }
    const expected = [
      ...(Object.values(TOPIC).filter((t) => typeof t === "string") as string[]),
      "droplet/target",
      "F01-lucky-deal/upgrade",
      "F02-choose-carefully/choice",
      "F05-rats-blessing/choice",
      "F06-hard-choice/choice",
      "F07-good-start/forgo",
      "F18-in-good-time/choice",
      "F23-explosion-gift/chip",
      "F24-fair-trade/chip",
    ];
    expect(expected.filter((t) => !seen.has(t))).toEqual([]);
  }, 120_000);
});

describe("runGame", () => {
  const config = gameConfig("det", 3);

  it("is deterministic from the config", () => {
    const a = runGame(config);
    const b = runGame(config);
    expect(a.log).toEqual(b.log);
    expect(a.state).toEqual(b.state);
    expect(a.result).toEqual(b.result);
    expect(runGame(gameConfig("det", 4)).log).not.toEqual(a.log);
  });

  it("reports a result, pots and prompts for a finished game", () => {
    const run = runGame(config);
    expect(run.finished).toBe(true);
    expect(run.result.map((r) => r.player).sort()).toEqual([...run.state.seatOrder].sort());
    expect(run.pots).toBe(config.setup.players.length * 9);
    expect(run.applyMs).toEqual([]);
    expect(run.gameMs).toBe(0);
  });

  it("times applyAction with a clock", () => {
    let t = 0;
    const run = runGame(config, { checkInvariants: false, checkReplay: false, now: () => ++t });
    expect(run.applyMs.length).toBe(run.log.length);
    expect(run.applyMs.every((ms) => ms === 1)).toBe(true);
    expect(run.gameMs).toBeGreaterThan(0);
  });

  it("flags a game that doesn't finish in time", () => {
    const run = runGame(config, { maxActions: 10 });
    expect(run.finished).toBe(false);
    expect(run.result).toEqual([]);
    expect(run.violations.map((v) => v.message)).toEqual(["unfinished after 10 actions"]);
  });

  it("flags a bot that breaks the rules, and one that gives up", () => {
    const cheat = runGame(config, {
      createBot: (kind, seed) => {
        const bot = createBot(kind, seed);
        return {
          name: "cheat",
          decide: (input) =>
            input.state.round === 2
              ? { type: "step", player: input.player, name: "win" }
              : bot.decide(input),
        };
      },
    });
    expect(cheat.finished).toBe(false);
    expect(cheat.violations).toHaveLength(1);
    expect(cheat.violations[0]?.message).toMatch(
      /bot cheat made an illegal move .*"win".*: [A-Z_]+ /,
    );

    const quitter = runGame(config, {
      createBot: () => ({ name: "quitter", decide: () => null }),
    });
    expect(quitter.violations.map((v) => v.message)).toEqual(["bot quitter gave no action"]);
  });

  it("flags an engine that throws, and an unknown error code", () => {
    // A bot that sends an action the engine can't handle stands in for an engine bug.
    const thrower = runGame(config, {
      createBot: () => ({
        name: "thrower",
        decide: (input) =>
          ({
            type: "commit",
            player: input.player,
            get payload(): never {
              throw new Error("boom");
            },
          }) as never,
      }),
    });
    expect(thrower.violations[0]?.message).toMatch(/applyAction threw on a bot action .*boom/);
  });

  it("falls back to the heuristic bot for a missing bot kind", () => {
    expect(runGame({ ...config, bots: [] }).violations).toEqual([]);
  });
});

describe("game configs", () => {
  it("are deterministic per seed and index and respect the options", () => {
    expect(gameConfig("s", 1)).toEqual(gameConfig("s", 1));
    expect(gameConfig("s", 1)).not.toEqual(gameConfig("s", 2));
    const configs = Array.from({ length: 40 }, (_, i) =>
      gameConfig("s", i, { playerCounts: [3], bots: ["bold"] }),
    );
    for (const c of configs) {
      expect(c.setup.players).toHaveLength(3);
      expect(c.bots).toEqual(["bold", "bold", "bold"]);
      expect(Object.keys(c.setup.options?.houseRules ?? {})).toEqual(["lockstepRounds1to8"]);
    }
    const sides = new Set(configs.map((c) => c.setup.options?.boardSide));
    expect(sides).toEqual(new Set(["standard", "testTubes"]));
    const sets = new Set(configs.flatMap((c) => Object.values(c.setup.options?.books ?? {})));
    expect(sets).toEqual(new Set([1, 2, 3, 4]));
  });

  it("random house rules give a valid value for every rule", () => {
    const rng = botRng("rules");
    const values = new Map<string, Set<unknown>>();
    for (let i = 0; i < 60; i++) {
      const rules = randomHouseRules(rng);
      for (const [key, value] of Object.entries(rules)) {
        const shape = HOUSE_RULES_META[key as HouseRuleKey].shape;
        if (shape.kind === "boolean") expect(typeof value).toBe("boolean");
        else if (shape.kind === "enum") expect(shape.values).toContain(value);
        else expect(value === "unlimited" || (value as number) >= shape.min).toBe(true);
        values.set(
          key,
          (values.get(key) ?? new Set()).add(typeof value === "number" ? "n" : value),
        );
      }
    }
    expect([...values.keys()].sort()).toEqual(Object.keys(HOUSE_RULES_META).sort());
    // Every rule took more than one value.
    for (const seen of values.values()) expect(seen.size).toBeGreaterThan(1);
  });
});

describe("report", () => {
  it("computes percentiles by nearest rank", () => {
    expect(percentile([], 50)).toBe(0);
    expect(percentile([5], 99)).toBe(5);
    expect(percentile([4, 1, 3, 2], 50)).toBe(2);
    expect(percentile([4, 1, 3, 2], 100)).toBe(4);
    expect(percentile([4, 1, 3, 2], 0)).toBe(1);
  });

  it("formats a clean run and one with violations", () => {
    let t = 0;
    const report = runSimulation({ games: 3, seed: "fmt", fuzzRate: 0.1, now: () => (t += 0.5) });
    const text = formatReport(report);
    expect(text).toContain("Games: 3 (finished 3)");
    expect(text).toContain("Invariant violations: 0 ✔");
    expect(text).toMatch(/Explosion rate: \d+\.\d %/);
    expect(text).toContain("applyAction: median 0.500 ms (budget 1 ms)");
    expect(text).toMatch(/Fuzz: \d+ junk actions/);
    expect(text).toContain("Game (engine + bots): median");

    const bad = formatReport({
      ...report,
      violations: [{ seed: "x#1", action: 4, message: "boom" }],
      violationCount: 7,
      exhausted: {},
      applyMs: [],
      gameMs: [],
      fuzz: { sent: 0, accepted: 0 },
      byBot: { random: { seats: 0, wins: 0, totalScore: 0 } },
    });
    expect(bad).toContain("Invariant violations: 7 ✘ (first 1 below)");
    expect(bad).toContain("✘ x#1 @4: boom");
    expect(bad).toContain("Supply exhaustion: no chip kind ran out");
    expect(bad).toContain("random         0          –           –");
    expect(bad).not.toContain("applyAction");
    expect(bad).not.toContain("Fuzz");
  });

  it("keeps the first 50 violations and counts the rest", () => {
    const report = runSimulation({ games: 2, seed: "many", maxActions: 1 });
    expect(report.violationCount).toBe(2);
    expect(report.violations).toHaveLength(2);
    expect(report.finished).toBe(0);
    expect(report.byPlayers).toEqual({});
  });
});
