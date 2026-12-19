/** The join form: taken colours can't be picked and a taken name can't be used. */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { PlayerForm } from "./PlayerForm";

afterEach(() => setLanguage("sv"));

describe("PlayerForm", () => {
  it("disables taken colours and drops a remembered colour that's taken", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(
      <PlayerForm
        initial={{ name: "Bo", color: "yellow" }}
        submitLabel="Join"
        taken={["yellow", "red"]}
        onSubmit={() => {}}
      />,
    );
    const yellow =
      /<button[^>]*>(?:(?!<\/button>).)*Yellow(?:(?!<\/button>).)*<\/button>/.exec(html)?.[0] ?? "";
    expect(yellow).toContain('disabled=""');
    expect(yellow).toContain('aria-pressed="false"');
    expect(yellow).toContain("taken");
    const blue =
      /<button[^>]*>(?:(?!<\/button>).)*Blue(?:(?!<\/button>).)*<\/button>/.exec(html)?.[0] ?? "";
    expect(blue).not.toContain('disabled=""');
  });

  it("a taken name (any case) shows an error and blocks joining", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(
      <PlayerForm
        initial={{ name: " ada", color: null }}
        submitLabel="Join"
        takenNames={["Ada"]}
        onSubmit={() => {}}
      />,
    );
    expect(html).toContain("That name is already taken in this game.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toMatch(/<button type="submit"[^>]*disabled=""/);
  });
});
