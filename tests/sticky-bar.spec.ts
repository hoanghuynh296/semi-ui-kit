// StickyContextBar pin behaviour, pinned BarActions slot, and URL state (#150, #129, #124, #139).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const PRERENDER_BASE = `http://127.0.0.1:${PRERENDER_PORT}`;

/** Sends a realistic trackpad wheel sequence: initial deltas followed by a decelerating momentum tail. */
async function trackpadWheel(page: Page, x: number, y: number, deltas: number[], gapMs = 16) {
  await page.mouse.move(x, y);
  for (const dy of deltas) {
    await page.mouse.wheel(0, dy);
    if (gapMs > 0) await page.waitForTimeout(gapMs);
  }
}

async function readMetrics(page: Page, innerSelector: string) {
  return page.evaluate((sel) => {
    const main = document.getElementById("main");
    const bar = document.querySelector<HTMLElement>("[data-sticky-bar]");
    const inner = document.querySelector<HTMLElement>(sel);
    return {
      mainScroll: main?.scrollTop ?? -1,
      mainRange: main ? main.scrollHeight - main.clientHeight : -1,
      pinVar: main ? parseFloat(main.style.getPropertyValue("--sticky-pin")) : NaN,
      viewVar: main ? parseFloat(main.style.getPropertyValue("--sticky-view")) : NaN,
      stuck: bar?.hasAttribute("data-stuck") ?? false,
      searching: bar?.hasAttribute("data-searching") ?? false,
      innerScroll: inner?.scrollTop ?? -1,
      innerOverflow: inner ? inner.scrollHeight - inner.clientHeight : -1,
    };
  }, innerSelector);
}

// The page is the one scroller (#353) and the bar sticks natively without a stall. An upward scroll is held at the pin
// until it stops; only the next upward scroll releases the bar (owner rules 2 and 3, hybrid hold; no wheel takeover).
const SCROLL_TARGETS = [
  { name: "list page", url: "/demo/sticky-list/", width: 1440, over: "[data-page-body]" },
  { name: "list page on a tablet", url: "/demo/sticky-list/", width: 834, over: "[data-page-body]" },
  { name: "list page on a phone", url: "/demo/sticky-list/", width: 430, over: "#main" },
  { name: "list + reader, side by side", url: "/demo/sticky-reader/?open=m-1", width: 1440, over: "[data-reader-list]" },
  { name: "list + reader, one pane", url: "/demo/sticky-reader/?open=m-1", width: 834, over: "[data-reader-pane]" },
];

const pinReady = (page: Page) =>
  page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

for (const t of SCROLL_TARGETS) {
  test(`${t.name}: sticks without a stall, holds at the pin on a hard upward scroll, then releases on the next`, async ({ page }) => {
    await page.setViewportSize({ width: t.width, height: 700 });
    await page.goto(t.url);
    await pinReady(page);
    const box = (await page.locator(t.over).first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, Math.min(600, box.y + Math.min(200, box.height / 2)));
    const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
    const { pin, range } = await page.evaluate(() => {
      const m = document.getElementById("main")!;
      return { pin: parseFloat(m.style.getPropertyValue("--sticky-pin")), range: m.scrollHeight - m.clientHeight };
    });
    expect(range, "the page scrolls past the pin").toBeGreaterThan(pin + 40);

    // Down through the pin: every step moves the page by itself, none is swallowed at the pin.
    const step = 20;
    let at = 0;
    while (at < pin + 40) {
      await page.mouse.wheel(0, step);
      const want = Math.min(range, at + step);
      await expect.poll(top, { message: `step to ${want}` }).toBeGreaterThanOrEqual(want - 1);
      at = want;
    }
    await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");

    // One hard upward gesture, no pause: it is held at the pin and the bar stays stuck.
    const cx = box.x + box.width / 2;
    const cy = Math.min(600, box.y + Math.min(200, box.height / 2));
    await trackpadWheel(page, cx, cy, Array(Math.ceil(at / step) + 4).fill(-step));
    await expect.poll(top).toBeGreaterThanOrEqual(pin - 1);
    await page.waitForTimeout(400);
    expect(await top(), "held at the pin").toBeLessThanOrEqual(pin + 1);
    await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");

    // A new upward scroll after it stopped releases the bar.
    await trackpadWheel(page, cx, cy, Array(Math.ceil(pin / step) + 2).fill(-step));
    await expect.poll(top).toBe(0);
    await expect(page.locator("[data-sticky-bar]")).not.toHaveAttribute("data-stuck", "");
  });
}

test("discrete wheel ticks with pauses: the pause ends the hold, the next tick up releases", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const box = (await page.locator("[data-page-body]").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.evaluate((y) => { document.getElementById("main")!.scrollTop = y; }, pin + 300);
  await page.mouse.wheel(0, -400); // a tick that would cross the pin
  await expect.poll(top).toBeGreaterThanOrEqual(pin - 1);
  await page.waitForTimeout(300); // the quiet period: scrollend or not, the hold is over
  expect(await top()).toBeLessThanOrEqual(pin + 1);
  await page.mouse.wheel(0, -30);
  await expect.poll(top).toBeLessThan(pin - 10);
});

test("after the focus pin, the first upward scroll releases the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const box = (await page.locator("[data-page-body]").first().boundingBox())!;
  await page.locator("[data-sticky-bar] input").first().focus();
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await expect.poll(top).toBeGreaterThanOrEqual(pin - 1);
  await page.waitForTimeout(400);
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.wheel(0, -30);
  await expect.poll(top).toBeLessThan(pin - 10);
});

test("a filter or sort change keeps the stuck bar stuck, also with few or no results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const bar = page.locator("[data-sticky-bar]");
  const stuck = async (what: string) => {
    await page.waitForTimeout(300);
    const m = await readMetrics(page, "[data-page-body]");
    expect(m.stuck, what).toBe(true);
    expect(m.mainScroll, what).toBeGreaterThanOrEqual(m.pinVar - 2);
  };
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.scrollTop = parseFloat(m.style.getPropertyValue("--sticky-pin")) + 100;
  });
  await stuck("scrolled");
  await bar.getByRole("button", { name: /Sắp xếp/ }).filter({ visible: true }).click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  await stuck("sorted");
  await bar.getByRole("button", { name: "Trạng thái" }).click();
  await page.getByRole("dialog", { name: "Trạng thái" }).getByRole("checkbox", { name: "Đang xử lý" }).check();
  await page.keyboard.press("Escape");
  await stuck("filtered");
  await bar.locator("input[type='search']").fill("no-matching-row-xyz");
  await stuck("no results");
  await bar.locator("input[type='search']").fill("");
  await stuck("all results again");
});

test("focus pins on short list, chips do not pin, filter/sort/search keep state, and unmount cleans CSS vars", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

  // Focusing a filter chip does NOT pin or set data-searching.
  const statusChip = page.locator("[data-sticky-bar]").getByRole("button", { name: "Trạng thái" });
  await statusChip.focus();
  await page.waitForTimeout(300);
  let m = await readMetrics(page, "[data-page-body]");
  expect(m.mainScroll).toBe(0);
  expect(m.stuck).toBe(false);
  expect(m.searching).toBe(false);

  // Changing filter while unpinned keeps it unpinned.
  await statusChip.click();
  await page.getByRole("dialog", { name: "Trạng thái" }).getByRole("checkbox", { name: "Đang xử lý" }).check();
  await page.keyboard.press("Escape");
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(false);
  expect(m.mainScroll).toBe(0);

  // Focusing the search input on a short list (2 rows) smoothly pins it in <= 250ms.
  const searchInput = page.locator("[data-sticky-bar] input[type='search']");
  await searchInput.focus();
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-searching", "");
  await page.waitForTimeout(350);
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);
  expect(Math.abs(m.mainScroll - m.pinVar)).toBeLessThanOrEqual(2);

  // Typing a search that yields 0 results while pinned keeps it pinned.
  await searchInput.fill("no-matching-row-xyz");
  await page.waitForTimeout(100);
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);
  expect(Math.abs(m.mainScroll - m.pinVar)).toBeLessThanOrEqual(2);

  // Clearing search & changing sort while pinned keeps it pinned.
  await searchInput.fill("");
  await searchInput.blur();
  await page.locator("[data-sticky-bar]").getByRole("button", { name: /Sắp xếp/ }).filter({ visible: true }).click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);

  // Unmounting StickyContextBar clears --sticky-pin, --sticky-view, and data-sticky-host.
  await page.getByTestId("toggle-bar").click();
  await expect(page.locator("[data-sticky-bar]")).toHaveCount(0);
  const cleaned = await page.evaluate(() => {
    const main = document.getElementById("main");
    return {
      host: main?.hasAttribute("data-sticky-host") ?? false,
      pin: main?.style.getPropertyValue("--sticky-pin") ?? "",
      view: main?.style.getPropertyValue("--sticky-view") ?? "",
    };
  });
  expect(cleaned).toEqual({ host: false, pin: "", view: "" });
});

test("BarActions slot: 2-slot cap, [•••][main] order, 8px gap, inset matches '/' hint, hidden on focus & out of a11y tree", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

  const field = page.locator("[data-sticky-bar] [data-field-frame]");
  const actionsWrap = field.locator("[data-bar-actions]");

  // Unpinned: BarActions is hidden (out of a11y tree) and measure "/" hint inset from field right edge.
  await expect(actionsWrap).toBeHidden();
  await expect(field.getByRole("button", { name: "Tạo đơn" })).toHaveCount(0);
  const hintInset = await page.evaluate(() => {
    const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
    const k = document.querySelector("[data-sticky-bar] [data-field-frame] kbd")!.getBoundingClientRect();
    return f.right - k.right;
  });

  // Pin by wheel down.
  const bodyBox = await page.locator("[data-page-body]").boundingBox();
  await trackpadWheel(page, bodyBox!.x + 120, bodyBox!.y + 120, [48, 80, 96]);
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");
  await expect(actionsWrap).toBeVisible();

  // At most 2 slots: [•••][Tạo đơn], ••• on left, 8px apart, last inset matches "/" hint.
  const buttons = actionsWrap.locator("button");
  await expect(buttons).toHaveCount(2);
  await expect(buttons.nth(0)).toHaveAttribute("aria-label", "Thao tác khác");
  await expect(buttons.nth(1)).toHaveAttribute("aria-label", "Tạo đơn");

  await page.waitForTimeout(300); // the slot widens in 150ms
  const geom = await page.evaluate(() => {
    const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
    const btns = Array.from(document.querySelectorAll("[data-bar-actions] button")).map((b) => b.getBoundingClientRect());
    return {
      gap: btns[1].left - btns[0].right,
      lastInset: f.right - btns[1].right,
      orderOk: btns[0].left < btns[1].left,
    };
  });
  expect(geom.orderOk).toBe(true);
  expect(Math.abs(geom.gap - 8)).toBeLessThanOrEqual(1);
  expect(Math.abs(geom.lastInset - hintInset)).toBeLessThanOrEqual(1.5);

  // Focusing the search field hides BarActions (out of a11y tree); blurring restores them.
  const searchInput = page.locator("[data-sticky-bar] input[type='search']");
  await searchInput.focus();
  await expect(actionsWrap).toBeHidden();
  await expect(field.getByRole("button", { name: "Tạo đơn" })).toHaveCount(0);
  await searchInput.blur();
  await expect(actionsWrap).toBeVisible();
});

test("URL state (#129, #124, #139): legacy rewrite, patch single entry, ?sort= sync/reload/Back, and single radio arrow keys", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });

  // 1. Legacy params rewritten once after hydration with replace (zero extra history entries).
  await page.goto(`${PRERENDER_BASE}/sticky/list?status=done&old_q=SO-1002`);
  await expect(page).toHaveURL(/f\.status=done/);
  await expect(page).toHaveURL(/q=SO-1002/);
  await expect(page).not.toHaveURL(/[?&]status=/);
  await expect(page).not.toHaveURL(/[?&]old_q=/);
  const histAfterLegacy = await page.evaluate(() => history.length);

  // 2. patch() changes multiple filters in ONE history entry.
  await page.getByTestId("patch-filters").click();
  await expect(page).toHaveURL(/f\.status=done/);
  await expect(page).toHaveURL(/f\.box=sales/);
  const histAfterPatch = await page.evaluate(() => history.length);
  expect(histAfterPatch).toBe(histAfterLegacy + 1);

  // External replaceFilters replaces without adding a history entry.
  await page.getByTestId("replace-ext").click();
  await expect(page).toHaveURL(/f\.status=open/);
  expect(await page.evaluate(() => history.length)).toBe(histAfterPatch);

  // 3. ?sort=key.dir shared by FilterChipRow, DataTable, and FilterPanel; restores on reload and Back; onResultsChange matches.
  await page.locator("[data-sticky-bar] input[type='search']").fill("");
  await page.locator("[data-sticky-bar]").getByRole("button", { name: /Sắp xếp/ }).first().click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  await expect(page).toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1039/);

  await page.reload();
  await expect(page).toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1039/);

  await page.goBack();
  await expect(page).not.toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1003/);

  // 4. #139: empty single chip is disabled (cannot open empty menu).
  const emptyChip = page.locator("[data-sticky-bar]").getByRole("button", { name: "Kho hàng" });
  await expect(emptyChip).toBeDisabled();

  // 5. #139: FilterPanel single radiogroup has accessible name (no extra wrapping role="group") and arrowing adds ZERO history entries.
  await page.getByTestId("open-panel").click();
  const dialog = page.getByRole("dialog", { name: "Bộ lọc" });
  await expect(dialog).toBeVisible();
  // "Hộp thư" is active (f.box=sales), so FilterPanel opens its accordion automatically.
  const radioGroup = dialog.getByRole("radiogroup", { name: "Hộp thư" });
  await expect(radioGroup).toBeVisible();
  const hasExtraGroup = await radioGroup.evaluate((el) => Boolean(el.parentElement?.getAttribute("role") === "group"));
  expect(hasExtraGroup).toBe(false);

  const histBeforeArrows = await page.evaluate(() => history.length);
  const checkedRadio = radioGroup.locator("input[type='radio']:checked");
  await checkedRadio.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(page).toHaveURL(/f\.box=/);
  expect(await page.evaluate(() => history.length)).toBe(histBeforeArrows);

  // 6. DataTable.onResultsChange with inline rows/columns + setState does not infinite-loop.
  await page.waitForTimeout(200);
  const calls1 = Number(await page.getByTestId("results-calls").textContent());
  await page.waitForTimeout(200);
  const calls2 = Number(await page.getByTestId("results-calls").textContent());
  expect(calls1).toBeGreaterThan(0);
  expect(calls1).toBeLessThan(15);
  expect(calls2).toBe(calls1);
});

test("short-list focus-pin works below md (< 768px), reduced-motion pins instantly, and wheel cancels smoothTo", async ({ page }) => {
  // (a) Short-list focus-pin at < 768px (phone viewport, no layout-pin CSS).
  await page.setViewportSize({ width: 430, height: 820 });
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const phoneInput = page.locator("[data-sticky-bar] input[type='search']");
  await phoneInput.focus();
  await page.waitForTimeout(350);
  const phoneMetrics = await readMetrics(page, "[data-page-body]");
  expect(phoneMetrics.stuck).toBe(true);
  expect(Math.abs(phoneMetrics.mainScroll - phoneMetrics.pinVar)).toBeLessThanOrEqual(2);

  // (b1) Reduced-motion pins synchronously without waiting 250ms.
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const reducedInput = page.locator("[data-sticky-bar] input[type='search']");
  await reducedInput.focus();
  const reducedScroll = await page.evaluate(() => {
    const m = document.getElementById("main")!;
    return { y: m.scrollTop, pin: parseFloat(m.style.getPropertyValue("--sticky-pin")) };
  });
  expect(Math.abs(reducedScroll.y - reducedScroll.pin)).toBeLessThanOrEqual(2);

  // (b2) Wheel during smoothTo cancels the animation and fallback timer does not snap back to pin.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo/sticky-list/");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const desktopInput = page.locator("[data-sticky-bar] input[type='search']");
  await desktopInput.focus();
  await page.waitForTimeout(30);
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.dispatchEvent(new WheelEvent("wheel", { deltaY: -40, bubbles: true, cancelable: true }));
    m.scrollTop = 0;
  });
  await page.waitForTimeout(360);
  const afterCancel = await readMetrics(page, "[data-page-body]");
  expect(afterCancel.mainScroll).toBeLessThan(afterCancel.pinVar - 2);
  expect(afterCancel.stuck).toBe(false);
});

// opening and closing a record writes the URL, but the results are the same: the scroll stays where it was
test("opening and closing a record from deep in the results keeps the scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.scrollTop = parseFloat(m.style.getPropertyValue("--sticky-pin")) + 400;
  });
  const row = page.getByTestId("desktop-list").locator("tbody tr").nth(14);
  await row.scrollIntoViewIfNeeded();
  const before = await top();
  await row.locator("td").nth(2).click();
  await expect(page).toHaveURL(/open=/);
  await page.waitForTimeout(400);
  expect(await top()).toBe(before);
  await page.goBack();
  await expect(page).not.toHaveURL(/open=/);
  await page.waitForTimeout(400);
  expect(await top()).toBe(before);
});

test("a table header with stickyHeader sticks under the bar, and at the top without one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/?head=1");
  await pinReady(page);
  const gap = () =>
    page.evaluate(() => {
      const m = document.getElementById("main")!;
      const th = m.querySelector("[data-testid='desktop-list'] thead th")!.getBoundingClientRect();
      const bar = m.querySelector("[data-sticky-bar]");
      return Math.round(th.top - (bar ? bar.getBoundingClientRect().bottom : m.getBoundingClientRect().top));
    });
  const deep = () => page.evaluate(() => void (document.getElementById("main")!.scrollTop = 600));
  await deep();
  await expect.poll(async () => Math.abs(await gap())).toBeLessThanOrEqual(1);
  await page.getByTestId("toggle-bar").evaluate((b: HTMLElement) => b.click());
  await expect(page.locator("[data-sticky-bar]")).toHaveCount(0);
  await deep();
  await expect.poll(async () => Math.abs(await gap())).toBeLessThanOrEqual(1);
});

test("an action chip runs its command: nothing in the URL, nothing counted as a filter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/?action=1");
  await pinReady(page);
  const bar = page.locator("[data-sticky-bar]");
  for (const log of ["picked owner;", "picked owner;picked owner;"]) {
    await bar.getByRole("button", { name: "Thêm bộ lọc" }).click();
    await page.getByRole("menuitem", { name: "Người phụ trách" }).click();
    await expect(page.getByTestId("action-log")).toHaveText(log);
  }
  expect(new URL(page.url()).search).toBe("?action=1");
  await expect(bar.getByRole("button", { name: "Xoá lọc" })).toHaveCount(0);
});
