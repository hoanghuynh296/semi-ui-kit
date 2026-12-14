// A two-column page's SubNav is the page's main screen on a phone (C-102): the list of its items, then one item's
// screen with a way back. Route items (tests/prerender-app (subnav), under the bottom tab bar) and in-page items
// (/demo/list-reader/, `?sub=`).
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}`;
const phone = (browser: Browser) => browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** The screen the server HTML showed before React ran (the inline script), and the screen now. */
async function firstScreen(page: Page) {
  return page.evaluate(() => (window as unknown as { __firstScreen?: string | null }).__firstScreen);
}
async function recordFirstScreen(page: Page) {
  // the first screen set, and only when an inline script set it (in the server HTML, before React ran)
  await page.addInitScript(() => {
    const w = window as unknown as { __firstScreen?: string | null };
    const set = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name: string, value: string) {
      if (name === "data-sub-screen" && !("__firstScreen" in w)) w.__firstScreen = document.currentScript ? value : `late ${value}`;
      return set.call(this, name, value);
    };
  });
}
const shown = (page: Page) => page.locator("[data-page-column]").filter({ visible: true });
const hydrated = (page: Page) => page.waitForFunction(() => document.querySelector("[data-page-column][data-sub-screen]") && (window as unknown as { next?: unknown }).next !== undefined);

test("route items: the area opens on the list, a tap opens the item, Back returns; a deep link opens the item", async ({ browser }) => {
  const page = await phone(browser);
  await recordFirstScreen(page);
  await page.goto(`${APP}/subnav-settings`);
  expect(await firstScreen(page)).toBe("list");
  const col = shown(page);
  const nav = col.locator("[data-page-subnav]");
  await expect(nav).toBeVisible();
  await expect(col.locator("[data-page-main]")).toBeHidden();
  // the title row and its action stay; rows end with a chevron, the count kept
  await expect(col.getByRole("heading", { level: 1, name: "Cài đặt" })).toBeVisible();
  await expect(col.getByRole("button", { name: "Mời thành viên" })).toBeVisible();
  await expect(nav.getByRole("link", { name: /Thanh toán\s*2/ })).toBeVisible();
  await expect(nav.locator("svg.block, svg:visible").last()).toBeVisible();
  await hydrated(page);
  await nav.getByRole("link", { name: /Bảo mật/ }).click();
  await expect(page).toHaveURL(/\/subnav-settings\/security\/?$/);
  await expect(shown(page).getByTestId("item-body")).toHaveText("Nội dung Bảo mật");
  await expect(shown(page).locator("[data-page-subnav]")).toBeHidden();
  const back = shown(page).getByRole("button", { name: "Về danh sách: Bảo mật" });
  await expect(back).toBeFocused();
  // the way back is the browser's Back: no new entry
  await back.press("Enter");
  await expect(page).toHaveURL(/\/subnav-settings\/?$/);
  await expect(shown(page).locator("[data-page-subnav]")).toBeVisible();
  await page.goForward();
  await expect(shown(page).getByTestId("item-body")).toHaveText("Nội dung Bảo mật");
  await page.goBack();
  await expect(shown(page).locator("[data-page-main]")).toBeHidden();

  // a deep link: the item, from the server HTML on; its back names the list in the URL (`?sub=`)
  await page.goto(`${APP}/subnav-settings/billing`);
  expect(await firstScreen(page)).toBe("item");
  await expect(shown(page).getByTestId("item-body")).toHaveText("Nội dung Thanh toán");
  await hydrated(page);
  await shown(page).getByRole("button", { name: "Về danh sách: Thanh toán" }).click();
  await expect(page).toHaveURL(/\/subnav-settings\/billing\/?\?sub=$/);
  await expect(shown(page).locator("[data-page-subnav]")).toBeVisible();
  await expect(shown(page).locator("[data-page-main]")).toBeHidden();

  // the tab bar's Settings tab from an item opens the list
  await page.goto(`${APP}/subnav-settings/profile`);
  await hydrated(page);
  await page.locator("[data-mobile-tab-bar], nav").getByRole("link", { name: "Cài đặt" }).last().click();
  await expect(page).toHaveURL(/\/subnav-settings\/?$/);
  await expect(shown(page).locator("[data-page-subnav]")).toBeVisible();
  await page.close();
});

test("route items on a wide screen: the menu beside the content, the active item marked, no back row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP}/subnav-settings/security`);
  const col = shown(page);
  await expect(col.locator("[data-page-subnav]")).toBeVisible();
  await expect(col.getByTestId("item-body")).toHaveText("Nội dung Bảo mật");
  await expect(col.getByRole("link", { name: /Bảo mật/ })).toHaveAttribute("aria-current", "page");
  await expect(col.locator("[data-page-subnav-back]")).toBeHidden();
  await expect(col.locator("[data-page-subnav] svg").filter({ visible: true })).toHaveCount(3); // the icons, no chevrons
});

test("in-page items (?sub=): keyboard in and out, Back, a deep link, and the page's action beside an open record", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/demo/list-reader/");
  const nav = page.locator("[data-page-subnav]");
  await expect(nav).toBeVisible();
  await expect(page.locator("[data-reader-list]")).toBeHidden();
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden(); // no sheet trigger on a phone
  const sent = nav.getByRole("button", { name: /Đã gửi/ });
  await expect(async () => {
    await sent.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\?sub=sent$/, { timeout: 500 });
  }).toPass();
  const back = page.getByRole("button", { name: "Về danh sách: Đã gửi" });
  await expect(back).toBeFocused();
  await expect(page.locator("[data-reader-list]")).toBeVisible();
  await expect(nav).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/demo\/list-reader\/$/);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("button", { name: /Đã gửi/ })).toBeFocused();
  await page.goForward();
  await expect(back).toBeVisible();
  await page.goBack();
  await expect(nav).toBeVisible();

  // a deep link selects the item and opens on it
  await page.goto("/demo/list-reader/?sub=archive");
  await expect(page.getByRole("button", { name: "Về danh sách: Lưu trữ" })).toBeVisible();
  await expect(nav.getByRole("button", { name: /Lưu trữ/, includeHidden: true })).toHaveAttribute("aria-current", "true");

  // an open record has the screen, but the title row keeps the page's main action; its Back returns to the folder
  await page.locator("[data-reader-list] :is(a, button)").first().click();
  await expect(page.locator("[data-reader-pane]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Soạn thư" })).toBeVisible();
  await expect(page.locator("[data-page-subnav-back]")).toBeHidden();
  await expect(page.locator("[data-sticky-bar]")).toBeHidden();
  await page.getByRole("button", { name: "Về danh sách", exact: true }).click();
  await expect(page.locator("[data-reader-list]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Về danh sách: Lưu trữ" })).toBeVisible();
  await page.close();
});
