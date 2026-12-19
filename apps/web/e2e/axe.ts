/** Axe-core (WCAG 2 A/AA) on the current page; fails with every violation listed. */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function scan(page: Page, what: string): Promise<void> {
  // Let entry animations (fades) finish so colours are measured as shown.
  await page.waitForTimeout(700);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const problems = result.violations.map(
    (v) =>
      `${what}: ${v.id} (${v.impact}) ${v.help} → ${v.nodes
        .slice(0, 3)
        .map(
          (n) =>
            `${n.target.join(" ")} [${(n.failureSummary ?? "").replace(/\s+/g, " ").slice(0, 200)}]`,
        )
        .join(" | ")}`,
  );
  expect(problems, problems.join("\n")).toEqual([]);
}
