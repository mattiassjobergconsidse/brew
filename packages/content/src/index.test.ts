import { describe, expect, it } from "vitest";
import { BASE_PACK_ID } from "./index";

describe("@brew/content placeholder", () => {
  it("names the base pack", () => {
    expect(BASE_PACK_ID).toBe("base");
  });
});
