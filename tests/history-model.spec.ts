// The history model of a two-column page with records and a dirty form (urlState.ts, docs/DESIGN_SYSTEM.md §4a): what
// pushes, what replaces, what Back does, on wide and phone. tests/prerender-app (phone) /history.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const phone = (browser: Browser) => browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const open = async (page: Page, query = "") => {
  // another page under it, so a Back out of the page is seen
  await page.goto(`${APP}/report`);
  await page.goto(`${APP}/history${query}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1 && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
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
  // the page action lives in the route header, above the columns
  await page.getByRole("banner").getByRole("button", { name: "Tin nhắn mới" }).click();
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

// X1 (§9b): unsaved values are asked about where they are. Here the values live in the page component, which keeps them
// when the person leaves ("Rời đi" does not reset the app's state): the guard sleeps while another item or the list shows.
test("phone: a dirty form asks when its item is left (‹, the browser's Back); the list and other items ask nothing", async ({ browser }) => {
  const page = await phone(browser);
  await open(page);
  await press(page, "Hồ sơ");
  await settled(page, "?sub=profile");
  const field = col(page).getByRole("textbox", { name: "Họ tên" });
  await field.fill("An");
  const toList = col(page).getByRole("button", { name: "Về danh sách: Hồ sơ" });

  // ‹ to the list asks: Ở lại keeps the item and the value, Rời đi shows the list
  await toList.click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Ở lại" }).click();
  await settled(page, "?sub=profile");
  await expect(field).toHaveValue("An");
  await toList.click();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "");
  expect(await screen(page)).toBe("list");
  // back on the item the app still has its value, and the guard is on again: the browser's Back asks the same
  await press(page, "Hồ sơ");
  await settled(page, "?sub=profile");
  await expect(field).toHaveValue("An");
  await page.goBack();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "");
  // nothing is typed on the list or on another item: no question, also out of the page
  await press(page, "Zalo");
  await settled(page, "?sub=zalo");
  await page.goBack();
  await settled(page, "");
  await expect(dialog(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/report\/?$/);
  await expect(dialog(page)).toHaveCount(0);
  await page.close();
});

// Round 113y Y4: with `onDiscard` "Rời đi" always drops the draft, on every device and every way out
test("phone: Rời đi with onDiscard drops the draft (‹ to the list); the item shows the saved value again and asks nothing", async ({ browser }) => {
  const page = await phone(browser);
  await open(page, "?app=discard");
  await press(page, "Hồ sơ");
  await settled(page, "?app=discard&sub=profile");
  const field = col(page).getByRole("textbox", { name: "Họ tên" });
  await field.fill("An");
  const toList = col(page).getByRole("button", { name: "Về danh sách: Hồ sơ" });
  await toList.click();
  await dialog(page).getByRole("button", { name: "Ở lại" }).click();
  await expect(field).toHaveValue("An"); // Ở lại drops nothing
  await toList.click();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "?app=discard");
  expect(await screen(page)).toBe("list");
  await press(page, "Hồ sơ");
  await settled(page, "?app=discard&sub=profile");
  await expect(field).toHaveValue("Hoài An");
  await page.goBack();
  await settled(page, "?app=discard");
  await expect(dialog(page)).toHaveCount(0);
  // the browser's Back from the item: the same
  await press(page, "Hồ sơ");
  await field.fill("Bình");
  await page.goBack();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "?app=discard");
  await press(page, "Hồ sơ");
  await expect(field).toHaveValue("Hoài An");
  await page.close();
});

// useUnsavedGuard keeps module state (stepping, leaving, entry): an agreed ‹ to the list must not leave it stuck
test("phone 375x667: agreed leave, then the same form dirty again, asks again (‹ and the browser's Back)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  await open(page, "?app=discard");
  const field = col(page).getByRole("textbox", { name: "Họ tên" });
  const toList = col(page).getByRole("button", { name: "Về danh sách: Hồ sơ" });
  for (const round of [1, 2]) {
    await press(page, "Hồ sơ");
    await settled(page, "?app=discard&sub=profile");
    await field.fill(`An ${round}`);
    await toList.click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole("button", { name: "Rời đi" }).click();
    await settled(page, "?app=discard");
    expect(await screen(page)).toBe("list");
    await expect(dialog(page)).toHaveCount(0);
  }
  // third time, left by the browser's Back: it still asks
  await press(page, "Hồ sơ");
  await settled(page, "?app=discard&sub=profile");
  await field.fill("An 3");
  await page.goBack();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "?app=discard");
  await page.close();
});

test("wide: Rời đi with onDiscard drops the draft on another item and on a link; the browser's Back asks too", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "?app=discard");
  const field = col(page).getByRole("textbox", { name: "Họ tên" });
  await press(page, "Hồ sơ");
  await field.fill("An");
  await press(page, "Zalo");
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "?app=discard&sub=zalo");
  await press(page, "Hồ sơ");
  await expect(field).toHaveValue("Hoài An");
  await expect(dialog(page)).toHaveCount(0);
  // the browser's Back out of the page asks, and leaves on "Rời đi"
  await field.fill("Chi");
  await page.goBack();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await expect(page).toHaveURL(/\/report\/?$/);
  // a link to the page
  await page.goForward();
  await press(page, "Hồ sơ");
  await field.fill("Bình");
  await col(page).getByRole("link", { name: "Trang này" }).click();
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, ""); // the link has no ?app
  await press(page, "Hồ sơ");
  await expect(field).toHaveValue("Hoài An");
});

test("wide: a dirty form asks on another item, by keyboard too, and on a link to the page; other items ask nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await press(page, "Hồ sơ");
  await col(page).getByRole("textbox", { name: "Họ tên" }).fill("An");
  await press(page, "Zalo"); // the keyboard path: Enter on the item
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape"); // = Ở lại
  await settled(page, "?sub=profile");
  await expect(col(page).getByRole("textbox", { name: "Họ tên" })).toHaveValue("An");
  await press(page, "Zalo");
  await dialog(page).getByRole("button", { name: "Rời đi" }).click();
  await settled(page, "?sub=zalo");
  await press(page, "Facebook");
  await settled(page, "?sub=facebook");
  await expect(dialog(page)).toHaveCount(0);
  // the app kept the value: on the item again the guard is on, and the page's own link (the default item) leaves it
  await press(page, "Hồ sơ");
  await settled(page, "?sub=profile");
  await col(page).getByRole("link", { name: "Trang này" }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Ở lại" }).click();
  await settled(page, "?sub=profile");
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
