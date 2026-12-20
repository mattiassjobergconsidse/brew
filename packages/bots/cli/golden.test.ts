/** PLAN.md Phase 15: every recorded base game replays exactly as recorded. */
import { describe, expect, it } from "vitest";
import { checkGolden, goldenConfigs, recordGolden } from "../src/index";
import { formatGolden, readGoldenGames } from "./golden";

const games = readGoldenGames();

describe("golden replays", () => {
  it("the recorded set is complete (2–4 players × four variants)", () => {
    expect(games.map((g) => g.name)).toEqual(
      goldenConfigs()
        .map((c) => c.name)
        .sort(),
    );
    for (const g of games) {
      expect(g.summary.status, g.name).toBe("finished");
      expect(g.packs, g.name).toEqual(["base"]);
    }
  });

  it.each(games.map((g) => [g.name, g] as const))("%s replays unchanged", (_name, game) => {
    expect(checkGolden(game)).toEqual([]);
  });

  it("notices a change", () => {
    const [game] = games;
    if (!game) throw new Error("no golden games");
    expect(checkGolden({ ...game, summary: { ...game.summary, round: 1 } })[0]).toMatch(
      /the result changed/,
    );
    expect(checkGolden({ ...game, fingerprints: { ...game.fingerprints, state: "x" } })).toEqual([
      `${game.name}: the final game state changed`,
    ]);
    expect(checkGolden({ ...game, seed: "another seed" }).length).toBeGreaterThan(0);
    expect(checkGolden({ ...game, log: game.log.slice(0, -5) }).length).toBeGreaterThan(0);
  });

  it("recording is deterministic and the file format round-trips", () => {
    const first = goldenConfigs()[0];
    if (!first) throw new Error("no configs");
    const again = recordGolden(first.name, first.config);
    const stored = games.find((g) => g.name === first.name);
    expect(JSON.parse(formatGolden(again))).toEqual(stored);
  });
});
