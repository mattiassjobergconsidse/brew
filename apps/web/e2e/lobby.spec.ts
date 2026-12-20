/**
 * Phase 8 lobby flow in one browser: two tabs talk over BroadcastChannel
 * (`net=tabs`), so no WebRTC or relays are needed. The real two-phone check
 * is manual (PLAN.md Phase 8 acceptance).
 */
import { expect, type Page, test } from "@playwright/test";

async function host(page: Page): Promise<string> {
  await page.goto("./#/?net=tabs");
  await page.getByRole("button", { name: "Skapa spel" }).click();
  await page.getByLabel("Ditt namn").fill("Ada");
  await page.getByRole("button", { name: /Röd/ }).click();
  await page.getByRole("button", { name: "Skapa spel" }).click();
  await expect(page.getByRole("heading", { name: "Skanna för att gå med" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Skanna för att gå med" })).toBeVisible();
  await expect(page.getByTestId("join-code")).toHaveText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
  const link = await page.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  expect(link).toContain("#/join?r=");
  return link as string;
}

test("host creates a room, a second tab joins, gets ready, and the host starts", async ({
  context,
}) => {
  const a = await context.newPage();
  const link = await host(a);
  await expect(a.getByRole("button", { name: "Starta spelet" })).toBeDisabled();

  const b = await context.newPage();
  await b.goto(link);
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(b.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  await expect(a.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  await expect(a.getByRole("list").getByText("Bo", { exact: true })).toBeVisible();

  // The host changes a house rule: the player sees it, read-only.
  await a.getByText("Husregler").click();
  await a
    .getByRole("combobox", { name: "Rör i grytan i alla rundor" })
    .selectOption({ label: "På" });
  await expect(b.getByText("1 ändrade")).toBeVisible();

  await b.getByRole("button", { name: "Jag är redo" }).click();
  await expect(a.getByRole("button", { name: "Starta spelet" })).toBeEnabled();
  await a.getByRole("button", { name: "Starta spelet" }).click();
  // Both tabs move on to the game table.
  await expect(a.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await expect(b.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
});

test("the host can reorder seats and the player sees the new order", async ({ context }) => {
  const a = await context.newPage();
  const link = await host(a);
  const b = await context.newPage();
  await b.goto(link);
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(b.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  await a.getByRole("button", { name: "Flytta Bo upp" }).click();
  await expect(b.locator("ol li").first()).toContainText("Bo");
});

test("start screen: language switch, invalid code, bad join link", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Create game" })).toBeVisible();
  await page.getByLabel("Game code").fill("NOPE");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("16 characters");
  await page.getByRole("button", { name: "Svenska" }).click();
  await page.goto("./#/join?r=BAD&k=x");
  await expect(page.getByText("Länken är ogiltig")).toBeVisible();
});

test("the join form greys out taken colours and names", async ({ context }) => {
  const a = await context.newPage();
  await a.goto("./#/?net=tabs");
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByLabel("Ditt namn").fill("Ada");
  await a.getByRole("button", { name: /Röd/ }).click();
  await a.getByRole("button", { name: "Skapa spel" }).click();
  const link = await a.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  const b = await context.newPage();
  await b.goto(link as string);
  await expect(b.getByRole("button", { name: /Röd/ })).toBeDisabled();
  await expect(b.getByRole("button", { name: /Blå/ })).toBeEnabled();
  await b.getByLabel("Ditt namn").fill("ada");
  await expect(b.getByText("Namnet är redan taget i det här spelet.")).toBeVisible();
  await expect(b.getByRole("button", { name: "Gå med" })).toBeDisabled();
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(a.getByRole("heading", { name: "Spelare (2 av 4)" })).toBeVisible();
  await expect(a.getByRole("list").getByText("Bo")).toBeVisible();
});

test("a player who can't reach the host gets tips after a while", async ({ context }) => {
  const a = await context.newPage();
  const link = await host(a);
  const b = await context.newPage();
  await b.goto(link);
  await b.getByLabel("Ditt namn").fill("Bo");
  // The host's phone goes away before Bo joins.
  await a.close();
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await expect(b.getByRole("status")).toHaveText("Ansluter till värden …");
  await expect(b.getByText("Det tar en stund. Pröva det här:")).toBeVisible({ timeout: 12_000 });
  await expect(b.getByText(/Byt till mobildata på en av telefonerna/)).toBeVisible();
});
