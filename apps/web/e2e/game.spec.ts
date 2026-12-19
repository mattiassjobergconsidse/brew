/**
 * Phase 10: a brewing round in two tabs over BroadcastChannel (`net=tabs`),
 * free and "stir the pot" (lockstep). The room's seed decides the draws and
 * the fortune card, so the test answers whatever comes up generically.
 */
import { type BrowserContext, expect, type Page, test } from "@playwright/test";

async function startGame(context: BrowserContext, lockstep: boolean): Promise<[Page, Page]> {
  const a = await context.newPage();
  await a.goto("./#/?net=tabs");
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByLabel("Ditt namn").fill("Ada");
  await a.getByRole("button", { name: /Röd/ }).click();
  await a.getByRole("button", { name: "Skapa spel" }).click();
  const link = await a.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  const b = await context.newPage();
  await b.goto(link as string);
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(a.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  if (lockstep) {
    await a.getByText("Husregler").click();
    await a
      .getByRole("combobox", { name: "Rör i grytan i alla rundor" })
      .selectOption({ label: "På" });
  }
  await b.getByRole("button", { name: "Jag är redo" }).click();
  await a.getByRole("button", { name: "Starta spelet" }).click();
  for (const p of [a, b])
    await expect(p.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  return [a, b];
}

/** Answer open prompts (fortune card, book effect) with their first choice, in every tab. */
async function answerPrompts(...pages: Page[]): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await pages[0]?.waitForTimeout(300);
    for (const page of pages) {
      const prompt = page.getByTestId("prompt");
      for (let i = 0; i < 5 && (await prompt.isVisible()); i++) {
        await prompt.getByRole("button").first().click();
        await page.waitForTimeout(200);
      }
    }
  }
}

const drawButton = (p: Page) => p.getByTestId("draw");
const stopButton = (p: Page) => p.getByRole("button", { name: "Stanna", exact: true });

/** Chips in a cauldron, counted from its spoken label ("Adas kittel, Smällbär 1, …"). */
async function chipCount(page: Page, name: string): Promise<number> {
  const label = await page
    .getByRole("img", { name: `${name}s kittel`, exact: false })
    .first()
    .getAttribute("aria-label");
  return (label ?? "").split(", ").filter((part) => / \d$/.test(part)).length;
}

test("free brewing: both players draw and stop, then the round moves on", async ({ context }) => {
  const [a, b] = await startGame(context, false);
  await answerPrompts(a, b);
  for (const p of [a, b]) await expect(drawButton(p)).toBeEnabled();
  await drawButton(a).click();
  await expect.poll(() => chipCount(a, "Ada")).toBeGreaterThan(0);
  // Bo sees Ada's chip live in the opponent strip's mini cauldron.
  await expect.poll(() => chipCount(b, "Ada")).toBeGreaterThan(0);

  await stopButton(a).click();
  await expect(a.getByText("Bo brygger fortfarande")).toBeVisible();
  await expect(b.getByText("Klar", { exact: true })).toBeVisible();

  await drawButton(b).click();
  await expect.poll(() => chipCount(b, "Bo")).toBeGreaterThan(0);
  await stopButton(b).click();

  // Brewing is over: the generic evaluation panel or a waiting line follows.
  for (const p of [a, b]) {
    await expect(drawButton(p)).toHaveCount(0);
  }
});

test("stir the pot: commits are hidden until everyone has chosen", async ({ context }) => {
  const [a, b] = await startGame(context, true);
  await answerPrompts(a, b);
  for (const p of [a, b])
    await expect(p.getByRole("heading", { name: "Rör i grytan!" })).toBeVisible();
  await drawButton(a).click();
  await expect(a.getByText("Du valde att dra.")).toBeVisible();
  await expect(b.getByText("1 av 2 har valt")).toBeVisible();
  await expect(b.getByText("Har valt", { exact: true })).toBeVisible();
  // Nothing is revealed yet.
  expect(await chipCount(b, "Ada")).toBe(0);

  await drawButton(b).click();
  // Simultaneous reveal: both chips appear in both tabs.
  for (const p of [a, b]) {
    await expect.poll(() => chipCount(p, "Ada")).toBe(1);
    await expect.poll(() => chipCount(p, "Bo")).toBe(1);
  }
  await answerPrompts(a, b);
  for (const p of [a, b]) await stopButton(p).click();
  for (const p of [a, b]) await expect(drawButton(p)).toHaveCount(0);
});
