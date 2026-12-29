// A phone's item screen of a two-column page has one title row, as a pushed screen on iOS: ‹ + the item's name, the
// page's actions at its end (subTitle.tsx). tests/prerender-app (phone) /history and /settings.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const open = async (browser: Browser, url: string, width = 390, touch = true) => {
  // a context of its own: axe needs one
  const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: touch, hasTouch: touch });
  const page = await context.newPage();
  await page.goto(`${APP}/${url}`);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1 && document.querySelector("[data-page-column][data-sub-screen]"));
  await waitStreamSwapped(page);
  return page;
};
const col = (page: Page) => page.locator("[data-page-column]").filter({ visible: true });
const press = async (page: Page, name: string) => {
  await col(page).locator("[data-page-subnav]").getByRole("button", { name }).focus();
  await page.keyboard.press("Enter");
};
const backs = (page: Page) => page.getByRole("button", { name: /^Về danh sách|^Quay lại/ }).or(page.getByRole("link", { name: /^Quay lại/ })).filter({ visible: true });
const h1 = (page: Page) => col(page).getByRole("heading", { level: 1 });
const action = (page: Page) => col(page).getByRole("button", { name: "Tin nhắn mới" });
/** The title row of the item screen: its parts share one line, nothing spills, the name is whole. */
const oneRow = (page: Page) =>
  page.evaluate(() => {
    const row = [...document.querySelectorAll<HTMLElement>("[data-page-title-row]")].find((e) => e.offsetParent)!;
    const back = row.querySelector("[data-page-subnav-back] button")!.getBoundingClientRect();
    const name = row.querySelector<HTMLElement>("[data-page-subnav-back] h1")!;
    const n = name.getBoundingClientRect();
    const a = row.querySelector("[data-page-actions] [data-semi=Button]")?.getBoundingClientRect();
    const css = getComputedStyle(name);
    const firstLine = n.y + parseFloat(css.paddingTop) + parseFloat(css.lineHeight) / 2;
    return {
      centred: Math.abs(back.y + back.height / 2 - firstLine) < 0.6,
      sameLine: !a || (a.x >= n.right - 0.5 && a.y < n.bottom && a.bottom > n.y),
      whole: name.scrollHeight <= name.clientHeight + 1 && name.scrollWidth <= name.clientWidth + 1,
      inside: (a?.right ?? n.right) <= window.innerWidth - 15.5,
      target: !a || (a.width >= 34 && a.height >= 34),
      lines: Math.round((n.height - parseFloat(css.paddingTop)) / parseFloat(css.lineHeight)),
    };
  });

for (const width of [320, 390, 430]) {
  test(`${width}px: ‹ and the item's name replace the page title, on one row with the action`, async ({ browser }) => {
    const page = await open(browser, "history", width);
    await expect(h1(page)).toHaveText("Thư"); // the list screen: the page's title, no back
    await expect(backs(page)).toHaveCount(0);
    for (const name of ["Tất cả nguồn", "Giao hàng và thanh toán"]) {
      await press(page, name);
      await expect(h1(page)).toHaveText(name);
      await expect(h1(page)).toHaveCount(1);
      await expect(backs(page)).toHaveCount(1);
      await expect(backs(page)).toHaveAccessibleName(`Về danh sách: ${name}`);
      await expect(backs(page)).toBeFocused();
      // a labelled action keeps its label while the name has its line; else it shows its icon alone, and keeps its name
      await expect(action(page)).toBeVisible();
      if (width === 320 || name.startsWith("Giao hàng")) await expect.poll(async () => (await action(page).boundingBox())!.width).toBeLessThanOrEqual(48);
      else expect((await action(page).boundingBox())!.width).toBeGreaterThan(100);
      expect(await oneRow(page)).toMatchObject({ centred: true, sameLine: true, whole: true, inside: true, target: true });
      await page.keyboard.press("Enter");
      await expect(h1(page)).toHaveText("Thư");
      expect((await action(page).boundingBox())!.width).toBeGreaterThan(100);
    }
    await page.close();
  });
}

test("an open record has one back control, the reader's, and no title row or page action", async ({ browser }) => {
  const page = await open(browser, "history");
  await press(page, "Zalo");
  await col(page).getByRole("button", { name: "Thư zalo-a" }).click();
  await expect(col(page).getByRole("heading", { name: "Đang đọc zalo-a" })).toBeVisible();
  await expect(backs(page)).toHaveCount(1);
  await expect(backs(page)).toHaveAccessibleName("Về danh sách");
  await expect(col(page).locator("[data-page-title-row] h1").filter({ visible: true })).toHaveCount(0);
  await expect(action(page)).toBeHidden();
  await backs(page).click();
  await expect(h1(page)).toHaveText("Zalo");
  await page.close();
});

test("a narrow window with a mouse, a wide screen: the row holds, and from md nothing changes", async ({ browser }) => {
  const page = await open(browser, "history", 320, false);
  await press(page, "Giao hàng và thanh toán");
  expect(await oneRow(page)).toMatchObject({ centred: true, sameLine: true, whole: true, inside: true, target: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  // wide layouts: the page title is in the route header, large (C-162), not in the page column
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Thư");
  await expect(col(page).locator("[data-page-subnav-back]")).toBeHidden();
  // the page's actions sit on the right of that row, before the app-wide tools (C-162)
  expect((await page.getByRole("button", { name: "Tin nhắn mới" }).filter({ visible: true }).boundingBox())!.width).toBeGreaterThan(100);
  await page.close();
});

test("a title that scrolls away: the thin bar shows the item's name, with the way back to the list", async ({ browser }) => {
  const page = await open(browser, "settings");
  await press(page, "Bảo mật");
  await expect(h1(page)).toHaveText("Bảo mật");
  // the test app has no <title>
  expect((await new AxeBuilder({ page }).disableRules(["document-title"]).analyze()).violations).toEqual([]);
  const bar = page.locator("[data-shell-bar]");
  await expect(bar).toBeHidden();
  await page.locator("#main").evaluate((el) => (el.scrollTop = 600));
  await expect(bar.locator("[data-bar-title]")).toHaveText("Bảo mật");
  // one way back on screen: the bar's, the title row's has scrolled away with its title
  await expect(bar.getByRole("button", { name: "Về danh sách: Bảo mật" })).toBeInViewport();
  await expect(col(page).locator("[data-page-subnav-back] button")).not.toBeInViewport();
  await bar.getByRole("button", { name: "Về danh sách: Bảo mật" }).focus();
  await page.keyboard.press("Enter");
  await expect(h1(page)).toHaveText("Cài đặt");
  await expect(page).toHaveURL(/\/settings\/?$/);
  await page.close();
});
