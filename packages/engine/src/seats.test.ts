import { describe, expect, it } from "vitest";
import { leftOf, rightOf, turnOrder } from "./seats";

const seating = { seatOrder: ["a", "b", "c", "d"], startPlayer: "c" };

describe("seats (R-SETUP-6)", () => {
  it("left is the next seat clockwise, right the previous", () => {
    expect(leftOf(seating, "a")).toBe("b");
    expect(leftOf(seating, "d")).toBe("a");
    expect(rightOf(seating, "a")).toBe("d");
    expect(rightOf(seating, "c")).toBe("b");
  });

  it("turn order starts with the start player", () => {
    expect(turnOrder(seating)).toEqual(["c", "d", "a", "b"]);
  });

  it("in a 2-player game both neighbours are the opponent", () => {
    const two = { seatOrder: ["a", "b"], startPlayer: "a" };
    expect(leftOf(two, "a")).toBe("b");
    expect(rightOf(two, "a")).toBe("b");
  });

  it("rejects unknown players", () => {
    expect(() => leftOf(seating, "z")).toThrow(RangeError);
    expect(() => turnOrder({ ...seating, startPlayer: "z" })).toThrow(RangeError);
  });
});
