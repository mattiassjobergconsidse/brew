/**
 * Phase 11b: a TV joins with its own link, takes no seat, follows the game
 * live and never gets anything to click or anything secret.
 */
import { expect, test } from "@playwright/test";

test("a TV follows the game without a seat", async ({ context }) => {
  const a = await context.newPage();
  await a.goto("./#/?net=tabs");
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByLabel("Ditt namn").fill("Ada");
  await a.getByRole("button", { name: /Röd/ }).click();
  await a.getByRole("button", { name: "Skapa spel" }).click();
  const link = await a.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  await a.getByRole("button", { name: "Visa spelet på en TV" }).click();
  const tvLink = await a.getByRole("button", { name: "Kopiera TV-länk" }).getAttribute("data-link");
  expect(tvLink).toContain("#/table?");

  const tv = await context.newPage();
  await tv.goto(tvLink as string);
  await expect(tv.getByText("Väntar på att spelet startar")).toBeVisible();
  await expect(tv.getByText("Skanna för att gå med som spelare")).toBeVisible();
  // The host sees the TV, and it takes no seat.
  await expect(a.getByTestId("watchers")).toHaveText("En TV visar spelet");
  await expect(a.getByRole("heading", { name: "Spelare (1 av 4)" })).toBeVisible();

  const b = await context.newPage();
  await b.goto(link as string);
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(tv.getByText("Bo")).toBeVisible();
  await b.getByRole("button", { name: "Jag är redo" }).click();
  await a.getByRole("button", { name: "Starta spelet" }).click();

  await expect(tv.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await expect(tv.getByTestId("tv-player")).toHaveCount(2);
  const close = tv.getByRole("button", { name: "Till grytan!" });
  if (await close.isVisible()) await close.click();
  // The TV has nothing to play with.
  await expect(tv.getByTestId("draw")).toHaveCount(0);
  await expect(tv.getByTestId("prompt")).toHaveCount(0);

  // Answer any fortune prompts, then Ada draws: the TV shows the chip.
  for (let i = 0; i < 6; i++)
    for (const p of [a, b]) {
      const go = p.getByRole("button", { name: "Till grytan!" });
      if (await go.isVisible()) await go.click();
      const prompt = p.getByTestId("prompt");
      if (await prompt.isVisible()) await prompt.getByRole("button").first().click();
    }
  await expect(a.getByTestId("draw")).toBeEnabled();
  await a.getByTestId("draw").click();
  await expect
    .poll(
      async () =>
        (
          (await tv
            .getByRole("img", { name: "Adas kittel", exact: false })
            .getAttribute("aria-label")) ?? ""
        )
          .split(", ")
          .filter((x) => / \d$/.test(x)).length,
    )
    .toBe(1);
  await a.getByRole("button", { name: "Stanna", exact: true }).click();
  await expect(tv.getByTestId("tv-status")).toHaveText("Bo brygger fortfarande");
});
