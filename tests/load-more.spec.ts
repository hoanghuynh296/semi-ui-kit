// A touch device (the primary pointer is coarse, any width: a phone, an iPad) has no numbered pager (C-130, C-159); a fine
// pointer from md up keeps it unless the list opts in. The next chunk loads at the end, with a loading row, retry, total and end mark,
// and Back shows the list as it was left. A record's header marks its state (C-129). tests/prerender-app/app/load-more.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/load-more`;

const open = async (browser: Browser, path = "", width = 375, height = 667, touch = width < 768) => {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: touch });
  const page = await context.newPage();
  await page.goto(`${APP}${path}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("[data-semi=AppShell]").length === 1);
  await waitStreamSwapped(page);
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

// ---- the touch definition (C-159): any width with a coarse primary pointer chunks; a fine pointer keeps the pager ----
const pager = (page: Page) => page.locator("[data-semi=Pagination]").filter({ visible: true });
const tablets = [["iPad portrait", 820, 1180], ["iPad landscape", 1180, 820]] as const;

for (const [name, width, height] of tablets) {
  test(`${name} (${width}x${height}, touch): a server list loads in chunks, no numbered pager`, async ({ browser }) => {
    const page = await open(browser, "", width, height, true);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(rows(page)).toHaveCount(20);
    await expect(pager(page)).toHaveCount(0);
    await expect(page.locator("[data-load-count]")).toHaveText("20 / 70");
    expect(await loads(page)).toEqual([1]);
    await loadTo(page, 40);
    await expect(rows(page)).toHaveCount(40);
    await loadTo(page, 70);
    await expect(page.locator("[data-load-done]")).toHaveText("Đã hết · 70");
    expect((await new AxeBuilder({ page }).disableRules(["document-title"]).analyze()).violations).toEqual([]);
  });

  test(`${name} (${width}x${height}, touch): DataTable pageSize loads in chunks too`, async ({ browser }) => {
    const page = await open(browser, "/table", width, height, true);
    // a tall screen may show the end of the first chunk at once, and the next chunk loads: at least one chunk, a multiple of 20
    await expect.poll(() => visible(page, "tbody tr").count()).toBeGreaterThanOrEqual(20);
    await expect(pager(page)).toHaveCount(0);
    await expect(page.locator("[data-semi=LoadMore]")).toHaveCount(1);
    await expect(async () => {
      await toEnd(page);
      await expect(visible(page, "tbody tr")).toHaveCount(70, { timeout: 500 });
    }).toPass();
    await expect(page.locator("[data-load-done]")).toBeVisible();
  });

  test(`${name} (${width}x${height}, touch): paging="pages" keeps the numbered pager, for a table that needs it`, async ({ browser }) => {
    for (const path of ["?paging=pages", "/table?paging=pages"]) {
      const page = await open(browser, path, width, height, true);
      await expect(pager(page)).toBeVisible();
      await expect(page.locator("[data-semi=LoadMore]")).toHaveCount(0);
      await pager(page).getByRole("button", { name: "Trang 2" }).click();
      await expect(path.includes("table") ? visible(page, "tbody tr").first() : rows(page).first()).toContainText("1021");
      await page.close();
    }
  });
}

test("1280x800, no touch: the numbered pager, one page on screen; a fine pointer never chunks by itself", async ({ browser }) => {
  const page = await open(browser, "", 1280, 800, false);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(false);
  await expect(rows(page)).toHaveCount(20);
  await expect(pager(page)).toBeVisible();
  await expect(page.locator("[data-semi=LoadMore]")).toHaveCount(0);
  await page.goto(`${APP}/table`);
  await expect(visible(page, "tbody tr")).toHaveCount(20);
  await expect(pager(page)).toBeVisible();
});

test("1280x800, no touch: paging=\"chunks\" opts a feed-like list in, on a fine pointer too", async ({ browser }) => {
  const page = await open(browser, "?paging=chunks", 1280, 800, false);
  await expect(rows(page)).toHaveCount(20);
  await expect(pager(page)).toHaveCount(0);
  await expect(page.locator("[data-load-count]")).toHaveText("20 / 70");
  await loadTo(page, 40);
  const table = await open(browser, "/table?paging=chunks", 1280, 800, false);
  await expect(visible(table, "tbody tr")).toHaveCount(20);
  await expect(pager(table)).toHaveCount(0);
  await expect(table.locator("[data-load-count]")).toHaveText("20 / 70");
});

test("loadMore=\"button\": nothing loads by scrolling, the button loads the next chunk, the footer stays reachable", async ({ browser }) => {
  for (const [width, height, touch] of [[820, 1180, true], [1280, 800, false]] as const) {
    const page = await open(browser, "?paging=chunks&more=button", width, height, touch);
    await expect(rows(page)).toHaveCount(20);
    const button = page.getByRole("button", { name: "Tải thêm" });
    await expect(button).toBeVisible();
    await toEnd(page);
    await page.waitForTimeout(700);
    expect(await loads(page)).toEqual([1]); // scrolling to the end loaded nothing
    await expect(rows(page)).toHaveCount(20);
    await button.click();
    await expect(rows(page)).toHaveCount(40);
    expect(await loads(page)).toEqual([1, 2]);
    await button.click();
    await button.click().catch(() => undefined);
    await expect.poll(() => rows(page).count()).toBeGreaterThanOrEqual(60);
    await page.close();
  }
  const table = await open(browser, "/table?paging=chunks&more=button", 820, 1180, true);
  await expect(visible(table, "tbody tr")).toHaveCount(20);
  await toEnd(table);
  await table.waitForTimeout(500);
  await expect(visible(table, "tbody tr")).toHaveCount(20);
  await table.getByRole("button", { name: "Tải thêm" }).click();
  await expect(visible(table, "tbody tr")).toHaveCount(40);
});

test("iPad portrait (820x1180, touch): Back from a record shows the same chunks at the same place", async ({ browser }) => {
  const page = await open(browser, "", 820, 1180, true);
  await atMiddle(page);
  const row = page.getByRole("link", { name: /Đơn 1046/ });
  await row.scrollIntoViewIfNeeded();
  const at = await scrollTop(page);
  await row.click();
  await expect(page).toHaveURL(/record/);
  await page.goBack();
  await expect(rows(page)).toHaveCount(60);
  await expect.poll(() => scrollTop(page)).toBe(at);
});

test("phone: a burst of scroll events writes sessionStorage once per frame, not once per event, and the place is still kept", async ({ browser }) => {
  const page = await open(browser);
  await expect(rows(page)).toHaveCount(20);
  await page.evaluate(() => {
    const w = window as unknown as { writes: number };
    w.writes = 0;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith("semi-list:")) w.writes++;
      return set.call(this, k, v);
    };
  });
  // 40 scroll events in one task: one frame
  const events = await card(page).evaluate(async (el) => {
    let n = 0;
    el.addEventListener("scroll", () => n++);
    for (let i = 1; i <= 40; i++) {
      el.scrollTop = i * 10;
      el.dispatchEvent(new Event("scroll"));
    }
    return n;
  });
  expect(events).toBeGreaterThanOrEqual(40);
  await page.waitForTimeout(300);
  const writes = await page.evaluate(() => (window as unknown as { writes: number }).writes);
  expect(writes).toBeGreaterThan(0);
  expect(writes).toBeLessThan(8);
  // the last position is the one stored
  const stored = await page.evaluate(() => Object.entries(sessionStorage).filter(([k]) => k.startsWith("semi-list:")).map(([, v]) => JSON.parse(v).top));
  expect(stored).toContain(await scrollTop(page));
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
