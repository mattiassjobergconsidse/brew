import { expect, test } from "@playwright/test";

test("home page renders the start screen", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle("Brygd");
  await expect(page.getByRole("heading", { level: 1, name: "Brygd" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Skapa spel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Stilgalleri" })).toBeVisible();
});

test("hash routes switch pages", async ({ page }) => {
  await page.goto("./#/gallery");
  await expect(page.getByRole("heading", { name: "Färger" })).toBeVisible();
  await page.goto("./#/join?r=ABCDEFGH01&k=ABCDEFGH01MNPQRS");
  await expect(page.getByRole("heading", { name: "Gå med i spel" })).toBeVisible();
});
