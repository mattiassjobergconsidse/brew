/** Phase 19: the look is a device setting; "Detaljerad" is the default. */
import { expect, test } from "@playwright/test";
import { scan } from "./axe";

test("choose a look; it is remembered and drawn", async ({ page }) => {
  await page.goto("./#/");
  // The illustrated looks put wooden planks under a lamp behind the page.
  await expect(page.locator("html")).toHaveAttribute("data-look", "detailed");
  const lampLit = async () =>
    String(await page.evaluate("getComputedStyle(document.body).backgroundImage")).includes(
      "radial-gradient",
    );
  expect(await lampLit()).toBe(true);
  await page.getByText("Inställningar").click();
  const looks = page.getByRole("radiogroup", { name: "Utseende" });
  await expect(looks.getByRole("radio", { name: "Detaljerad" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await scan(page, "settings with looks");
  await looks.getByRole("radio", { name: "Verklighetstrogen" }).click();
  await expect(page.getByText("Kan gå trögt på äldre telefoner")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-look", "lifelike");
  await page.reload();
  await page.getByText("Inställningar").click();
  await expect(
    page
      .getByRole("radiogroup", { name: "Utseende" })
      .getByRole("radio", { name: "Verklighetstrogen" }),
  ).toHaveAttribute("aria-checked", "true");
  // The gallery draws with the chosen look.
  await page.goto("./#/gallery");
  await expect(page.getByText("Konststil: lifelike")).toBeVisible();
  await expect(page.locator('use[href="#ill-blob-red"]').first()).toBeAttached();
});
