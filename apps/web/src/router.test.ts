import { describe, expect, it } from "vitest";
import { href, parseHash } from "./router";

describe("parseHash", () => {
  it("maps empty and root hashes to home", () => {
    expect(parseHash("").route).toBe("home");
    expect(parseHash("#/").route).toBe("home");
  });

  it("parses the join route with its query parameters", () => {
    const loc = parseHash("#/join?r=ABCDEFGHJK&k=c2VjcmV0");
    expect(loc.route).toBe("join");
    expect(loc.params.get("r")).toBe("ABCDEFGHJK");
    expect(loc.params.get("k")).toBe("c2VjcmV0");
  });

  it("recognises game and gallery", () => {
    expect(parseHash("#/game").route).toBe("game");
    expect(parseHash("#/gallery").route).toBe("gallery");
  });

  it("flags unknown routes", () => {
    expect(parseHash("#/nope").route).toBe("notFound");
  });

  it("builds hrefs", () => {
    expect(href("home")).toBe("#/");
    expect(href("join")).toBe("#/join");
  });
});
