/**
 * Phase 18: the host adds a computer player (they never take a seat by
 * themselves); it plays its seat on the host's device.
 */
import { expect, test } from "@playwright/test";
import { type BotLog, botMove, chipCount, createRoom, join, rng } from "./helpers";

test("a computer player fills an empty seat and plays", async ({ context }) => {
  test.setTimeout(180_000);
  const { host, link } = await createRoom(context);
  const bo = await join(context, link, "Bo", /Blå/);
  // Nobody is added automatically.
  await expect(host.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  // Only the host sees the button.
  await expect(bo.getByRole("button", { name: "Lägg till datorspelare" })).toHaveCount(0);
  await host.getByLabel("Nivå").selectOption({ label: "Medel" });
  await host.getByRole("button", { name: "Lägg till datorspelare" }).click();
  await expect(host.getByRole("heading", { name: "Spelare (3 av 4)" })).toBeVisible();
  await expect(bo.getByText("Dator · Medel")).toBeVisible();
  await host.getByRole("button", { name: "Starta spelet" }).click();
  for (const p of [host, bo])
    await expect(p.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();

  // People play with the UI bot; the computer plays by itself on the host.
  const log: BotLog = { seen: new Set() };
  const random = rng(18);
  let computerChips = 0;
  for (let i = 0; i < 600; i++) {
    computerChips = Math.max(computerChips, await chipCount(bo, "Dator 1"));
    if (await bo.getByRole("heading", { name: "Runda 2 av 9" }).isVisible()) break;
    let moved = false;
    for (const [page, name] of [
      [host, "Ada"],
      [bo, "Bo"],
    ] as const)
      if (await botMove(page, name, "careful", random, log)) moved = true;
    if (!moved) await host.waitForTimeout(200);
  }
  expect(computerChips).toBeGreaterThan(0);
  await expect(bo.getByRole("heading", { name: "Runda 2 av 9" })).toBeVisible();
});
