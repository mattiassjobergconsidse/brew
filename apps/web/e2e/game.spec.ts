/**
 * Phase 10: a brewing round in two tabs over BroadcastChannel (`net=tabs`),
 * free and "stir the pot" (lockstep). The room's seed decides the draws and
 * the fortune card, so the test answers whatever comes up generically.
 */
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { scan } from "./axe";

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

/** Close the round-start banner if it's open. */
async function closeBanner(page: Page): Promise<void> {
  const go = page.getByRole("button", { name: "Till grytan!" });
  if (await go.isVisible()) await go.click();
}

/** Answer open prompts (fortune card, book effect) with their first choice, in every tab. */
async function answerPrompts(...pages: Page[]): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await pages[0]?.waitForTimeout(300);
    for (const page of pages) {
      await closeBanner(page);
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

/**
 * One plain move for this tab, if it has one: close the banner, answer a
 * prompt, draw once then stop, take VP when exploded, buy the first chip it
 * can, spend no rubies. Returns false when there's nothing to do.
 */
async function plainMove(page: Page, name: string): Promise<boolean> {
  const visible = (l: ReturnType<Page["getByTestId"]>) => l.isVisible();
  const go = page.getByRole("button", { name: "Till grytan!" });
  if (await go.isVisible()) return go.click().then(() => true);
  const prompt = page.getByTestId("prompt");
  if (await visible(prompt))
    return prompt
      .getByRole("button")
      .first()
      .click()
      .then(() => true);
  const draw = drawButton(page);
  if ((await draw.count()) > 0 && (await draw.isEnabled())) {
    if ((await chipCount(page, name)) === 0) return draw.click().then(() => true);
    return stopButton(page)
      .click()
      .then(() => true);
  }
  const choice = page.getByTestId("explode-choice");
  if (await visible(choice))
    return choice
      .getByRole("button")
      .first()
      .click()
      .then(() => true);
  const shop = page.getByTestId("shop");
  if (await visible(shop)) {
    const item = shop.locator("button[aria-pressed]:not([disabled])").first();
    if ((await item.count()) > 0) await item.click();
    const buy = shop.getByRole("button", { name: "Köp", exact: true });
    if (await buy.isEnabled()) return buy.click().then(() => true);
    return shop
      .getByRole("button", { name: "Köp inget" })
      .click()
      .then(() => true);
  }
  const rubies = page.getByTestId("rubies");
  if (await visible(rubies))
    return rubies
      .getByRole("button", { name: "Klar" })
      .click()
      .then(() => true);
  for (const [id, label] of [
    ["red-decisions", "Spara resten"],
    ["extra-ingredient", "Avstå"],
  ] as const) {
    const panel = page.getByTestId(id);
    if (await visible(panel))
      return panel
        .getByRole("button", { name: label })
        .click()
        .then(() => true);
  }
  const other = page.getByTestId("other-step");
  if (await visible(other))
    return other
      .getByRole("button")
      .first()
      .click()
      .then(() => true);
  return false;
}

test("a whole game in two tabs: 9 rounds, the end screen, then play again", async ({
  context,
}, info) => {
  test.skip(info.project.name !== "desktop", "one long run is enough");
  test.setTimeout(240_000);
  const [a, b] = await startGame(context, false);
  const players: [Page, string][] = [
    [a, "Ada"],
    [b, "Bo"],
  ];
  let seenShop = false;
  let seenEvaluation = false;
  for (let i = 0; i < 1500; i++) {
    if (
      (await a.getByTestId("end-screen").isVisible()) &&
      (await b.getByTestId("end-screen").isVisible())
    )
      break;
    let moved = false;
    for (const [page, name] of players) {
      if (!seenShop && (await page.getByTestId("shop").isVisible())) {
        // The recipe books open below the shop and can be scrolled to (the panel doesn't clip them).
        await page.getByRole("button", { name: "Receptböckerna" }).click();
        const books = page.getByTestId("shop").getByTestId("recipe-book");
        await books.last().scrollIntoViewIfNeeded();
        await expect(books.last()).toBeInViewport({ ratio: 0.9 });
        // The shop panel grows with its content (nothing hidden behind its edge).
        const clipped = await page
          .getByTestId("shop")
          .evaluate((el) => el.scrollHeight - el.clientHeight);
        expect(clipped).toBeLessThanOrEqual(1);
        await page.getByRole("button", { name: "Receptböckerna" }).click();
        await scan(page, "shop");
        seenShop = true;
      }
      seenEvaluation ||= await page.getByTestId("evaluation").isVisible();
      if (await plainMove(page, name)) moved = true;
    }
    if (!moved) await a.waitForTimeout(150);
  }
  expect(seenEvaluation).toBe(true);
  expect(seenShop).toBe(true);
  for (const p of [a, b]) {
    await expect(p.getByRole("heading", { name: "Spelet är slut" })).toBeVisible();
    await expect(p.getByRole("heading", { name: "Runda 9 av 9" })).toBeVisible();
  }
  await scan(a, "end screen");
  await expect(b.getByRole("button", { name: "Spela igen" })).toHaveCount(0);
  await a.getByRole("button", { name: "Spela igen" }).click();
  // Back in the lobby with the same players; Bo has to get ready again.
  await expect(b.getByRole("button", { name: "Jag är redo" })).toBeVisible();
  await expect(a.getByRole("button", { name: "Starta spelet" })).toBeDisabled();
  await b.getByRole("button", { name: "Jag är redo" }).click();
  await a.getByRole("button", { name: "Starta spelet" }).click();
  for (const p of [a, b])
    await expect(p.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
});
