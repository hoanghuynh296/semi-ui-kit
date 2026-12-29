// Phone headers (owner rules H1-H4, D1-D4, F4-F6): a record and a thread have the actions on top and the title large in
// the body; a form has Submit at the header's right. 375x667 (iPhone SE) and 320; from md nothing changes.
// tests/prerender-app (phone).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const PHONES = [[375, 667], [320, 568]] as const;
const open = async (browser: Browser, url: string, width = 375, height = 667) => {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 });
  const page = await context.newPage();
  await page.goto(`${APP}/${url}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("[data-semi=AppShell]").length === 1);
  await waitStreamSwapped(page);
  return page;
};
const box = async (l: Locator) => (await l.boundingBox())!;
const scrollTo = (l: Locator, y: number) => l.evaluate((el, top) => (el.scrollTop = top), y);
// the app has no <title>; a record over its page has no h1 of its own (both older than this)
const axe = async (page: Page) => (await new AxeBuilder({ page }).disableRules(["document-title", "scrollable-region-focusable", "page-has-heading-one"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const tabTo = async (page: Page, target: Locator) => {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
};

/** One row: back at the left, then more, then the main action at the right edge. A Modal's head keeps its own padding. */
async function oneRow(header: Locator, back: Locator, more: Locator, main: Locator, width: number, tallest = 57) {
  const [h, b, m, a] = [await box(header), await box(back), await box(more), await box(main)];
  expect(h.height).toBeLessThanOrEqual(tallest);
  expect(b.x + b.width).toBeLessThan(m.x);
  expect(m.x + m.width).toBeLessThanOrEqual(a.x);
  expect(width - (a.x + a.width)).toBeLessThanOrEqual(20);
  for (const each of [m, a]) expect(Math.abs(each.y + each.height / 2 - (b.y + b.height / 2))).toBeLessThanOrEqual(1);
}

/** The header's copy: one line each, cut, shown only once the large title is gone; the header keeps its height. */
async function collapses(header: Locator, scroller: Locator, title: string, sub: string) {
  const copy = header.locator("[data-bar-title]");
  await expect(copy).toHaveCSS("opacity", "0");
  const before = (await box(header)).height;
  await scrollTo(scroller, 400);
  await expect(copy).toHaveCSS("opacity", "1");
  await expect(copy).toHaveText(title);
  await expect(header.locator("[data-bar-sub]")).toHaveText(sub);
  for (const line of [copy, header.locator("[data-bar-sub]")]) await expect(line).toHaveCSS("text-overflow", "ellipsis");
  expect((await box(header)).height).toBe(before);
}

for (const [width, height] of PHONES) {
  test(`${width}: a record has ⋯ and the main action on top, the title large in the body, ‹ › at the bottom`, async ({ browser }) => {
    const page = await open(browser, "orders", width, height);
    await page.getByRole("button", { name: "Xem nhanh" }).click();
    const record = page.getByRole("dialog", { name: "Đơn DH-1" });
    const header = record.locator("[data-detail-header]");
    await oneRow(header, header.getByRole("button", { name: "Đóng" }), header.getByRole("button", { name: "Thao tác khác" }), header.getByRole("button", { name: "Giao hàng" }), width);
    const large = record.locator("[data-detail-large-title]");
    await expect(large.getByRole("heading", { level: 2 })).toHaveText("Đơn DH-1");
    await expect(large).toContainText("Cửa hàng Minh An · 09:12");
    expect((await box(large)).y).toBeGreaterThanOrEqual((await box(header)).height);
    // the stepper is the pill at the bottom, not in the header
    await expect(header.getByRole("button", { name: /Mục (trước|sau)/ })).toHaveCount(0);
    const pill = record.locator("[data-detail-pill] [data-detail-nav]");
    const at = await box(pill);
    expect(at.y).toBeGreaterThan(height - 90);
    expect(Math.abs(at.x + at.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(await axe(page)).toEqual([]);
    expect(await sideways(page)).toBe(0);
    const scroller = record.locator("[data-detail-scroll]").first().locator("..");
    await collapses(header, scroller, "Đơn DH-1", "Cửa hàng Minh An · 09:12");
    // at the end the content is clear of the pill
    await scrollTo(scroller, 5000);
    expect((await box(record.getByText("Dòng 20 của đơn"))).y + 24).toBeLessThanOrEqual((await box(pill)).y);
    // by keyboard: the pill's next, then focus goes to the previous one at the end
    const next = pill.getByRole("button", { name: "Mục sau" });
    await tabTo(page, next);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Đơn DH-2" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Mục trước" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Đơn DH-1" })).toBeVisible();
    // and the header's actions
    const more = page.getByRole("dialog").getByRole("button", { name: "Thao tác khác" });
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Xoá đơn" })).toBeVisible();
  });

  test(`${width}: a thread has Back, ⋯ and Reply on top and the name large under them`, async ({ browser }) => {
    const page = await open(browser, "inbox", width, height);
    await page.getByRole("button", { name: "Thư đầu" }).click();
    const header = page.locator("[data-reader-header]");
    const back = header.getByRole("button", { name: "Về danh sách" });
    const more = header.getByRole("button", { name: "Thao tác khác" });
    const reply = header.getByRole("button", { name: "Trả lời" });
    await oneRow(header, back, more, reply, width);
    const title = page.locator("[data-reader-title]");
    await expect(title.getByRole("heading", { level: 2, name: "Cửa hàng Minh An" })).toBeVisible();
    await expect(title).toContainText("Đổi lịch giao đơn · 09:12");
    expect((await box(title)).y).toBeGreaterThanOrEqual((await box(header)).height - 1);
    expect(await axe(page)).toEqual([]);
    expect(await sideways(page)).toBe(0);
    await collapses(header, page.locator("[data-reader-pane]"), "Cửa hàng Minh An", "Đổi lịch giao đơn · 09:12");
    expect((await box(header)).y).toBe(0);
    await back.focus();
    await page.keyboard.press("Tab");
    await expect(more).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(reply).toBeFocused();
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(header).toHaveCount(0);
  });

  test(`${width}: a page with a back button has its actions on top, the title large, and keeps both once scrolled`, async ({ browser }) => {
    const page = await open(browser, "orders/dh-1042", width, height);
    const row = page.locator("[data-page-title-row]");
    const back = row.locator("[data-shell-back]");
    const more = page.getByRole("button", { name: "Thao tác khác" });
    const main = page.getByRole("button", { name: "Giao hàng" });
    await oneRow(row.locator("[data-page-actions]"), back, more, main, width);
    const h1 = page.getByRole("heading", { level: 1, name: "DH-1042" });
    expect((await box(h1)).y).toBeGreaterThanOrEqual((await box(back)).y + (await box(back)).height - 1);
    expect(await axe(page)).toEqual([]);
    await more.focus();
    await scrollTo(page.locator("#main"), 600);
    const bar = page.locator("[data-shell-bar]");
    await expect(bar.locator("[data-bar-title]")).toHaveText("DH-1042");
    await expect(bar.locator("[data-bar-title]")).toHaveCSS("opacity", "1");
    // the same buttons, moved: the focused one keeps the focus
    await expect(more).toBeFocused();
    await oneRow(bar, bar.getByRole("link", { name: "Quay lại: Đơn hàng" }), bar.getByRole("button", { name: "Thao tác khác" }), bar.getByRole("button", { name: "Giao hàng" }), width);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "In phiếu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await scrollTo(page.locator("#main"), 0);
    await expect(bar).toBeHidden();
    await expect(row.getByRole("button", { name: "Giao hàng" })).toBeVisible();
    await expect(main).toHaveCount(1);
  });

  test(`${width}: a create screen has Submit and ⋯ beside the title, which stays; no Cancel, no thin bar`, async ({ browser }) => {
    const page = await open(browser, "orders/new", width, height);
    const row = page.locator("[data-page-title-row]");
    // no ‹ of the shell here: the header's own, which cancels
    const back = row.getByRole("button", { name: "Quay lại" });
    const more = row.getByRole("button", { name: "Thao tác khác" });
    const submit = row.getByRole("button", { name: "Tạo đơn" });
    await oneRow(row, back, more, submit, width);
    await expect(page.getByRole("button", { name: "Huỷ" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Bỏ đơn" })).toBeHidden();
    await expect(page.locator("[data-tab-bar]")).toBeHidden();
    expect(await axe(page)).toEqual([]);
    expect(await sideways(page)).toBe(0);
    await scrollTo(page.locator("#main"), 600);
    expect((await box(row)).y).toBe(0);
    await expect(page.getByRole("heading", { level: 1, name: "Tạo đơn" })).toBeInViewport();
    await expect(page.locator("[data-shell-bar]")).toBeHidden();
    // by keyboard: Submit submits the form, Enter in a field too
    const log = page.locator("[data-log]");
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(log).toHaveText("gửi");
    await page.getByRole("textbox", { name: "Ô 3" }).press("Enter");
    await expect(log).toHaveText("gửi, gửi");
    // ⋯: the rare actions, the destructive one last
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem")).toHaveText(["Lưu nháp", "Bỏ đơn"]);
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(log).toHaveText("gửi, gửi, bỏ");
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(log).toHaveText("gửi, gửi, bỏ, huỷ");
  });

  test(`${width}: a form Modal has × at the left, ⋯ and Submit at the right, and no footer`, async ({ browser }) => {
    const page = await open(browser, "compose", width, height);
    await page.getByRole("button", { name: "Soạn thư" }).click();
    const dialog = page.getByRole("dialog");
    const head = dialog.locator("[data-modal-head]");
    const close = head.getByRole("button", { name: "Đóng" });
    const more = head.getByRole("button", { name: "Thao tác khác" });
    const submit = head.getByRole("button", { name: "Gửi" });
    await expect(submit).toBeVisible();
    await oneRow(head, close, more, submit, width, 73); // the title stays on one line
    await expect(dialog.locator("[data-modal-foot]")).toBeHidden();
    await expect(dialog.getByRole("button", { name: "Huỷ" })).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
    await close.focus();
    await page.keyboard.press("Tab");
    await expect(more).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem")).toHaveText(["Lưu nháp", "Bỏ thư"]);
    await page.keyboard.press("Enter");
    const log = page.locator("[data-log]");
    await expect(log).toHaveText("nháp");
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(log).toHaveText("nháp, gửi");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
}

test("a screen with a back button: the form's Submit is beside the shell's ‹, a named Cancel goes into ⋯", async ({ browser }) => {
  const page = await open(browser, "orders/new?edit=1");
  const row = page.locator("[data-page-title-row]");
  await expect(row.getByRole("link", { name: "Quay lại: Đơn hàng" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Quay lại" })).toHaveCount(0);
  const h1 = page.getByRole("heading", { level: 1, name: "Tạo đơn" });
  await expect(row.getByRole("button", { name: "Lưu đơn" })).toBeVisible();
  // one row, not a page's large title under the actions
  expect(Math.abs((await box(h1)).y - (await box(row.getByRole("button", { name: "Lưu đơn" }))).y)).toBeLessThan(12);
  await expect(page.locator("[data-tab-bar]")).toBeHidden();
  await row.getByRole("button", { name: "Thao tác khác" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem")).toHaveText(["Lưu nháp", "Để sau", "Bỏ đơn"]);
});

test("from md the headers are as before: the actions in the record's side, the footer and the bottom bar", async ({ browser }) => {
  const page = await open(browser, "orders", 1280, 800);
  await page.getByRole("button", { name: "Xem nhanh" }).click();
  const record = page.getByRole("dialog", { name: "Đơn DH-1" });
  await expect(record.locator("[data-detail-pill], [data-detail-large-title]")).toHaveCount(0);
  await expect(record.locator("[data-detail-header]").getByRole("button", { name: "Mục sau" })).toBeVisible();
  await expect(record.locator("aside [data-detail-actions] button")).toHaveText(["Giao hàng", ""]);

  await page.goto(`${APP}/orders/new`);
  const bar = page.locator("[data-form-actions=page]");
  await expect(bar.getByRole("button")).toHaveText(["Bỏ đơn", "", "Huỷ", "Tạo đơn"]);
  await expect(page.locator("[data-form-header]").filter({ visible: true })).toHaveCount(0);

  await page.goto(`${APP}/compose`);
  await page.getByRole("button", { name: "Soạn thư" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("[data-modal-foot]").getByRole("button")).toHaveText(["Bỏ thư", "", "Huỷ", "Gửi"]);
  const [close, title] = [await box(dialog.getByRole("button", { name: "Đóng" })), await box(dialog.getByRole("heading", { level: 2 }))];
  expect(close.x).toBeGreaterThan(title.x);
  // and a phone that widens gets them back
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(dialog.locator("[data-modal-head]").getByRole("button", { name: "Gửi" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(dialog.locator("[data-modal-foot]").getByRole("button", { name: "Gửi" })).toBeVisible();
});
