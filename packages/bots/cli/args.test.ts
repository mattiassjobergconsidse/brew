import { describe, expect, it } from "vitest";
import { BOT_KINDS } from "../src/index";
import { parseArgs, USAGE } from "./args";

describe("pnpm sim options", () => {
  it("has sensible defaults", () => {
    expect(parseArgs([])).toEqual({
      games: 1000,
      seed: "sim",
      check: true,
      fuzz: 0,
      houseRules: "default",
      bots: [...BOT_KINDS],
      players: [2, 3, 4],
      budget: false,
      help: false,
    });
  });

  it("reads every option (and ignores a bare --)", () => {
    expect(
      parseArgs([
        "--",
        "--games",
        "10000",
        "--seed",
        "x",
        "--no-check",
        "--fuzz",
        "0.25",
        "--house-rules",
        "random",
        "--bots",
        "bold,random",
        "--players",
        "2,4",
        "--budget",
        "-h",
      ]),
    ).toEqual({
      games: 10000,
      seed: "x",
      check: false,
      fuzz: 0.25,
      houseRules: "random",
      bots: ["bold", "random"],
      players: [2, 4],
      budget: true,
      help: true,
    });
    expect(parseArgs(["--help"]).help).toBe(true);
  });

  it("rejects bad values with a readable message", () => {
    expect(() => parseArgs(["--games"])).toThrow("--games needs a value");
    expect(() => parseArgs(["--games", "0"])).toThrow("positive integer");
    expect(() => parseArgs(["--games", "1.5"])).toThrow("positive integer");
    expect(() => parseArgs(["--fuzz", "2"])).toThrow("between 0 and 1");
    expect(() => parseArgs(["--fuzz", "x"])).toThrow("between 0 and 1");
    expect(() => parseArgs(["--house-rules", "wild"])).toThrow('"default" or "random"');
    expect(() => parseArgs(["--bots", "genius"])).toThrow('unknown bot "genius"');
    expect(() => parseArgs(["--players", "5"])).toThrow("2, 3 and/or 4");
    expect(() => parseArgs(["--fast"])).toThrow("unknown option --fast");
  });

  it("documents every option", () => {
    for (const flag of [
      "--games",
      "--seed",
      "--no-check",
      "--fuzz",
      "--house-rules",
      "--bots",
      "--players",
      "--help",
    ])
      expect(USAGE).toContain(flag);
  });
});
