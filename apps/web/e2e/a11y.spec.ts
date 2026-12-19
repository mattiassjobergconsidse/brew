/**
 * Phase 12: automated accessibility checks (axe-core, WCAG 2 A/AA rules) on
 * every screen: start, rules, gallery, lobby, join form, the game table with
 * its menu and help, and the TV.
 */
import { expect, test } from "@playwright/test";
import { scan } from "./axe";

test("start, rules and gallery pages", async ({ page }) => {
  await page.goto("./#/");
  await scan(page, "home");
  await page.goto("./#/rules");
  await page.getByRole("button", { name: /Korpskalle/ }).click();
  await scan(page, "rules");
  await page.goto("./#/gallery");
  await page.getByRole("heading", { level: 2 }).first().waitFor();
  await scan(page, "gallery");
});

test("lobby, join form, game table, menu, help and TV", async ({ context }) => {
  const a = await context.newPage();
  await a.goto("./#/?net=tabs");
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await scan(a, "host form");
  await a.getByLabel("Ditt namn").fill("Ada");
  await a.getByRole("button", { name: /Röd/ }).click();
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByRole("button", { name: "Visa spelet på en TV" }).click();
  await scan(a, "lobby");
  const link = await a.getByRole("button", { name: "Kopiera länk" }).getAttribute("data-link");
  const tvLink = await a.getByRole("button", { name: "Kopiera TV-länk" }).getAttribute("data-link");
  const b = await context.newPage();
  await b.goto(link as string);
  await expect(b.getByRole("button", { name: /Röd/ })).toBeDisabled();
  await scan(b, "join form");
  await b.getByLabel("Ditt namn").fill("Bo");
  await b.getByRole("button", { name: /Blå/ }).click();
  await b.getByRole("button", { name: "Gå med" }).click();
  await b.getByRole("button", { name: "Jag är redo" }).click();
  const tv = await context.newPage();
  await tv.goto(tvLink as string);
  await expect(tv.getByText("Väntar på att spelet startar")).toBeVisible();
  await scan(tv, "TV lobby");
  await a.bringToFront();
  await a.getByRole("button", { name: "Starta spelet" }).click();
  await expect(a.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await expect(a.getByTestId("round-banner")).toBeVisible();
  await scan(a, "round banner");
  await a.getByRole("button", { name: "Till grytan!" }).click();
  await scan(a, "game table");
  await a.getByRole("button", { name: "Meny" }).click();
  // Focus moves into the sheet; Escape closes it and focus returns to the menu button.
  await expect(a.getByRole("button", { name: "Stäng" }).first()).toBeFocused();
  await scan(a, "game menu");
  await a.keyboard.press("Escape");
  await expect(a.getByRole("dialog", { name: "Meny" })).toHaveCount(0);
  await expect(a.getByRole("button", { name: "Meny" })).toBeFocused();
  await a.getByRole("button", { name: "Regler och ingredienser" }).click();
  await a.getByTestId("help").getByRole("button", { name: /Pumpa/ }).click();
  await scan(a, "help");
  await tv.bringToFront();
  const go = tv.getByRole("button", { name: "Till grytan!" });
  if (await go.isVisible()) await go.click();
  await expect(tv.getByRole("heading", { name: "Runda 1 av 9" })).toBeVisible();
  await scan(tv, "TV game");
});

test("lobby with a computer player, and the history page", async ({ context }) => {
  const a = await context.newPage();
  await a.goto("./#/?net=tabs");
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByLabel("Ditt namn").fill("Ada");
  await a.getByRole("button", { name: /Röd/ }).click();
  await a.getByRole("button", { name: "Skapa spel" }).click();
  await a.getByRole("button", { name: "Lägg till datorspelare" }).click();
  await expect(a.getByText("Dator · Medel")).toBeVisible();
  await scan(a, "lobby with computer");
  await a.goto("./#/history");
  await expect(a.getByText("Inga avslutade spel")).toBeVisible();
  await scan(a, "history empty");
  // One saved game, written the way the app stores it.
  await a.evaluate(`new Promise((done) => {
    const r = indexedDB.open("brygd-history", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("games", { keyPath: "id" });
    r.onsuccess = () => {
      const tx = r.result.transaction("games", "readwrite");
      tx.objectStore("games").put({
        id: "R:p1=61,p2=40",
        finishedAt: Date.now(),
        rounds: 9,
        me: "p1",
        players: [
          { id: "p1", name: "Ada", color: "red", score: 61, place: 1, bot: false },
          { id: "p2", name: "Dator 1", color: "blue", score: 40, place: 2, bot: true },
        ],
        bought: { orange: 2, green: 3 },
      });
      tx.oncomplete = () => done();
    };
  })`);
  await a.reload();
  await expect(a.getByText("Ada (du)")).toBeVisible();
  await scan(a, "history");
});
