// A phone under the tab bar (tests/prerender-app, (phone)): "Giao diện" is an item of Settings with its own screen; a
// record is a full screen above the tab bar; an item's actions and labels in the two-column title row; rows whose
// controls move under the text instead of squeezing it. 375x667 (iPhone SE) is the short screen.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone`;
const open = async (browser: Browser, url: string, width = 375, height = 667, theme: "light" | "dark" = "light") => {
  // a context of its own: axe needs one
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 });
  await context.addInitScript((t) => window.localStorage.setItem("semi-theme", t), theme);
  const page = await context.newPage();
  await page.goto(`${APP}/${url}`);
  await page.waitForFunction((phone) => (window as unknown as { next?: unknown }).next !== undefined && (phone ? document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1 : true) && document.querySelectorAll("[data-semi=AppShell]").length === 1, width < 768);
  return page;
};
const tabBar = (page: Page) => page.locator("nav[data-semi=MobileTabBar]");
const row = (page: Page) => page.locator("[data-appearance-row]").filter({ visible: true });
const screen = (page: Page) => page.getByRole("dialog", { name: "Giao diện" });
// the app has no <title>; a DetailOverlay of plain text has a scroller nothing in it can focus (older than this, not fixed here)
const axe = async (page: Page) => (await new AxeBuilder({ page }).disableRules(["document-title", "scrollable-region-focusable"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
const bottom = (page: Page, selector: string) => page.locator(selector).filter({ visible: true }).first().evaluate((el) => el.getBoundingClientRect().bottom);
const barTop = (page: Page) => tabBar(page).evaluate((el) => el.getBoundingClientRect().top);

for (const [variant, path, where] of [["data", "settings", "the SubNav's last item"], ["flat", "report", "a row under the account"]] as const) {
  test(`Giao diện is ${where}: its own screen, by keyboard; the account menu keeps account things`, async ({ browser }) => {
    const page = await open(browser, `${variant}/${path}`);
    await expect(row(page)).toHaveCount(1);
    await expect(row(page)).toHaveText("Giao diện");
    await page.getByRole("button", { name: /^Tài khoản: Lan Anh/ }).filter({ visible: true }).click();
    await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("menuitemradio")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await row(page).focus();
    await page.keyboard.press("Enter");
    await expect(screen(page)).toBeVisible();
    await expect(page).toHaveURL(/appearance=1/);
    // above the tab bar, which stays
    expect(await screen(page).evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual((await barTop(page)) + 0.5);
    const theme = screen(page).getByRole("radiogroup", { name: "Chế độ màu" });
    await theme.getByRole("radio", { name: "Sáng" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(theme.getByRole("radio", { name: "Tối" })).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(screen(page).getByRole("radiogroup", { name: "Ngôn ngữ" }).getByRole("radio", { name: "Tiếng Việt" })).toBeChecked();
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(screen(page)).toHaveCount(0);
    await expect(page).not.toHaveURL(/appearance/);
    await expect(row(page)).toBeFocused();
    // the browser's Back leaves it too
    await page.keyboard.press("Enter");
    await expect(screen(page)).toBeVisible();
    await page.goBack();
    await expect(screen(page)).toHaveCount(0);
  });
}

test("on a wide screen the theme and the preferences stay in the account menu, with no item in Settings", async ({ browser }) => {
  const page = await open(browser, "data/settings?appearance=1", 1280, 800);
  await expect(page.locator("[data-appearance-row]").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /^Tài khoản: Lan Anh/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Tối" })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: a DetailOverlay is a full screen above a tab bar that stays usable`, async ({ browser }) => {
    const page = await open(browser, "data/orders", 375, 667, theme);
    const opener = page.getByRole("button", { name: "Xem nhanh" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const record = page.getByRole("dialog");
    await expect(record).toBeVisible();
    await expect(record).not.toHaveAttribute("aria-modal", "true");
    const box = (await record.boundingBox())!;
    expect([box.x, box.y, box.width]).toEqual([0, 0, 375]);
    expect(Math.abs(box.y + box.height - (await barTop(page)))).toBeLessThanOrEqual(1);
    // the actions above the bar, and room left for the record
    expect(await bottom(page, "[data-detail-actions]")).toBeLessThanOrEqual((await barTop(page)) + 0.5);
    expect(await record.locator("[data-detail-header] + div").evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(400);
    // the rest of the page is inert, the tab bar is not
    expect(await page.evaluate(() => [Boolean(document.querySelector("main")!.closest("[inert]")), Boolean(document.querySelector("nav[data-semi=MobileTabBar]")!.closest("[inert]"))])).toEqual([true, false]);
    expect(await axe(page)).toEqual([]);
    // by keyboard: back from the first control is the tab bar
    await record.getByRole("button", { name: "Đóng" }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("nav[data-semi=MobileTabBar]")))).toBe(true);
    await record.getByRole("button", { name: "Đóng" }).focus();
    await page.keyboard.press("Escape");
    await expect(record).toHaveCount(0);
    await expect(opener).toBeFocused();
    expect(await page.locator("[inert]").count()).toBe(0);
    await page.keyboard.press("Enter");
    await tabBar(page).getByRole("link", { name: "Báo cáo" }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.locator("[inert]").count()).toBe(0);
  });
}

test('the "Menu" tab\'s sheet lies over an open record, above the bar', async ({ browser }) => {
  const page = await open(browser, "flat/orders");
  await page.getByRole("button", { name: "Xem nhanh" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await tabBar(page).getByRole("button", { name: "Menu" }).click();
  const sheet = page.locator("[data-more-sheet]");
  await expect(sheet).toBeVisible();
  expect(await bottom(page, "[data-more-sheet]")).toBeLessThanOrEqual((await barTop(page)) + 0.5);
  await sheet.getByRole("link", { name: "Hộp thư" }).click(); // hit-testable: nothing of the record covers it
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const [width, height] of [[320, 568], [375, 667], [430, 932]] as const) {
  test(`${width}x${height}: a ListReaderLayout record is edge to edge down to the tab bar, with no title row`, async ({ browser }) => {
    const page = await open(browser, "data/history?sub=all&open=all-a", width, height);
    const pane = page.locator("[data-reader-pane]").filter({ visible: true });
    await expect(pane).toBeVisible();
    await expect(page.locator("[data-page-title-row]").filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tin nhắn mới" }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Về danh sách/ }).filter({ visible: true })).toHaveCount(1);
    const box = (await pane.boundingBox())!;
    expect([box.x, box.y, box.width]).toEqual([0, 0, width]);
    expect(Math.abs(box.height - (await barTop(page)))).toBeLessThanOrEqual(1);
    expect(await pane.evaluate((el) => [getComputedStyle(el).borderTopWidth, getComputedStyle(el).borderTopLeftRadius])).toEqual(["0px", "0px"]);
    await page.getByRole("button", { name: /^Về danh sách/ }).filter({ visible: true }).click();
    await expect(page.locator("[data-page-title-row]").filter({ visible: true })).toHaveCount(1);
  });
}

for (const width of [320, 375, 390, 430]) {
  test(`${width}px: an item's own actions keep their label, and are not on the list screen; rows stay readable`, async ({ browser }) => {
    const page = await open(browser, "data/settings", width, 667);
    const invite = page.getByRole("button", { name: "Mời người" });
    await expect(page.locator("[data-item-screen-actions]")).toHaveCount(0); // the first item has none
    await page.locator("[data-page-subnav]").getByRole("button", { name: "Nhân viên" }).click();
    await expect(invite).toBeVisible();
    expect((await invite.boundingBox())!.width).toBeGreaterThan(90);
    await expect(page.locator("[data-page-title-row][data-nav-compact]")).toHaveCount(0);
    // the controls went under the text: the email is one line
    for (const email of ["linh@gommoc.example.com", "tung@gommoc.example.com"]) {
      const text = page.getByText(email);
      expect(await text.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThan(1.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    expect(await axe(page)).toEqual([]);
    await page.getByRole("button", { name: /^Về danh sách/ }).click();
    await expect(invite).toBeHidden();
  });
}
