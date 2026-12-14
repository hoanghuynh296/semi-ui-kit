// Phones have no numbered pager (C-130): the next chunk loads at the end, with a loading row, retry, total and end mark,
// and Back shows the list as it was left. A record's header marks its state (C-129). tests/prerender-app/app/load-more.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/load-more`;

const open = async (browser: Browser, path = "", width = 375, height = 667) => {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 });
  const page = await context.newPage();
  await page.goto(`${APP}${path}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("[data-semi=AppShell]").length === 1);
  return page;
};
const visible = (page: Page, selector: string) => page.locator(selector).filter({ visible: true });
const rows = (page: Page) => visible(page, "[data-semi=Item]");
const card = (page: Page) => page.locator("[data-shell-card]");
const scrollTop = (page: Page) => card(page).evaluate((el) => el.scrollTop);
const toEnd = (page: Page) => card(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
const loads = (page: Page) => page.evaluate(() => (window as unknown as { loads?: number[] }).loads ?? []);

/** Scroll until `n` rows are there. */
const loadTo = async (page: Page, n: number) => {
  await expect(async () => {
    await toEnd(page);
    await expect(rows(page)).toHaveCount(n, { timeout: 700 });
  }).toPass();
};

/** The list at the middle of its third chunk: where a record is opened from. */
const atMiddle = async (page: Page) => {
  await expect(rows(page)).toHaveCount(20);
  await loadTo(page, 40);
  await loadTo(page, 60);
  await card(page).evaluate((el) => el.scrollTo(0, 2200));
  await expect.poll(() => scrollTop(page)).toBe(2200);
};

test("phone: a server list loads the next chunk at its end, never all of it, then marks the end", async ({ browser }) => {
  const page = await open(browser);
  await expect(rows(page)).toHaveCount(20);
  await expect(page.locator("[data-semi=Pagination]")).toHaveCount(0);
  await expect(page.locator("[data-load-count]")).toHaveText("20 / 70");
  await expect(page.locator("[data-load-count]")).toBeInViewport(); // the total stays on screen
  expect(await loads(page)).toEqual([1]);
  await toEnd(page);
  await expect(page.locator("[data-load-busy]")).toBeVisible();
  await loadTo(page, 70);
  await expect(page.locator("[data-load-done]")).toHaveText("Đã hết · 70");
  await expect(page.locator("[data-load-count]")).toHaveCount(0);
  expect(await loads(page)).toEqual([1, 2, 3, 4]);
  expect((await new AxeBuilder({ page }).disableRules(["document-title"]).analyze()).violations).toEqual([]);
});

test("phone: a failed chunk keeps the rows and offers a retry; nothing loads by itself meanwhile", async ({ browser }) => {
  const page = await open(browser, "?fail=2");
  await expect(rows(page)).toHaveCount(20);
  await toEnd(page);
  const retry = page.getByRole("button", { name: "Thử lại" });
  await expect(retry).toBeVisible();
  await toEnd(page);
  await page.waitForTimeout(600);
  expect(await loads(page)).toEqual([1, 2]);
  await expect(rows(page)).toHaveCount(20);
  await retry.click();
  await expect.poll(() => rows(page).count()).toBeGreaterThanOrEqual(40);
});

for (const [kind, name] of [["a route of its own", "Đơn 1046"], ["a DetailOverlay", "Đơn 1045"]] as const) {
  test(`phone: Back from ${kind} shows the same chunks at the same place`, async ({ browser }) => {
    const page = await open(browser);
    await atMiddle(page);
    const row = page.getByRole(name === "Đơn 1046" ? "link" : "button", { name: new RegExp(name) });
    await row.scrollIntoViewIfNeeded(); // the click would
    const at = await scrollTop(page);
    expect(at).toBeGreaterThan(1500);
    await row.click();
    await expect(page).toHaveURL(name === "Đơn 1046" ? /record/ : /open=DH-1045/);
    await expect(visible(page, "[data-record-state]").first()).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/load-more\/?$/);
    await expect(rows(page)).toHaveCount(60);
    await expect.poll(() => scrollTop(page)).toBe(at);
  });
}

test("phone: after a reload of the entry the chunks are asked for again and the place is kept", async ({ browser }) => {
  const page = await open(browser);
  await atMiddle(page);
  await page.reload();
  await expect(rows(page)).toHaveCount(60);
  await expect.poll(() => scrollTop(page)).toBe(2200);
  expect(await loads(page)).toEqual([1, 2, 3]);
  // a new visit starts at the first chunk
  await page.goto(APP);
  await expect(rows(page)).toHaveCount(20);
  expect(await scrollTop(page)).toBe(0);
});

test("phone: DataTable pageSize does the same with nothing more: chunks, end mark, Back", async ({ browser }) => {
  const page = await open(browser, "/table");
  const body = visible(page, "tbody tr");
  await expect(body).toHaveCount(20);
  await expect(page.locator("[data-semi=Pagination]")).toHaveCount(0);
  await expect(page.locator("[data-load-count]")).toHaveText("20 / 70");
  await expect(async () => {
    await toEnd(page);
    await expect(body).toHaveCount(60, { timeout: 500 });
  }).toPass();
  await card(page).evaluate((el) => el.scrollTo(0, 1500));
  await expect.poll(() => scrollTop(page)).toBe(1500);
  await body.nth(34).click();
  await expect(page).toHaveURL(/record/);
  await page.goBack();
  await expect(body).toHaveCount(60);
  await expect.poll(() => scrollTop(page)).toBe(1500);
  // and after a reload: rows in memory, the count from the entry
  await page.reload();
  await expect(body).toHaveCount(60);
  await expect.poll(() => scrollTop(page)).toBe(1500);
});

test("from md the numbered pager stays, one page on screen", async ({ browser }) => {
  const page = await open(browser, "", 1024, 768);
  await expect(rows(page)).toHaveCount(20);
  const pager = page.locator("[data-semi=Pagination]");
  await expect(pager).toBeVisible();
  await expect(page.locator("[data-semi=LoadMore]")).toHaveCount(0);
  await pager.getByRole("button", { name: "Trang 2" }).click();
  await expect(rows(page).first()).toContainText("Đơn 1021");
  await expect(rows(page)).toHaveCount(20);
  await page.goto(`${APP}/table`);
  await expect(visible(page, "tbody tr")).toHaveCount(20);
  await expect(page.locator("[data-semi=Pagination]")).toBeVisible();
});

const mark = (page: Page, label: string) => page.getByRole("img", { name: label }).filter({ visible: true });
/** The mark sits just after the title's box, on its first line, and shows no word. */
const beside = async (page: Page, heading: string, label: string) => {
  const title = await page.getByRole("heading", { name: heading }).filter({ visible: true }).boundingBox();
  const box = await mark(page, label).first().boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(title!.x + title!.width - 1);
  expect(box!.x).toBeLessThanOrEqual(title!.x + title!.width + 16);
  expect(box!.y + box!.height / 2).toBeGreaterThan(title!.y);
  expect(box!.y + box!.height / 2).toBeLessThan(title!.y + Math.min(title!.height, 48));
  await expect(mark(page, label).first()).toHaveText("");
};

for (const width of [375, 1280]) {
  test(`${width}px: a DetailOverlay, a ReaderHeader and a detail page mark the record's state beside the title`, async ({ browser }) => {
    const phone = width < 768;
    const page = await open(browser, phone ? "?open=DH-1002" : "?open=DH-1002", width, 667);
    const dialog = page.getByRole("dialog", { name: "Đơn 1002" });
    await expect(dialog).toBeVisible();
    await beside(page, "Đơn 1002", "Đã giao");
    if (phone) {
      // the header's copy, once the title is under it
      await dialog.locator("[data-detail-scroll]").first().evaluate((el) => el.closest("[role=dialog]")!.querySelectorAll("div").forEach((d) => d.scrollTo(0, 400)));
      await expect(dialog.locator("[data-bar-lines] [data-record-state]")).toBeVisible();
      await expect.poll(() => dialog.locator("[data-bar-lines] [data-record-state]").evaluate((el) => getComputedStyle(el.parentElement!).opacity)).toBe("1");
    }
    for (const [path, heading, label] of [["/thread", "Yêu cầu đổi địa chỉ giao hàng", "Đã giao"], ["/record", "Đơn DH-1001", "Chờ xử lý"]] as const) {
      await page.goto(`${APP}${path}`);
      await expect(mark(page, label)).toHaveCount(1);
      await beside(page, heading, label);
      if (!phone) continue;
      await card(page).evaluate((el) => el.scrollTo(0, 600));
      const copy = page.locator(path === "/thread" ? "[data-bar-lines] [data-record-state]" : "[data-shell-bar] [data-record-state]");
      await expect(copy).toBeVisible();
    }
  });
}
