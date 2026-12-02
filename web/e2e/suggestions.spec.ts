import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

function recordWrites(page: Page): string[] {
  const writes: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" && /\/titles\/tt\d+\/(state|skip)$/.test(url.pathname)) {
      writes.push(
        `${request.method()} ${url.pathname.replace(/^.*\/titles\//, "")} ${request.postData() ?? ""}`.trim(),
      );
    }
  });
  return writes;
}

async function dragCard(page: Page, dx: number, dy: number) {
  const card = page.locator(".touch-none").first();
  const box = await card.boundingBox();
  if (!box) throw new Error("no card");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

async function touchDrag(page: Page, dx: number, dy: number) {
  const card = page.locator(".touch-none").first();
  const box = await card.boundingBox();
  if (!box) throw new Error("no card");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 3;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", px: number, py: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py }],
    });
  await touch("touchStart", x, y);
  for (let step = 1; step <= 8; step++) await touch("touchMove", x + (dx * step) / 8, y + (dy * step) / 8);
  await touch("touchEnd", x + dx, y + dy);
}

async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(
    true,
  );
}

test.describe("wide", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the grid opens first, and the deck stays chosen after a reload", async ({ page }) => {
    await page.goto("/lantern/");
    await expect(page.getByRole("list", { name: "Suggested titles" }).getByRole("listitem")).toHaveCount(8);
    await expect(page.getByRole("radio", { name: "Grid" })).toBeChecked();
    await page.getByRole("radio", { name: "Deck" }).click();
    await expect(page.getByRole("group", { name: "Your verdict on Copper Kitchen" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Deck" })).toBeChecked();
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toBeVisible();
    await page.getByRole("radio", { name: "Grid" }).click();
    await expect(page.getByRole("list", { name: "Suggested titles" })).toBeVisible();
  });

  test("a tile's rating and corner button save it and take it out", async ({ page }) => {
    const writes = recordWrites(page);
    await page.goto("/lantern/");
    const tile = (name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name }) });
    await tile("Copper Kitchen").getByRole("button", { name: "Good" }).click();
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toHaveCount(0);
    await tile("Little Clock").getByRole("button", { name: "Want to watch" }).click();
    await expect(page.getByRole("heading", { name: "Little Clock" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Suggested titles" }).getByRole("listitem")).toHaveCount(6);
    expect(writes).toEqual(['PUT tt9100004/state {"state":"good"}', 'PUT tt9100008/state {"state":"want_to_watch"}']);
  });

  test("the deck's keys rate and swipe, up only moves on, and Z undoes", async ({ page }) => {
    const writes = recordWrites(page);
    await page.addInitScript(() => localStorage.setItem("lantern.suggestions.view", "deck"));
    await page.goto("/lantern/");
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toBeVisible();

    await page.keyboard.press("3");
    await expect(page.getByRole("heading", { name: "Little Clock" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("heading", { name: "Sample Harbour" })).toBeVisible();
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("heading", { name: "Silver Echo" })).toBeVisible();
    await page.keyboard.press("z");
    await expect(page.getByRole("heading", { name: "Sample Harbour" })).toBeVisible();
    await page.keyboard.press("z");
    await expect(page.getByRole("heading", { name: "Little Clock" })).toBeVisible();

    expect(writes).toEqual([
      'PUT tt9100004/state {"state":"good"}',
      'PUT tt9100008/state {"state":"not_interested"}',
      "DELETE tt9100008/state",
    ]);
  });

  test("a mouse drag and the rating bar act like the Rate page's", async ({ page }) => {
    const writes = recordWrites(page);
    await page.addInitScript(() => localStorage.setItem("lantern.suggestions.view", "deck"));
    await page.goto("/lantern/");
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toBeVisible();
    await dragCard(page, 200, 0);
    await expect(page.getByRole("heading", { name: "Little Clock" })).toBeVisible();
    await dragCard(page, 0, -200);
    await expect(page.getByRole("heading", { name: "Sample Harbour" })).toBeVisible();
    await page.getByRole("button", { name: "Amazing" }).click();
    await expect(page.getByRole("heading", { name: "Silver Echo" })).toBeVisible();
    await page.getByRole("button", { name: /Undo/ }).click();
    await expect(page.getByRole("heading", { name: "Sample Harbour" })).toBeVisible();
    expect(writes).toEqual([
      'PUT tt9100004/state {"state":"want_to_watch"}',
      'PUT tt9100014/state {"state":"amazing"}',
      "DELETE tt9100014/state",
    ]);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("no side scroll in either view, and a touch swipe saves", async ({ page }) => {
    const writes = recordWrites(page);
    await page.goto("/lantern/");
    await expect(page.getByRole("list", { name: "Suggested titles" })).toBeVisible();
    await noSideScroll(page);

    await page.getByRole("radio", { name: "Deck" }).tap();
    await expect(page.getByRole("heading", { name: "Copper Kitchen" })).toBeVisible();
    await noSideScroll(page);

    await touchDrag(page, 220, 0);
    await expect(page.getByRole("heading", { name: "Little Clock" })).toBeVisible();
    await touchDrag(page, -220, 0);
    await expect(page.getByRole("heading", { name: "Sample Harbour" })).toBeVisible();
    await touchDrag(page, 0, -220);
    await expect(page.getByRole("heading", { name: "Silver Echo" })).toBeVisible();
    expect(writes).toEqual([
      'PUT tt9100004/state {"state":"want_to_watch"}',
      'PUT tt9100008/state {"state":"not_interested"}',
    ]);
  });
});
