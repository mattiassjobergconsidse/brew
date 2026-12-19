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

test("the gallery renders every component without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("./#/gallery");
  await expect(page.getByRole("heading", { name: "Stilgalleri" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Korsspindel 4" }).first()).toBeVisible();
  await expect(page.getByRole("img", { name: /^Adas kittel/ })).toBeVisible();
  await expect(page.getByRole("article", { name: "Grytan stiger" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Korpskalle, bok 3" })).toBeVisible();
  expect(errors).toEqual([]);
});
