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
