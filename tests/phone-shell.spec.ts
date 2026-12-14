// A phone under the bottom tab bar has no header bar (C-105): the way back and the header's actions are in the title row,
// the account is on top of Settings, a title that scrolls away collapses into a thin bar. tests/prerender-app (phone).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone`;
const phone = (browser: Browser) => browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  // hydrated, and the streamed segment swapped in (until then a second copy of the shell sits in a hidden box)
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1);
};
const header = (page: Page) => page.locator("header[data-semi=RouteHeader]");
const assistant = (page: Page) => page.getByRole("button", { name: /^Trợ lý/ });
const bar = (page: Page) => page.locator("[data-shell-bar]");
const shown = (page: Page) => page.locator("[data-shell-container]");
const tab = (page: Page, name: string) => page.locator("nav[data-semi=MobileTabBar]").getByRole("link", { name });
const scrollDown = (page: Page) => page.locator("#main").evaluate((el) => (el.scrollTop = 600));

test("home: no header bar, its actions end the title row, and they keep their state across screens and widths", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  await expect(header(page)).toBeHidden();
  const title = page.locator("[data-page-title-row]");
  await expect(title.getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  await expect(title.getByRole("button", { name: "Tạo đơn" })).toBeVisible();
  // the account is not here, and no way back
  await expect(page.getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeHidden();
  await expect(page.locator("[data-shell-back]")).toHaveCount(0);
  await expect(page.locator("[data-shell-fallback]")).toBeHidden();

  // by keyboard
  await assistant(page).focus();
  await page.keyboard.press("Enter");
  await expect(assistant(page)).toHaveAccessibleName("Trợ lý 1");
  // another tab: not there; home again: the same instance
  await tab(page, "Đơn hàng").click();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await expect(assistant(page)).toHaveCount(0);
  await tab(page, "Trang chủ").click();
  await expect(assistant(page)).toHaveAccessibleName("Trợ lý 1");
  // wide: back in the route header, one instance
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(header(page).getByRole("button", { name: "Trợ lý 1" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(title.getByRole("button", { name: "Trợ lý 1" })).toBeVisible();
  await expect(header(page)).toBeHidden();
});

test("settings: the account row on top of the list, not on an item's screen", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/settings`);
  const row = page.getByRole("button", { name: "Tài khoản: Lan Anh" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("lan@semi.vn");
  // under the title, above the list
  const [title, box, list] = await Promise.all([page.getByRole("heading", { level: 1 }).boundingBox(), row.boundingBox(), page.locator("[data-page-subnav]").boundingBox()]);
  expect(box!.y).toBeGreaterThan(title!.y);
  expect(box!.y + box!.height).toBeLessThan(list!.y);
  expect(box!.width).toBeGreaterThan(340);
  await expect(assistant(page)).toHaveCount(0);
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await page.getByRole("button", { name: "Bảo mật" }).click();
  await expect(row).toBeHidden();
});

test("a deeper page: the parent crumb is the way back, and the title collapses into a thin bar", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/orders/dh-1042`);
  const back = page.locator("[data-page-title-row] [data-shell-back]");
  await expect(back).toHaveAccessibleName("Quay lại: Đơn hàng");
  const [b, h] = await Promise.all([back.boundingBox(), page.getByRole("heading", { level: 1, name: "DH-1042" }).boundingBox()]);
  expect(b!.width).toBeGreaterThanOrEqual(44);
  expect(b!.x + b!.width).toBeLessThanOrEqual(h!.x);
  // the back button's centre is on the centre of the title's first line, on touch and with a mouse in a narrow window
  const offCentre = (p: Page) =>
    p.evaluate(() => {
      const h1 = document.querySelector("[data-page-title-row] h1")!;
      const b = document.querySelector("[data-page-title-row] [data-shell-back]")!.getBoundingClientRect();
      const css = getComputedStyle(h1);
      return Math.abs(b.y + b.height / 2 - (h1.getBoundingClientRect().y + parseFloat(css.paddingTop) + parseFloat(css.lineHeight) / 2));
    });
  expect(await offCentre(page)).toBeLessThan(0.6);
  const mouse = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await ready(mouse, `${APP}/data/orders/dh-1042`);
  expect(await offCentre(mouse)).toBeLessThan(0.6);
  await mouse.close();
  await expect(bar(page)).toBeHidden();
  await scrollDown(page);
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).locator("[data-bar-title]")).toHaveText("DH-1042");
  await expect(bar(page).locator("[data-bar-title]")).toHaveCSS("opacity", "1");
  expect((await bar(page).boundingBox())!.height).toBe(44);
  await bar(page).getByRole("link", { name: "Quay lại: Đơn hàng" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/phone\/data\/orders\/?$/);
  await expect(bar(page)).toBeHidden();
  // a nav item's own screen has no way back, whatever group it is in
  await expect(page.locator("[data-shell-back]")).toHaveCount(0);
});

test("a route that names its record covers the tab bar; a nav item's screen scrolls its title away, with no bar", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const tabs = page.locator("[data-tab-bar]");
  await ready(page, `${APP}/data/orders/dh-1042`);
  await expect(tabs).toBeHidden();
  expect(await page.locator("[data-shell-card]").evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(667);
  await ready(page, `${APP}/data`);
  await expect(tabs).toBeVisible();
  // a dashboard: no search, no tab row, no way back
  await page.locator("[data-shell-container]").evaluate((el) => (el.style.minHeight = "1600px"));
  await scrollDown(page);
  await expect(page.getByRole("heading", { level: 1, name: "Tổng quan" })).not.toBeInViewport();
  await expect(bar(page)).toBeHidden();
  await page.close();
});

test("a create screen covers the tab bar; the same form marked as neither keeps it", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  await ready(page, `${APP}/data`);
  const column = page.locator("[data-shell-column]");
  // the marks FormActions puts on a page's create bar
  await column.locator("[data-shell-container]").evaluate((el) => el.insertAdjacentHTML("beforeend", '<div data-form-actions="page"></div>'));
  await expect(page.locator("[data-tab-bar]")).toBeVisible();
  await column.locator('[data-form-actions="page"]').evaluate((el) => el.setAttribute("data-form-screen", ""));
  await expect(page.locator("[data-tab-bar]")).toBeHidden();
  await page.close();
});

test("sticky tabs stick at the top with no thin bar; a SubpageToolbar scrolls away", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/report`);
  await scrollDown(page);
  await expect.poll(async () => Math.round((await page.locator("[data-sticky-tabs]").boundingBox())!.y)).toBe(0);
  await expect(page.locator("[data-sticky-tabs]")).toHaveAttribute("data-stuck", "");
  await expect(bar(page)).toBeHidden();
  await ready(page, `${APP}/data/toolbar`);
  await scrollDown(page);
  await expect(bar(page).locator("[data-bar-title]")).toHaveText("Sản phẩm");
  await expect.poll(async () => (await page.locator("[data-semi=SubpageToolbar]").boundingBox())!.y).toBeLessThan(0);
});

test("a page with no title of Semi's: the actions come at its top", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  await assistant(page).click();
  // the app's own home without a title row
  await ready(page, `${APP}/data/plain`);
  await expect(page.locator("[data-shell-fallback]")).toHaveCount(0);
  await ready(page, `${APP}/slot/plain`);
  await expect(shown(page).locator("[data-shell-account]")).toHaveCount(0);
});

test("no dashboard (homeId false): the actions and the app's own account are on Settings", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/slot`);
  await expect(assistant(page)).toHaveCount(0);
  await tab(page, "Cài đặt").click();
  await expect(page.locator("[data-page-title-row]").getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  const own = page.locator("[data-shell-account]").getByRole("button", { name: "Tài khoản riêng 0" });
  await own.click();
  await expect(page.getByRole("button", { name: "Tài khoản riêng 1" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(header(page).getByRole("button", { name: "Tài khoản riêng 1" })).toBeVisible();
});

test("no Settings item: the account stays with the actions on home", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/bare`);
  const title = page.locator("[data-page-title-row]");
  await expect(title.getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  await expect(title.getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeVisible();
});

test("an open record over the list has the screen: no title row, one way back", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/inbox`);
  await page.getByRole("button", { name: "Thư đầu" }).click();
  await expect(page.getByText("Nội dung thư")).toBeVisible();
  await expect(page.getByRole("button", { name: "Soạn" })).toBeHidden();
  await expect(page.locator("[data-shell-back]:visible")).toHaveCount(0);
  await expect(bar(page)).toBeHidden();
});

test("big tabs as the title hold the same, and from md nothing of this shows", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  for (const path of ["data", "data/orders/dh-1042", "data/settings", "data/views", "data/plain"]) {
    await ready(page, `${APP}/${path}`);
    await expect(header(page)).toBeVisible();
    await expect(page.locator("[data-shell-back]:visible, [data-shell-account]:visible, [data-shell-fallback]:visible, [data-shell-bar]:visible, [data-shell-actions]:visible")).toHaveCount(0);
  }
});

test("home with a page action: the header's actions take their own line above, the title and its action stay together", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  const row = page.locator("[data-page-title-row]");
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const [icon, title, action] = await Promise.all([
      assistant(page).boundingBox(),
      row.getByRole("heading", { level: 1 }).boundingBox(),
      row.getByRole("button", { name: "Tạo đơn" }).boundingBox(),
    ]);
    expect(icon!.y + icon!.height).toBeLessThanOrEqual(Math.min(title!.y, action!.y));
    expect(Math.abs(title!.y + title!.height / 2 - (action!.y + action!.height / 2))).toBeLessThan(2);
    for (const box of [icon!, action!]) expect(Math.abs(box.x + box.width - (width - 16))).toBeLessThan(2);
  }
});

test("settings: the account row is named with what it shows, and lists no Settings screen", async ({ browser }) => {
  // axe needs a page of a context of its own
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await ready(page, `${APP}/data/settings`);
  const row = page.getByRole("button", { name: "Tài khoản: Lan Anh, lan@semi.vn" });
  await expect(row).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('[data-shell-account="page"]').withRules(["label-content-name-mismatch"]).analyze();
  expect(axe.violations).toEqual([]);
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Trợ giúp" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Hồ sơ của tôi" })).toHaveCount(0);
  // from md the header's menu keeps it
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 800 });
  await header(page).getByRole("button", { name: "Tài khoản: Lan Anh" }).click();
  await expect(page.getByRole("menuitem", { name: "Hồ sơ của tôi" })).toBeVisible();
});

test("a two-column page: ?sub= is the Page's on every width, the list has no selection, marks share the icons' column", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/settings`);
  const nav = page.locator("[data-page-subnav]");
  const item = (name: string) => nav.getByRole("button", { name });
  await expect(nav.locator("[aria-current]")).toHaveCount(0);
  await expect(item("Hồ sơ")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  // the script of the server HTML is gone once React has hydrated: a client render never makes one
  await expect(page.locator("[data-page-column] > script")).toHaveCount(0);
  const lefts = await Promise.all(["Hồ sơ", "Bảo mật", "Nguồn"].map(async (n) => (await item(n).getByText(n).boundingBox())!.x));
  expect(new Set(lefts.map(Math.round)).size).toBe(1);
  await item("Bảo mật").click();
  await expect(page).toHaveURL(/\?sub=security$/);
  await expect(page.getByTestId("screen")).toHaveText("item");

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByTestId("screen")).toHaveText("both");
  await ready(page, `${APP}/data/settings`);
  await expect(item("Hồ sơ")).toHaveAttribute("aria-current", "true");
  await item("Bảo mật").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?sub=security$/);
  await page.getByRole("button", { name: "Sang Nguồn" }).click();
  await expect(page).toHaveURL(/\?sub=source$/);
  await page.reload();
  await expect(item("Nguồn")).toHaveAttribute("aria-current", "true");
});
