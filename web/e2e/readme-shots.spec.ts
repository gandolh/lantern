import { devices } from "@playwright/test";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

const dir = process.env.README_SHOTS_DIR;
const { viewport, deviceScaleFactor, userAgent, isMobile, hasTouch } = devices["iPhone 14"];

async function shoot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(1, 1);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

test.skip(!dir, "README_SHOTS_DIR is not set");
test.use({ timezoneId: "Europe/Bucharest" });

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

  test("hero", async ({ page }) => {
    await page.goto("/lantern/");
    await expect(page.getByLabel("Suggested titles")).toBeVisible();
    await shoot(page, "hero");
  });
});

test.describe("phone", () => {
  test.use({ viewport, deviceScaleFactor, userAgent, isMobile, hasTouch });

  test("rate", async ({ page }) => {
    await page.goto("/lantern/rate");
    await expect(page.getByRole("heading", { name: "Rate" })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 70));
    await shoot(page, "rate-phone");
  });

  test("deck", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lantern.suggestions.view", "deck"));
    await page.goto("/lantern/");
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toBeVisible();
    await shoot(page, "deck-phone");
  });

  test("title", async ({ page }) => {
    await page.goto("/lantern/title/tt9100023");
    await expect(page.getByRole("heading", { name: "Distant Harbour" })).toBeVisible();
    await shoot(page, "title-phone");
  });
});
