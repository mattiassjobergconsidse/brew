import { describe, expect, it } from "vitest";
import { NET_PROTOCOL_VERSION } from "./index";

describe("@brew/net placeholder", () => {
  it("speaks the current protocol", () => {
    expect(NET_PROTOCOL_VERSION).toBe(1);
  });
});
