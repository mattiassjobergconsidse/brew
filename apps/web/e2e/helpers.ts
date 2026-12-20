/**
 * Shared steps for the browser tests (PLAN.md Phase 14): make a room, join it,
 * start, and a "UI bot" that plays a tab only through what's on screen
 * (buttons it can see and press), never through the engine.
 *
 * All tabs live in one browser context: the test transport is
 * BroadcastChannel (`net=tabs`), which only reaches tabs of the same browser
 * profile, so each "client" is its own tab with its own player token.
 */
import { type BrowserContext, expect, type Page } from "@playwright/test";

export const COLORS = [/Röd/, /Blå/, /Grön/, /Gul/] as const;

/** The host creates a room in a new tab; returns the tab and the join link. */
export async function createRoom(
  context: BrowserContext,
  name = "Ada",
  color: RegExp = /Röd/,
): Promise<{ host: Page; link: string }> {
  const host = await context.newPage();
  await host.goto("./#/?net=tabs");
  await host.getByRole("button", { name: "Skapa spel" }).click();
  await host.getByLabel("Ditt namn").fill(name);
  await host.getByRole("button", { name: color }).click();
  await host.getByRole("button", { name: "Skapa spel" }).click();
  const link = await host.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  return { host, link: link as string };
}

/** A player joins through the link in a new tab (and gets ready). */
export async function join(
  context: BrowserContext,
  link: string,
  name: string,
  color: RegExp,
  ready = true,
): Promise<Page> {
  const page = await context.newPage();
  await page.goto(link);
  await page.getByLabel("Ditt namn").fill(name);
  await page.getByRole("button", { name: color }).click();
  await page.getByRole("button", { name: "Gå med" }).click();
  if (ready) await page.getByRole("button", { name: "Jag är redo" }).click();
  return page;
}

export const NAMES = ["Ada", "Bo", "Cyrillia", "Di"] as const;

/** A room with `players` tabs (the host first), started. */
export async function startGame(
  context: BrowserContext,
  { players = 2, lockstep = false }: { players?: number; lockstep?: boolean } = {},
): Promise<Page[]> {
  const { host, link } = await createRoom(context, NAMES[0], COLORS[0]);
  const pages = [host];
  for (let i = 1; i < players; i++)
    pages.push(await join(context, link, NAMES[i] as string, COLORS[i] as RegExp, false));
  await expect(host.getByRole("heading", { name: `Spelare (${players} av 4)` })).toBeVisible();
  if (lockstep) {
    await host.getByText("Husregler").click();
    await host
      .getByRole("combobox", { name: "Rör i grytan i alla rundor" })
      .selectOption({ label: "På" });
  }
  for (const p of pages.slice(1)) await p.getByRole("button", { name: "Jag är redo" }).click();
  await host.getByRole("button", { name: "Starta spelet" }).click();
  for (const p of pages)
    await expect(p.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  return pages;
}

export const drawButton = (p: Page) => p.getByTestId("draw");
export const stopButton = (p: Page) => p.getByRole("button", { name: "Stanna", exact: true });

/** Close the round-start banner if it's open. */
export async function closeBanner(page: Page): Promise<void> {
  const go = page.getByRole("button", { name: "Till grytan!" });
  if (await go.isVisible()) await go.click();
}

/** Answer open prompts (fortune card, book effect) with their first choice, in every tab. */
export async function answerPrompts(...pages: Page[]): Promise<void> {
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

/** Chips in a cauldron, counted from its spoken label ("Adas kittel, Smällbär 1, …"). */
export async function chipCount(page: Page, name: string): Promise<number> {
  const label = await page
    .getByRole("img", { name: `${name}s kittel`, exact: false })
    .first()
    .getAttribute("aria-label");
  return (label ?? "").split(", ").filter((part) => / \d$/.test(part)).length;
}

/** A small seeded random generator (mulberry32), so a failing run can be replayed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type BotStyle = "greedy" | "careful";

export interface BotLog {
  /** Which panels the bot has seen and used. */
  readonly seen: Set<string>;
}

/**
 * One move for a tab, from what's on screen, if it has one. "greedy" draws
 * until the pot explodes (so the exploded choice is always tested); "careful"
 * stops after 2–5 chips. Shop: a random affordable chip (sometimes two),
 * else "buy nothing". Rubies: sometimes the droplet, then done. Returns false
 * when the tab has nothing to do right now.
 */
export async function botMove(
  page: Page,
  name: string,
  style: BotStyle,
  random: () => number,
  log: BotLog,
): Promise<boolean> {
  const visible = (id: string) => page.getByTestId(id).isVisible();
  const go = page.getByRole("button", { name: "Till grytan!" });
  if (await go.isVisible()) return go.click().then(() => true);
  if (await visible("prompt")) {
    log.seen.add("prompt");
    const buttons = page.getByTestId("prompt").getByRole("button");
    const n = await buttons.count();
    return buttons
      .nth(Math.floor(random() * n))
      .click()
      .then(() => true);
  }
  const draw = drawButton(page);
  if ((await draw.count()) > 0 && (await draw.isEnabled())) {
    const placed = await chipCount(page, name);
    const limit = style === "greedy" ? 99 : 2 + Math.floor(random() * 4);
    if (placed < limit) return draw.click().then(() => true);
    return stopButton(page)
      .click()
      .then(() => true);
  }
  if (await visible("explode-choice")) {
    log.seen.add("explode-choice");
    const buttons = page.getByTestId("explode-choice").getByRole("button");
    return buttons
      .nth(random() < 0.5 ? 0 : 1)
      .click()
      .then(() => true);
  }
  if (await visible("shop")) {
    log.seen.add("shop");
    const shop = page.getByTestId("shop");
    const items = shop.locator("button[aria-pressed]:not([disabled])");
    const n = await items.count();
    if (n > 0) {
      await items.nth(Math.floor(random() * n)).click();
      const more = shop.locator('button[aria-pressed="false"]:not([disabled])');
      const m = await more.count();
      if (m > 0 && random() < 0.4) await more.nth(Math.floor(random() * m)).click();
    }
    const buy = shop.getByRole("button", { name: "Köp", exact: true });
    if (await buy.isEnabled()) {
      log.seen.add("bought");
      return buy.click().then(() => true);
    }
    return shop
      .getByRole("button", { name: "Köp inget" })
      .click()
      .then(() => true);
  }
  if (await visible("rubies")) {
    log.seen.add("rubies");
    const rubies = page.getByTestId("rubies");
    const droplet = rubies.getByRole("button", { name: /Flytta droppen/ });
    if ((await droplet.count()) > 0 && random() < 0.5) return droplet.click().then(() => true);
    return rubies
      .getByRole("button", { name: "Klar" })
      .click()
      .then(() => true);
  }
  for (const [id, label] of [
    ["red-decisions", "Spara resten"],
    ["extra-ingredient", "Avstå"],
  ] as const) {
    if (await visible(id))
      return page
        .getByTestId(id)
        .getByRole("button", { name: label })
        .click()
        .then(() => true);
  }
  if (await visible("other-step"))
    return page
      .getByTestId("other-step")
      .getByRole("button")
      .first()
      .click()
      .then(() => true);
  return false;
}

/** Let the bots play every tab until all show the end screen. */
export async function playToEnd(
  players: readonly { page: Page; name: string; style: BotStyle }[],
  seed: number,
  log: BotLog,
  maxMoves = 4000,
): Promise<void> {
  const random = rng(seed);
  for (let i = 0; i < maxMoves; i++) {
    let done = true;
    for (const p of players)
      if (!(await p.page.getByTestId("end-screen").isVisible())) done = false;
    if (done) return;
    let moved = false;
    for (const p of players) {
      if (await p.page.getByTestId("evaluation").isVisible()) log.seen.add("evaluation");
      if (await botMove(p.page, p.name, p.style, random, log)) moved = true;
    }
    if (!moved) await players[0]?.page.waitForTimeout(120);
  }
  throw new Error(`no end screen after ${maxMoves} rounds of moves (seed ${seed})`);
}

/**
 * Panels inside a scrolling sheet that are cut off (squeezed shorter than
 * their content) instead of the sheet scrolling. `dialog` is the dialog's
 * accessible name; the sheet is its first child.
 */
export async function clippedPanels(page: Page, dialog: string): Promise<string[]> {
  const sheet = page.getByRole("dialog", { name: dialog }).locator(":scope > *").first();
  await expect(sheet).toBeVisible();
  interface Box {
    readonly scrollHeight: number;
    readonly clientHeight: number;
    readonly textContent: string | null;
  }
  return sheet.evaluate((s: { readonly children: ArrayLike<Box> }) =>
    Array.from(s.children)
      .filter((c) => c.scrollHeight > c.clientHeight + 1)
      .map((c) => (c.textContent ?? "").slice(0, 40)),
  );
}
