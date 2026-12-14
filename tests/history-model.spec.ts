// The history model of a two-column page with records and a dirty form (urlState.ts, docs/DESIGN_SYSTEM.md §4a): what
// pushes, what replaces, what Back does, on wide and phone. tests/prerender-app (phone) /history.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const phone = (browser: Browser) => browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const open = async (page: Page, query = "") => {
  // another page under it, so a Back out of the page is seen
  await page.goto(`${APP}/report`);
  await page.goto(`${APP}/history${query}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1 && document.querySelector("[data-page-column][data-sub-screen]"));
};
const col = (page: Page) => page.locator("[data-page-column]").filter({ visible: true });
const item = (page: Page, name: string) => col(page).locator("[data-page-subnav]").getByRole("button", { name });
const press = async (page: Page, name: string) => {
  await item(page, name).focus();
  await page.keyboard.press("Enter");
};
const search = (page: Page) => new URL(page.url()).search;
const reading = (page: Page) => col(page).getByRole("heading", { name: /^Đang đọc/ });
const row = (page: Page, id: string) => col(page).getByRole("button", { name: `Thư ${id}` });
const screen = (page: Page) => col(page).first().getAttribute("data-sub-screen");
const dialog = (page: Page) => page.getByRole("alertdialog");
/** The URL has settled: nothing of the kit writes after it. */
const settled = async (page: Page, query: string) => {
  await expect.poll(() => search(page)).toBe(query);
  await page.waitForTimeout(400);
  expect(search(page)).toBe(query);
};

for (const app of ["", "close", "params"]) {
  test(`wide: another item closes the open record and Back does not bring it back (app writes: ${app || "nothing"})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const own = app ? `app=${app}&` : "";
    await open(page, app ? `?app=${app}` : "");
    await press(page, "Zalo");
    await settled(page, `?${own}sub=zalo`);
    await row(page, "zalo-a").click();
    await expect(reading(page)).toHaveText("Đang đọc zalo-a");
    await press(page, "Facebook");
    await settled(page, `?${own}sub=facebook`);
    await expect(item(page, "Facebook")).toHaveAttribute("aria-current", "true");
    await expect(reading(page)).toHaveCount(0);
    // the switches replaced, the record's entry is gone: one Back leaves the page
    await page.goBack();
    await expect(page).toHaveURL(/\/report\/?$/);
  });
}

test("wide: close after the app switched the list stays on that list; a delete from ⋯ does too", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await press(page, "Zalo");
  await col(page).getByRole("button", { name: "Tin nhắn mới" }).click();
  await expect(reading(page)).toHaveText("Đang đọc new");
  await settled(page, "?sub=facebook&open=new");
  await col(page).getByRole("button", { name: "Đóng thư" }).click();
  await settled(page, "?sub=facebook");
  await expect(item(page, "Facebook")).toHaveAttribute("aria-current", "true");

  await row(page, "facebook-a").click();
  await col(page).getByRole("button", { name: "Thao tác khác" }).click();
  await page.getByRole("menuitem", { name: "Xoá thư" }).click();
  await dialog(page).getByRole("button", { name: "Xoá" }).click();
  await settled(page, "?sub=facebook");
  await expect(row(page, "facebook-a")).toHaveCount(0);
  await expect(reading(page)).toHaveCount(0);
});

test("phone: a record opened from the list goes back to the list", async ({ browser }) => {
  const page = await phone(browser);
  await open(page);
  await col(page).getByRole("button", { name: "Tin nhắn mới" }).click();
  await expect(reading(page)).toHaveText("Đang đọc new");
  await page.goBack();
  await settled(page, "");
  expect(await screen(page)).toBe("list");
  await page.goBack();
  await expect(page).toHaveURL(/\/report\/?$/);
  await page.close();
});

test("a link to the page itself: the URL and the selection agree, on wide and on a phone", async ({ browser, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await press(page, "Zalo");
  await settled(page, "?sub=zalo");
  await col(page).getByRole("link", { name: "Trang này" }).click();
  await settled(page, "");
  await expect(item(page, "Tất cả nguồn")).toHaveAttribute("aria-current", "true");
  // Back: the entry leads again
  await page.goBack();
  await settled(page, "?sub=zalo");
  await expect(item(page, "Zalo")).toHaveAttribute("aria-current", "true");

  const small = await phone(browser);
  await open(small);
  await press(small, "Zalo");
  await settled(small, "?sub=zalo");
  await col(small).getByRole("link", { name: "Trang này" }).click();
  await settled(small, "");
  expect(await screen(small)).toBe("list");
  await small.close();
});

test("phone: a dirty form asks only when the page is left", async ({ browser }) => {
  const page = await phone(browser);
  await open(page);
  await press(page, "Hồ sơ");
  await settled(page, "?sub=profile");
  const field = col(page).getByRole("textbox", { name: "Họ tên" });
  await field.fill("An");
  const toList = col(page).getByRole("button", { name: "Về danh sách: Hồ sơ" });

  // ‹ to the list, and back to the item: no question, the value is there
  await toList.click();
  await settled(page, "");
  await expect(dialog(page)).toHaveCount(0);
  expect(await screen(page)).toBe("list");
  await press(page, "Hồ sơ");
  await expect(field).toHaveValue("An");
  // the browser's Back, twice over: the same
  await page.goBack();
  await settled(page, "");
  await expect(dialog(page)).toHaveCount(0);
  await press(page, "Zalo");
  await settled(page, "?sub=zalo");
  await page.goBack();
  await settled(page, "");
  // from the list, Back leaves the page: asked
  await page.goBack();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Ở lại" }).click();
  await expect(page).toHaveURL(/\/history\/?$/);
  await page.goBack();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await expect(page).toHaveURL(/\/report\/?$/);
  await page.close();
});

test("wide: a dirty form does not ask on another item or a link to the page; another route does", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await press(page, "Hồ sơ");
  await col(page).getByRole("textbox", { name: "Họ tên" }).fill("An");
  await press(page, "Zalo");
  await settled(page, "?sub=zalo");
  await press(page, "Hồ sơ");
  await expect(col(page).getByRole("textbox", { name: "Họ tên" })).toHaveValue("An");
  await col(page).getByRole("link", { name: "Trang này" }).click();
  await settled(page, "");
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Đơn hàng" }).filter({ visible: true }).first().click();
  await expect(dialog(page)).toBeVisible();
});

test("close still goes back after a router.refresh() and after a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  for (const again of [async () => void (await col(page).getByRole("button", { name: "Làm mới" }).click()), async () => void (await page.reload())]) {
    await row(page, "all-a").click();
    await expect(reading(page)).toBeVisible();
    await page.waitForTimeout(300);
    await again();
    await page.waitForTimeout(800);
    await col(page).getByRole("button", { name: "Đóng thư" }).click();
    await settled(page, "");
    // no second list entry: one Back leaves the page
    await page.goBack();
    await expect(page).toHaveURL(/\/report\/?$/);
    await page.goForward();
    await settled(page, "");
  }
});
