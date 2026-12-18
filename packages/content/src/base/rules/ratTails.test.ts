import { describe, expect, it } from "vitest";
import { ratTailsBetween, ratTailsForAll } from "./ratTails";

describe("R-RAT: rat tails", () => {
  it("rulebook example: scores 16, 17, 19, 20 → 2, 1, 0, leader", () => {
    expect(ratTailsForAll([16, 17, 19, 20])).toEqual([2, 1, 0, 0]);
  });

  it("no tail between 0 and 1, one between 1 and 2", () => {
    expect(ratTailsBetween(0, 1)).toBe(0);
    expect(ratTailsBetween(1, 2)).toBe(1);
    expect(ratTailsBetween(0, 5)).toBe(2);
  });

  it("all 23 tails in one full lap", () => {
    expect(ratTailsBetween(0, 50)).toBe(23);
  });

  it("wraps past 50: no tail at 50|51, pattern repeats", () => {
    expect(ratTailsBetween(50, 51)).toBe(0);
    expect(ratTailsBetween(51, 52)).toBe(1);
    expect(ratTailsBetween(48, 52)).toBe(2);
    expect(ratTailsBetween(66, 70)).toBe(ratTailsBetween(16, 20));
    expect(ratTailsBetween(0, 100)).toBe(46);
  });

  it("leaders get none; ties for the lead all get none", () => {
    expect(ratTailsForAll([30, 30, 10])).toEqual([0, 0, ratTailsBetween(10, 30)]);
  });

  it("F03 rat invasion doubles every player's tails", () => {
    expect(ratTailsForAll([16, 17, 19, 20], 2)).toEqual([4, 2, 0, 0]);
  });

  it("is zero when the score is not behind", () => {
    expect(ratTailsBetween(20, 20)).toBe(0);
    expect(ratTailsBetween(25, 20)).toBe(0);
  });

  it("rejects invalid scores", () => {
    expect(() => ratTailsBetween(-1, 5)).toThrow(RangeError);
  });
});
