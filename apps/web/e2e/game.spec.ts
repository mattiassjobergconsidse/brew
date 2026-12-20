/**
 * Brewing and whole games in tabs over BroadcastChannel (`net=tabs`): free
 * brewing, "stir the pot" (lockstep), and complete games played by UI bots
 * (helpers.ts). The room's seed decides the draws and fortune cards, so the
 * bots answer whatever comes up; the seed of the bots' own choices is fixed.
 * Tests tagged @long run in the desktop project only.
 */
import { expect, type Page, test } from "@playwright/test";
import { scan } from "./axe";
import {
  answerPrompts,
  type BotLog,
  botMove,
  chipCount,
  clippedPanels,
  closeBanner,
  drawButton,
  NAMES,
  playToEnd,
  rng,
  startGame,
  stopButton,
} from "./helpers";

test("free brewing: both players draw and stop, then the round moves on", async ({ context }) => {
  const [a, b] = (await startGame(context)) as [Page, Page];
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

test("the game screen fits a 360 px phone, for the start player too", async ({ context }) => {
  // One of two players is always the start player (the extra "Start" marker).
  const pages = (await startGame(context)) as [Page, Page];
  for (const p of pages) {
    await p.setViewportSize({ width: 360, height: 740 });
    await closeBanner(p);
    await expect(p.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
    await expect
      .poll(() => p.evaluate("document.documentElement.scrollWidth"))
      .toBeLessThanOrEqual(360);
  }
  // On a short phone the menu and the help sheet scroll; no panel is cut off.
  const [p] = pages;
  await p.setViewportSize({ width: 360, height: 640 });
  await p.getByRole("button", { name: "Meny" }).click();
  expect(await clippedPanels(p, "Meny")).toEqual([]);
  await p.getByRole("button", { name: "Stäng" }).first().click();
  await p.getByRole("button", { name: "Regler och ingredienser" }).click();
  expect(await clippedPanels(p, "Regler och ingredienser")).toEqual([]);
  await p.getByRole("button", { name: "Stäng" }).first().click();
  const [m0 = 0, m1 = 0] = await Promise.all(
    pages.map((p) => p.getByRole("img", { name: "Startspelare" }).count()),
  );
  expect(m0 + m1).toBe(1);
});

test("stir the pot: commits are hidden until everyone has chosen", async ({ context }) => {
  const [a, b] = (await startGame(context, { lockstep: true })) as [Page, Page];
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

test("@long a whole game in two tabs: 9 rounds, the shop, the end screen, then play again", async ({
  context,
}) => {
  test.setTimeout(300_000);
  const [a, b] = (await startGame(context)) as [Page, Page];
  const log: BotLog = { seen: new Set() };
  const random = rng(14);
  // Play until someone reaches the shop, then check it: the recipe books open
  // below it and nothing is clipped (Phase 11 fix), and axe finds no problems.
  let checked = false;
  for (let i = 0; i < 400 && !checked; i++) {
    for (const [page, name] of [
      [a, "Ada"],
      [b, "Bo"],
    ] as const) {
      if (!checked && (await page.getByTestId("shop").isVisible())) {
        await page.getByRole("button", { name: "Receptböckerna" }).click();
        const books = page.getByTestId("shop").getByTestId("recipe-book");
        await books.last().scrollIntoViewIfNeeded();
        await expect(books.last()).toBeInViewport({ ratio: 0.9 });
        const clipped = await page
          .getByTestId("shop")
          .evaluate((el) => el.scrollHeight - el.clientHeight);
        expect(clipped).toBeLessThanOrEqual(1);
        await page.getByRole("button", { name: "Receptböckerna" }).click();
        await scan(page, "shop");
        checked = true;
      }
      await botMove(page, name, "careful", random, log);
    }
  }
  expect(checked).toBe(true);
  await playToEnd(
    [
      { page: a, name: "Ada", style: "careful" },
      { page: b, name: "Bo", style: "careful" },
    ],
    41,
    log,
  );
  expect(log.seen.has("evaluation")).toBe(true);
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
  // The finished game is in this device's history (Phase 18).
  const history = await context.newPage();
  await history.goto(a.url().replace(/#.*$/, "#/history"));
  await expect(history.getByTestId("history-games").locator(":scope > li")).toHaveCount(1);
  await expect(history.getByText("Spelade")).toBeVisible();
});

test("@long four players, played by UI bots: explosions, shopping, rubies, the end", async ({
  context,
}) => {
  test.setTimeout(480_000);
  const pages = await startGame(context, { players: 4 });
  const log: BotLog = { seen: new Set() };
  // Ada is greedy (draws until her pot explodes), the others are careful.
  await playToEnd(
    pages.map((page, i) => ({
      page,
      name: NAMES[i] as string,
      style: i === 0 ? ("greedy" as const) : ("careful" as const),
    })),
    2026,
    log,
  );
  for (const panel of ["evaluation", "explode-choice", "shop", "bought", "rubies"])
    expect(log.seen.has(panel), `the bots never saw "${panel}"`).toBe(true);
  for (const p of pages) {
    await expect(p.getByTestId("end-screen")).toBeVisible();
    await expect(p.getByTestId("end-screen").getByRole("listitem")).toHaveCount(4);
  }
  // Every tab agrees on the result.
  const results = await Promise.all(
    pages.map((p) => p.getByTestId("end-screen").getByRole("list").innerText()),
  );
  for (const r of results) expect(r).toBe(results[0]);
  // Someone bought ingredients: a bag grew past the 9 starting chips.
  const counts = await pages[0]
    ?.getByRole("table", { name: "Poängtavla" })
    .first()
    .locator("tbody td:last-child")
    .allInnerTexts();
  expect(Math.max(...(counts ?? []).map(Number))).toBeGreaterThan(9);
});
