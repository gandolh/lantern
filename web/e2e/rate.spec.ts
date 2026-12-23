import type { Page } from "@playwright/test";
import { AMBER, recordOf } from "./data";
import { expect, test } from "./fixtures";

test.use({ viewport: { width: 1280, height: 800 } });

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

test("the number keys rate, the arrows swipe and Z undoes", async ({ page }) => {
  const writes = recordWrites(page);
  await page.goto("/lantern/rate");
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();

  await page.keyboard.press("3");
  await expect(page.getByRole("heading", { name: "Paper Foundry" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Open Hollow" })).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText(/No more cards/)).toBeVisible();
  await page.keyboard.press("z");
  await expect(page.getByRole("heading", { name: "Open Hollow" })).toBeVisible();

  expect(writes).toEqual([
    'PUT tt9100025/state {"state":"good"}',
    'PUT tt9100036/state {"state":"not_interested"}',
    "POST tt9100037/skip",
    "DELETE tt9100037/skip",
  ]);
});

test("a swipe commits right, left and up", async ({ page }) => {
  const writes = recordWrites(page);
  await page.goto("/lantern/rate");
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();

  await dragCard(page, 200, 0);
  await expect(page.getByRole("heading", { name: "Paper Foundry" })).toBeVisible();
  await dragCard(page, -200, 0);
  await expect(page.getByRole("heading", { name: "Open Hollow" })).toBeVisible();
  await dragCard(page, 0, -200);
  await expect(page.getByText(/No more cards/)).toBeVisible();

  expect(writes).toEqual([
    'PUT tt9100025/state {"state":"want_to_watch"}',
    'PUT tt9100036/state {"state":"not_interested"}',
    "POST tt9100037/skip",
  ]);
});

test("a short drag snaps back and commits nothing", async ({ page }) => {
  const writes = recordWrites(page);
  await page.goto("/lantern/rate");
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();
  await dragCard(page, 60, 0);
  await page.waitForTimeout(300);
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();
  expect(writes).toEqual([]);
});

test("the keycaps show on a wide page only", async ({ page }) => {
  await page.goto("/lantern/rate");
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();
  await expect(page.getByText("4", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("4", { exact: true })).toBeHidden();
});

/** One finger through the points, with real touch events. */
async function touch(page: Page, start: readonly [number, number], ...moves: (readonly [number, number])[]) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", point?: readonly [number, number]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [{ x: point[0], y: point[1] }] : [] });
  let [x, y] = start;
  await send("touchStart", [x, y]);
  for (const [dx, dy] of moves) {
    for (let step = 1; step <= 8; step++) await send("touchMove", [x + (dx * step) / 8, y + (dy * step) / 8]);
    x += dx;
    y += dy;
  }
  await send("touchEnd");
}

async function middleOf(page: Page, part: "picture" | "text"): Promise<[number, number]> {
  const card = page.locator(".touch-none").first();
  const found = part === "picture" ? card.locator(":scope > div > :first-child") : card.getByText("Crime, Mystery");
  const box = await found.boundingBox();
  if (!box) throw new Error(`no ${part}`);
  return [box.x + box.width / 2, box.y + box.height / 2];
}

async function openWithLongPlot(page: Page) {
  const plot = "A night-shift radio host starts to receive calls from a town that has no phone lines. ".repeat(6);
  await page.route(`**/titles/${AMBER.imdbId}/record`, (route) =>
    route.fulfill({ json: { record: { ...recordOf(AMBER.imdbId), plot } } }),
  );
  await page.goto("/lantern/rate");
  await expect(page.getByText(plot.trim())).toBeVisible();
}

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

async function savesNothing(page: Page, writes: string[]) {
  await page.waitForTimeout(400);
  await expect(page.getByRole("heading", { name: "Amber Border" })).toBeVisible();
  expect(writes).toEqual([]);
}

test.describe("short phone", () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

  for (const part of ["picture", "text"] as const) {
    test(`an upward drag from the ${part} scrolls, and a drag to the right still saves`, async ({ page }) => {
      const writes = recordWrites(page);
      await openWithLongPlot(page);
      await touch(page, await middleOf(page, part), [0, -160]);
      await expect.poll(() => scrolled(page)).toBeGreaterThan(50);
      await savesNothing(page, writes);

      await page.evaluate(() => window.scrollTo(0, 0));
      await touch(page, await middleOf(page, part), [220, 0]);
      await expect(page.getByRole("heading", { name: "Paper Foundry" })).toBeVisible();
      expect(writes).toEqual(['PUT tt9100025/state {"state":"want_to_watch"}']);
    });
  }

  test("a drag that begins upward and turns right saves nothing, at the top and at the end", async ({ page }) => {
    const writes = recordWrites(page);
    await openWithLongPlot(page);
    await touch(page, await middleOf(page, "picture"), [0, -60], [220, 0]);
    await savesNothing(page, writes);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await touch(page, await middleOf(page, "text"), [0, -60], [220, 0]);
    await savesNothing(page, writes);
  });

  test("a drag that begins sideways and turns up does not skip", async ({ page }) => {
    const writes = recordWrites(page);
    await openWithLongPlot(page);
    await touch(page, await middleOf(page, "picture"), [40, 0], [-40, -200]);
    await savesNothing(page, writes);
  });

  test("the line under the card says nothing of a swipe up", async ({ page }) => {
    await openWithLongPlot(page);
    await expect(page.getByText(/^Seen it\?/)).toHaveText(/left if it’s not for you\.$/, { useInnerText: true });
  });
});

test.describe("tall phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("an upward drag skips, and the line says so", async ({ page }) => {
    const writes = recordWrites(page);
    await openWithLongPlot(page);
    await expect(page.getByText(/^Seen it\?/)).toHaveText(/up to skip\.$/, { useInnerText: true });
    await touch(page, await middleOf(page, "picture"), [0, -160]);
    await expect(page.getByRole("heading", { name: "Paper Foundry" })).toBeVisible();
    expect(writes).toEqual(["POST tt9100025/skip"]);
  });
});
