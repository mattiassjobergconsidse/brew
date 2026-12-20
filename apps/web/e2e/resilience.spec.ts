/**
 * Phase 14: when things go wrong — a client on another version, a player's
 * tab reloading mid-game, the host's tab reloading mid-game.
 */
import { expect, type Page, test } from "@playwright/test";
import { answerPrompts, chipCount, createRoom, drawButton, startGame, stopButton } from "./helpers";

test("a client on another version is turned away with a clear message", async ({ context }) => {
  const { host, link } = await createRoom(context);
  const old = await context.newPage();
  // Only the test transport lets a link pretend to be another build.
  await old.goto(`${link}&build=old-build`);
  await old.getByLabel("Ditt namn").fill("Bo");
  await old.getByRole("button", { name: "Gå med" }).click();
  await expect(
    old.getByText("Värden kör en annan version av spelet. Ladda om sidan."),
  ).toBeVisible();
  // Nobody joined.
  await expect(host.getByRole("heading", { name: "Spelare (1 av 4)" })).toBeVisible();
});

test("a player's tab reloads mid-game and carries on in the same seat", async ({ context }) => {
  const [a, b] = (await startGame(context)) as [Page, Page];
  await answerPrompts(a, b);
  await drawButton(b).click();
  await expect.poll(() => chipCount(b, "Bo")).toBe(1);

  await b.reload();
  await expect(b.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await expect.poll(() => chipCount(b, "Bo")).toBe(1);
  // Still Bo, still brewing: draw again and Ada sees it.
  await answerPrompts(b);
  await expect(drawButton(b)).toBeEnabled();
  await drawButton(b).click();
  await expect.poll(() => chipCount(a, "Bo")).toBe(2);
});

test("the host's tab reloads mid-game: the game is restored and everyone carries on", async ({
  context,
}) => {
  const [a, b] = (await startGame(context)) as [Page, Page];
  await answerPrompts(a, b);
  await drawButton(a).click();
  await drawButton(b).click();
  await expect.poll(() => chipCount(a, "Ada")).toBe(1);
  await expect.poll(() => chipCount(b, "Bo")).toBe(1);

  await a.reload();
  // Restored from the saved game on this device: same round, same chips.
  await expect(a.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await expect.poll(() => chipCount(a, "Ada")).toBe(1);
  await expect.poll(() => chipCount(a, "Bo")).toBe(1);
  await answerPrompts(a, b);
  // Bo reconnects by himself and both keep playing.
  await expect(drawButton(b)).toBeEnabled({ timeout: 20_000 });
  await drawButton(b).click();
  await expect.poll(() => chipCount(a, "Bo"), { timeout: 20_000 }).toBe(2);
  await stopButton(a).click();
  await expect(b.getByText("Klar", { exact: true })).toBeVisible();
});

test("the host's phone is put away (page frozen) and comes back: the game carries on", async ({
  context,
}) => {
  const [a, b] = (await startGame(context)) as [Page, Page];
  await answerPrompts(a, b);
  await drawButton(a).click();
  await expect.poll(() => chipCount(b, "Ada")).toBe(1);

  // What Android does to a hidden tab: it freezes it, so no code runs. (The
  // lifecycle API only freezes background tabs; pausing the page's scripts in
  // the debugger has the same effect here.)
  const cdp = await context.newCDPSession(a);
  await cdp.send("Debugger.enable");
  await cdp.send("Debugger.pause");
  // Bo plays on meanwhile; his draw waits for the host.
  await drawButton(b).click();
  await b.waitForTimeout(8000);
  // Proof the host really was frozen: nobody has handled Bo's draw yet.
  expect(await chipCount(b, "Bo")).toBe(0);

  await cdp.send("Debugger.resume");
  await a.bringToFront();
  // Bo's draw is handled once the host is back, and both keep playing.
  await expect.poll(() => chipCount(a, "Bo"), { timeout: 20_000 }).toBe(1);
  await expect.poll(() => chipCount(b, "Bo"), { timeout: 20_000 }).toBe(1);
  await answerPrompts(a, b);
  await drawButton(a).click();
  await expect.poll(() => chipCount(b, "Ada"), { timeout: 20_000 }).toBe(2);
});

test("@long the host's phone disappears: the next player's phone takes over and the game goes on", async ({
  context,
}) => {
  test.setTimeout(120_000);
  const [a, b, c] = (await startGame(context, { players: 3 })) as [Page, Page, Page];
  await answerPrompts(a, b, c);
  await drawButton(b).click();
  await drawButton(c).click();
  await expect.poll(() => chipCount(c, "Bo")).toBe(1);
  // Give the host time to send Bo (the successor) its latest backup.
  await a.waitForTimeout(2500);

  await a.close();
  // A closed tab says no goodbye: the players notice within the 12 s silence limit.
  for (const p of [b, c])
    await expect(p.getByText("Tappade kontakten – försöker igen …")).toBeVisible({
      timeout: 20_000,
    });
  // About 20 s later Bo's phone is the host; it says so, and keeps the game.
  await expect(b.getByText(/din telefon har tagit över som värd/)).toBeVisible({ timeout: 40_000 });
  expect(b.url()).toContain("#/host?");
  await expect.poll(() => chipCount(b, "Bo")).toBe(1);
  await expect.poll(() => chipCount(b, "Cyrillia")).toBe(1);
  // Cyrillia reconnects to Bo by herself, in her seat, and both play on.
  await expect(c.getByText("Tappade kontakten – försöker igen …")).toHaveCount(0, {
    timeout: 30_000,
  });
  await answerPrompts(b, c);
  await drawButton(c).click();
  await expect.poll(() => chipCount(b, "Cyrillia"), { timeout: 20_000 }).toBe(2);
  await drawButton(b).click();
  await expect.poll(() => chipCount(c, "Bo"), { timeout: 20_000 }).toBe(2);
});
