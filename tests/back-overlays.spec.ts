// Back and the edge swipe at phone width (docs/DESIGN_SYSTEM.md §4a History): whatever blocks the page closes and the page
// under it does not change; a step the kit added for itself is never a Back that shows nothing. tests/prerender-app
// /phone/data/back. Playwright's goBack is the browser's Back; iPhone's swipe itself is not tested here.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const REPORT = /\/report\/?$/;
const LIST = /\/back\/?$/;
const OVER = /\/back\/?\?sub=over$/;
const FORM = /\/back\/?\?sub=form$/;
const QUICK = /\/back\/?\?sub=quick$/;
const urlOf = (item: string) => (item === "Hồ sơ" ? FORM : item === "Mời" ? QUICK : OVER);

const col = (page: Page) => page.locator("[data-page-column]").filter({ visible: true });
const button = (page: Page, name: string) => col(page).getByRole("button", { name, exact: true });
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const ask = (page: Page, name: string | RegExp) => page.getByRole("alertdialog", { name });

/** Report, then the two-column page's list, then one item's screen: every Back has somewhere to go. */
async function open(browser: Browser, item = "Lớp phủ") {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(`${APP}/report`);
  await page.goto(`${APP}/back`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
  await col(page).locator("[data-page-subnav]").getByRole("button", { name: item }).click();
  await expect(page).toHaveURL(urlOf(item));
  return page;
}
/** Wait out the kit's own traversal and the moment an owner has to close. */
const settle = (page: Page) => page.waitForTimeout(300);
const back = async (page: Page) => {
  await page.goBack();
  await settle(page);
};
/** From the item's screen: one Back shows the list, the next one leaves. */
async function twoSteps(page: Page) {
  await back(page);
  await expect(page).toHaveURL(LIST);
  await back(page);
  await expect(page).toHaveURL(REPORT);
  await page.close();
}

for (const [trigger, name] of [["Mở hộp", "Hộp thư mới"], ["Mở sheet", "Bảng dưới"], ["Mở chat", "Trợ lý"]] as const) {
  test(`${name}: Back closes it and the page stays; closing by hand leaves no step`, async ({ browser }) => {
    const page = await open(browser);
    await button(page, trigger).click();
    await expect(dialog(page, name)).toBeVisible();
    await back(page);
    await expect(dialog(page, name)).toBeHidden();
    await expect(page).toHaveURL(OVER);

    await button(page, trigger).click();
    await dialog(page, name).getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(dialog(page, name)).toBeHidden();
    await settle(page);
    await expect(page).toHaveURL(OVER);
    await twoSteps(page);
  });
}

test("confirm dialog: Back is its cancel", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Xoá mục").click();
  await expect(ask(page, /^Xoá "mục"/)).toBeVisible();
  await back(page);
  await expect(ask(page, /^Xoá "mục"/)).toHaveCount(0);
  await expect(col(page).locator("[data-log]")).toHaveText("giữ lại");
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("stacked: a form that asks keeps its entry, one Back one layer", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở hộp").click();
  await page.getByRole("textbox", { name: "Nội dung" }).fill("Chào");
  const asking = ask(page, "Bỏ nháp?");
  await back(page); // the same as its ×: it asks
  await expect(asking).toBeVisible();
  await expect(dialog(page, "Hộp thư mới")).toBeVisible();
  await back(page); // the question only
  await expect(asking).toHaveCount(0);
  await expect(dialog(page, "Hộp thư mới")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nội dung" })).toHaveValue("Chào");
  await back(page);
  await asking.getByRole("button", { name: "Bỏ" }).click();
  await expect(dialog(page, "Hộp thư mới")).toBeHidden();
  await settle(page);
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("a busy dialog declines: it stays, the page stays, and closes on Back once free", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở hộp").click();
  await dialog(page, "Hộp thư mới").getByRole("button", { name: "Gửi" }).click();
  await back(page);
  await back(page);
  await expect(dialog(page, "Hộp thư mới")).toBeVisible();
  await expect(page).toHaveURL(OVER);
  await page.waitForTimeout(2500);
  await back(page);
  await expect(dialog(page, "Hộp thư mới")).toBeHidden();
  await twoSteps(page);
});

test("filter sheet: a level inside it is not history, Back closes the whole sheet", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở lọc").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /^Trạng thái/ }).click();
  await expect(dialog(page, "Trạng thái")).toBeVisible();
  await back(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("a record in the URL gets no second entry; a dialog over it closes alone", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở bản ghi").click();
  await expect(dialog(page, "Bản ghi 7")).toBeVisible();
  await dialog(page, "Bản ghi 7").getByRole("button", { name: "Sửa", exact: true }).click();
  await expect(dialog(page, "Sửa bản ghi")).toBeVisible();
  await back(page);
  await expect(dialog(page, "Sửa bản ghi")).toBeHidden();
  await expect(dialog(page, "Bản ghi 7")).toBeVisible();
  await back(page);
  await expect(dialog(page, "Bản ghi 7")).toBeHidden();
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("closing a dialog and the record under it in one handler leaves no step", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở bản ghi").click();
  await dialog(page, "Bản ghi 7").getByRole("button", { name: "Sửa", exact: true }).click();
  await dialog(page, "Sửa bản ghi").getByRole("button", { name: "Xong cả hai" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await settle(page);
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

/** A navigation from inside an overlay that closes it: it lands, and one Back returns to the item's screen. */
const navigations: [string, (page: Page) => Promise<void>][] = [
  ["a link in a dialog", async (page) => {
    await button(page, "Mở hộp").click();
    await page.getByRole("link", { name: "Đóng và sang báo cáo" }).click();
  }],
  ["router.push from a dialog", async (page) => {
    await button(page, "Mở hộp").click();
    await page.getByRole("button", { name: "Đóng rồi đẩy" }).click();
  }],
  ["a link in a sheet", async (page) => {
    await button(page, "Mở sheet").click();
    await page.getByRole("link", { name: "Liên kết trong sheet" }).click();
  }],
  ["router.push from a sheet", async (page) => {
    await button(page, "Mở sheet").click();
    await page.getByRole("button", { name: "Đẩy từ sheet" }).click();
  }],
  ["router.push from a menu sheet", async (page) => {
    await button(page, "Thêm").click();
    await page.getByRole("menuitem", { name: "Sang báo cáo" }).click();
  }],
  ["router.push after a confirm", async (page) => {
    await button(page, "Xoá rồi đi").click();
    await ask(page, /^Xoá "mục"/).getByRole("button", { name: "Xoá" }).click();
  }],
  ["a link that leaves the dialog to unmount with the page", async (page) => {
    await button(page, "Mở hộp").click();
    await page.getByRole("link", { name: "Sang báo cáo, không đóng" }).click();
  }],
  ["a full page load from a dialog", async (page) => {
    await button(page, "Mở hộp").click();
    await page.getByRole("link", { name: "Tải trang khác" }).click();
  }],
];
for (const [name, go] of navigations) {
  test(`navigation: ${name} lands and Back is one press`, async ({ browser }) => {
    const page = await open(browser);
    await go(page);
    await expect(page).toHaveURL(/\/report\/?(\?full=1)?$/);
    await settle(page);
    await expect(page).toHaveURL(/\/report\/?(\?full=1)?$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await back(page);
    await expect(page).toHaveURL(OVER);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await twoSteps(page);
  });
}

test("a menu sheet: Back closes it; a dialog and a record opened from it have one entry each", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Thêm").click();
  await back(page);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page).toHaveURL(OVER);
  await button(page, "Thêm").click();
  await page.getByRole("menuitem", { name: "Mở hộp từ menu" }).click();
  await settle(page);
  await back(page);
  await expect(dialog(page, "Hộp thư mới")).toBeHidden();
  await expect(page).toHaveURL(OVER);
  await button(page, "Thêm").click();
  await page.getByRole("menuitem", { name: "Mở bản ghi từ menu" }).click();
  await expect(dialog(page, "Bản ghi 8")).toBeVisible();
  await back(page);
  await expect(dialog(page, "Bản ghi 8")).toBeHidden();
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

for (const [name, finish] of [["save", "Lưu"], ["cancel", "Huỷ"], ["typing back", ""]] as const) {
  test(`two-column form: after ${name}, one Back shows the list`, async ({ browser }) => {
    const page = await open(browser, "Hồ sơ");
    const field = page.getByRole("textbox", { name: "Họ tên" });
    await field.fill("An");
    await expect.poll(() => page.evaluate(() => (history.state as Record<string, unknown>).__semiUnsavedGuard)).toBe(true);
    if (finish) await button(page, finish).click();
    else await field.fill("Hoài An");
    await settle(page);
    await expect(page).toHaveURL(FORM);
    expect(await page.evaluate(() => (history.state as Record<string, unknown>).__semiUnsavedGuard)).toBeUndefined();
    await twoSteps(page);
  });
}

test("two-column form: a save that navigates in the same handler lands, Back is one press", async ({ browser }) => {
  const page = await open(browser, "Hồ sơ");
  await page.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await button(page, "Lưu rồi đi").click();
  await expect(page).toHaveURL(REPORT);
  await settle(page);
  await expect(page).toHaveURL(REPORT);
  await back(page);
  await expect(page).toHaveURL(FORM);
  await twoSteps(page);
});

// X1 (§9b): unsaved values are asked about where they are, the same on a phone and on a desktop.
test("two-column form, dirty: the way back to the list asks; stay keeps the form, leave shows the list; Back out of the page asks too", async ({ browser }) => {
  const page = await open(browser, "Hồ sơ");
  const field = page.getByRole("textbox", { name: "Họ tên" });
  await field.fill("An");
  await back(page);
  await expect(ask(page, "Rời khỏi trang?")).toBeVisible();
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Ở lại" }).click();
  await settle(page);
  await expect(page).toHaveURL(FORM);
  await expect(field).toHaveValue("An");
  await back(page);
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Rời đi" }).click();
  await settle(page);
  await expect(page).toHaveURL(LIST);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  // on the list nothing is typed: the next Back leaves the page without a question
  await back(page);
  await expect(page).toHaveURL(REPORT);
  await page.close();
});

test("two-column form, dirty: the header's back button asks the same", async ({ browser }) => {
  const page = await open(browser, "Hồ sơ");
  await page.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await col(page).locator("[data-page-subnav-back] button").click();
  await expect(ask(page, "Rời khỏi trang?")).toBeVisible();
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Ở lại" }).click();
  await settle(page);
  await expect(page).toHaveURL(FORM);
  await col(page).locator("[data-page-subnav-back] button").click();
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Rời đi" }).click();
  await settle(page);
  await expect(page).toHaveURL(LIST);
  await page.close();
});

/** The same page on a desktop: the SubNav sits beside the item, the first item shows. */
async function openWide(browser: Browser, item: string) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${APP}/back`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
  await col(page).locator("[data-page-subnav]").getByRole("link", { name: item }).or(col(page).locator("[data-page-subnav]").getByRole("button", { name: item })).first().click();
  await expect(page).toHaveURL(urlOf(item));
  return page;
}
const nav = (page: Page, item: string) => col(page).locator("[data-page-subnav]").getByRole("button", { name: item });

test("two-column form, dirty, desktop: another item asks, by mouse and by keyboard; its values never make a later item ask", async ({ browser }) => {
  const page = await openWide(browser, "Hồ sơ");
  const field = page.getByRole("textbox", { name: "Họ tên" });
  await field.fill("An");
  // the keyboard path: focus the item, Enter; Escape is Ở lại
  await nav(page, "Lớp phủ").focus();
  await page.keyboard.press("Enter");
  await expect(ask(page, "Rời khỏi trang?")).toBeVisible();
  await page.keyboard.press("Escape");
  await settle(page);
  await expect(page).toHaveURL(FORM);
  await expect(field).toHaveValue("An");
  await nav(page, "Mời").click();
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Rời đi" }).click();
  await settle(page);
  await expect(page).toHaveURL(QUICK);
  // the form is gone with its values: the other items do not ask
  await nav(page, "Lớp phủ").click();
  await settle(page);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page).toHaveURL(OVER);
  await page.close();
});

test("two-column form, dirty, desktop: Rời đi on the keyboard (Enter on the confirm button) moves on; a clean form asks nothing", async ({ browser }) => {
  const page = await openWide(browser, "Hồ sơ");
  await nav(page, "Mời").click(); // clean: no question
  await expect(page).toHaveURL(QUICK);
  await nav(page, "Hồ sơ").click();
  await page.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await nav(page, "Lớp phủ").click();
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Rời đi" }).focus();
  await page.keyboard.press("Enter");
  await settle(page);
  await expect(page).toHaveURL(OVER);
  await page.close();
});

test("a quick input (one field, no guard) is discarded silently: another item and Back never ask", async ({ browser }) => {
  const page = await open(browser, "Mời");
  await page.getByRole("textbox", { name: "Email mời" }).fill("an@example.com");
  await back(page);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page).toHaveURL(LIST);
  await back(page);
  await expect(page).toHaveURL(REPORT);
  const wide = await openWide(browser, "Mời");
  await wide.getByRole("textbox", { name: "Email mời" }).fill("an@example.com");
  await nav(wide, "Lớp phủ").click();
  await settle(wide);
  await expect(wide.getByRole("alertdialog")).toHaveCount(0);
  await expect(wide).toHaveURL(OVER);
  await wide.close();
  await page.close();
});

// A reload, or a tab the browser restored, stands on the entry the overlay or the guard had pushed: it is left at once, so
// the first Back shows the list (`twoSteps`), and Forward does not stop on it again.
const marks = (page: Page) => page.evaluate(() => Object.keys(history.state ?? {}).filter((k) => ["__semiLayer", "__semiAbove", "__semiUnsavedGuard"].includes(k)));
async function reload(page: Page) {
  await page.reload();
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
  await settle(page);
}
async function landed(page: Page, url: RegExp = OVER) {
  await expect(page).toHaveURL(url);
  await expect(page.locator("[role=dialog], [role=alertdialog], [role=menu]").filter({ visible: true })).toHaveCount(0);
  expect(await marks(page)).toEqual([]);
  expect(await page.evaluate(() => history.scrollRestoration)).toBe("auto");
  await page.goForward();
  await settle(page);
  await expect(page).toHaveURL(url);
  expect(await marks(page)).toEqual([]);
}

const leftOpen: [string, (page: Page) => Promise<void>][] = [
  ["a chat", (page) => button(page, "Mở chat").click()],
  ["a modal", (page) => button(page, "Mở hộp").click()],
  ["a bottom sheet", (page) => button(page, "Mở sheet").click()],
  ["a filter sheet", (page) => button(page, "Mở lọc").click()],
  ["a menu sheet", (page) => button(page, "Thêm").click()],
  ["a confirm", (page) => button(page, "Xoá mục").click()],
  ["a confirm over a modal", async (page) => {
    await button(page, "Mở hộp").click();
    await page.getByRole("textbox", { name: "Nội dung" }).fill("Chào");
    await dialog(page, "Hộp thư mới").getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(ask(page, "Bỏ nháp?")).toBeVisible();
  }],
];
for (const [name, show] of leftOpen) {
  test(`reload with ${name} open: one Back still shows a change, and the app's own state stays`, async ({ browser }) => {
    const page = await open(browser);
    await page.evaluate(() => history.replaceState({ ...history.state, appOwn: 1 }, ""));
    await show(page);
    await settle(page);
    expect(await marks(page)).not.toEqual([]);
    await reload(page);
    await landed(page);
    expect(await page.evaluate(() => (history.state as { appOwn?: number }).appOwn)).toBe(1);
    await twoSteps(page);
  });
}

test("reload with a record in the URL: it stays open, and Back closes it", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở bản ghi").click();
  await reload(page);
  await expect(dialog(page, "Bản ghi 7")).toBeVisible();
  await back(page);
  await expect(dialog(page, "Bản ghi 7")).toBeHidden();
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("reload with a dialog over a record: the record stays, one Back closes it", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở bản ghi").click();
  await dialog(page, "Bản ghi 7").getByRole("button", { name: "Sửa", exact: true }).click();
  await settle(page);
  await reload(page);
  await expect(dialog(page, "Bản ghi 7")).toBeVisible();
  await expect(dialog(page, "Sửa bản ghi")).toHaveCount(0);
  expect(await marks(page)).toEqual([]);
  await back(page);
  await expect(dialog(page, "Bản ghi 7")).toBeHidden();
  await expect(page).toHaveURL(OVER);
  await twoSteps(page);
});

test("reload with a dirty form: the guard's entry goes too", async ({ browser }) => {
  const page = await open(browser, "Hồ sơ");
  page.on("dialog", (d) => void d.accept()); // the browser's own "leave the page?"
  await page.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await expect.poll(() => marks(page)).toContain("__semiUnsavedGuard");
  await reload(page);
  await landed(page, FORM);
  await twoSteps(page);
});

test("reload after the app rewrote the overlay's entry (router.refresh, a filter): the query stays, no dead Back", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở hộp").click();
  await settle(page);
  await page.evaluate(() => history.replaceState(null, "", "?sub=over&q=1")); // drops the kit's mark
  await expect.poll(() => marks(page)).toEqual(["__semiAbove"]); // noted again, at once
  await reload(page);
  await landed(page, /\/back\/?\?sub=over&q=1$/);
  await twoSteps(page);
});

test("a tab restored on the overlay's entry (a new document there): no dead Back", async ({ browser }) => {
  const page = await open(browser);
  await button(page, "Mở hộp").click();
  await settle(page);
  // Playwright's Chromium has no back/forward cache: coming back loads the entry anew, as a restored tab does
  await page.goto(`${APP}/report?full=1`);
  await page.goBack();
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
  await settle(page);
  await expect(page).toHaveURL(OVER);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await marks(page)).toEqual([]);
  await twoSteps(page);
});

const shellPage = async (browser: Browser, first: string, second: string) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}${first}`);
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}${second}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined);
  await waitStreamSwapped(page);
  return page;
};

test("the phone nav drawer: Back closes it whole from a level inside, and its link lands with one step back", async ({ browser }) => {
  const page = await shellPage(browser, "/shell/a", "/shell/b");
  const menu = page.getByRole("button", { name: "Mở menu" });
  const drawer = dialog(page, "Prerender");
  await menu.click();
  await drawer.getByRole("button", { name: /^Orders/ }).click(); // a level
  await back(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/shell\/b\/?$/);
  await menu.click();
  await drawer.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/shell\/a\/?$/);
  await settle(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await back(page);
  await expect(page).toHaveURL(/\/shell\/b\/?$/);
  await back(page);
  await expect(page).toHaveURL(/\/shell\/a\/?$/);
  await page.close();
});

test("the tab bar's Menu sheet: Back closes it, and its link lands with one step back", async ({ browser }) => {
  const page = await shellPage(browser, "/phone/flat/report", "/phone/flat/orders");
  const tab = page.locator("nav[data-semi=MobileTabBar]").getByRole("button", { name: /^Menu/ });
  const sheet = page.locator("[data-more-sheet]");
  await tab.click();
  await expect(sheet).toBeVisible();
  await back(page);
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/\/orders\/?$/);
  await tab.click();
  await sheet.getByRole("link", { name: "Hộp thư" }).click();
  await expect(page).toHaveURL(/\/inbox\/?$/);
  await settle(page);
  await expect(sheet).toHaveCount(0);
  await back(page);
  await expect(page).toHaveURL(/\/orders\/?$/);
  await back(page);
  await expect(page).toHaveURL(/\/report\/?$/);
  await page.close();
});

// Page enter x the guard (X1 x X5): answering "Ở lại" stays on the page, so nothing rises in again.
const entering = (page: Page) => page.evaluate(() => document.querySelectorAll('[data-motion-enter="active"]').length + document.getAnimations().filter((a) => "animationName" in a && (a as CSSAnimation).animationName === "semi-page-in").length);
const enterDone = (page: Page) => page.waitForFunction(() => document.querySelectorAll('[data-motion-enter="active"]').length === 0, undefined, { timeout: 5000 });

test("page enter and the guard: Ở lại plays nothing (a SubNav choice on a desktop, Back on a phone), Rời đi is a new page", async ({ browser }) => {
  const wide = await openWide(browser, "Hồ sơ");
  await wide.evaluate(() => localStorage.setItem("semi-page-motion", "on")); // the page change animation is a setting, off until chosen
  await wide.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await enterDone(wide);
  await nav(wide, "Lớp phủ").click();
  await ask(wide, "Rời khỏi trang?").getByRole("button", { name: "Ở lại" }).click();
  await settle(wide);
  await expect(wide).toHaveURL(FORM);
  expect(await entering(wide)).toBe(0);
  // the control: agreeing to leave is a new page, and the check sees it
  await nav(wide, "Lớp phủ").click();
  await ask(wide, "Rời khỏi trang?").getByRole("button", { name: "Rời đi" }).click();
  await expect(wide).toHaveURL(OVER);
  await expect.poll(() => entering(wide)).toBeGreaterThan(0);
  await wide.close();

  const page = await open(browser, "Hồ sơ");
  await page.evaluate(() => localStorage.setItem("semi-page-motion", "on"));
  await page.getByRole("textbox", { name: "Họ tên" }).fill("An");
  await enterDone(page);
  await back(page);
  await ask(page, "Rời khỏi trang?").getByRole("button", { name: "Ở lại" }).click();
  await settle(page);
  await expect(page).toHaveURL(FORM);
  expect(await entering(page)).toBe(0);
  await page.close();
});

test("Modal history: one entry by default, none with history={false}", async ({ page }) => {
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/modal-history`);
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber$")));
  const before = await page.evaluate(() => history.length);
  await page.getByRole("button", { name: "Mở có lịch sử" }).click();
  await expect(page.getByRole("dialog", { name: "Có lịch sử" })).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "Có lịch sử" })).toBeHidden();
  await page.getByRole("button", { name: "Mở không lịch sử" }).click();
  await expect(page.getByRole("dialog", { name: "Không lịch sử" })).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(before + 1); // the first dialog's entry is still the tail; nothing was added
});

test("the tab bar's Menu sheet is a dialog: focus goes in, Escape closes it", async ({ browser }) => {
  const page = await shellPage(browser, "/phone/flat/report", "/phone/flat/orders");
  const tab = page.locator("nav[data-semi=MobileTabBar]").getByRole("button", { name: /^Menu/ });
  const sheet = page.locator("[data-more-sheet]");
  await tab.click();
  await expect(sheet).toHaveAttribute("role", "dialog");
  await expect(sheet).toHaveAttribute("aria-label", /.+/);
  await expect.poll(() => sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.close();
});
