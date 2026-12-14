// Phones (owner decisions, docs/DECISIONS.md): a stuck row has no title bar and no action buttons, the way back starts
// the row; a fixed list + reader page scrolls as one; a SubNav's list screen looks like the list of iOS Settings.
import { expect, test, type Page } from "@playwright/test";

const card = (page: Page) => page.locator("[data-shell-card]");
const scrollTo = (page: Page, top: number) => card(page).evaluate((el, y) => (el.scrollTop = y), top);

for (const [width, height] of [[375, 667], [390, 844]] as const) {
  test(`${width}x${height}: a stuck search row is all there is at the top, and its back button works by keyboard`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/demo/list-reader/?sub=inbox");
    const bar = page.locator("[data-sticky-bar]");
    const back = bar.getByRole("button", { name: /Về danh sách/ });
    await expect(bar).toBeVisible();
    await expect(back).toBeHidden();
    await scrollTo(page, 600);
    await expect(bar).toHaveAttribute("data-stuck", "");
    await expect(page.locator('[data-semi="RouteHeader"]')).toBeHidden();
    await expect.poll(async () => (await bar.boundingBox())!.y).toBeLessThan(1);
    await expect(back).toBeVisible();
    const [b, pill] = [(await back.boundingBox())!, (await bar.locator('[data-semi="SearchPill"]').boundingBox())!];
    expect(b.x + b.width).toBeLessThanOrEqual(pill.x);
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-page-column]")).toHaveAttribute("data-sub-screen", "list");
  });

  test(`${width}x${height}: a fixed list + reader page scrolls as one, and a record comes back to the list's place`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/demo/list-reader/?sub=inbox");
    const list = page.locator("[data-reader-list]");
    await expect(card(page)).toHaveCSS("overflow-y", "auto");
    await expect(list).toHaveCSS("overflow-y", "visible");
    await scrollTo(page, 600);
    await list.locator("button").nth(9).click();
    await expect(page.locator("[data-reader-pane]")).toHaveCSS("overflow-y", "auto");
    await expect(card(page)).toHaveCSS("overflow-y", "hidden");
    await page.goBack();
    await expect(list).toBeVisible();
    await expect.poll(() => card(page).evaluate((el) => el.scrollTop)).toBe(600);
  });
}

test("wide: list and reader keep their own scrollers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/demo/list-reader/");
  await expect(card(page)).toHaveCSS("overflow-y", "hidden");
  await expect(page.locator("[data-reader-list]")).toHaveCSS("overflow-y", "auto");
});

test("a phone's SubNav list: normal title, account card, grouped rows with plain icons, nothing selected", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/demo/settings-list/");
  await expect(page.locator("[data-page-column]")).toHaveAttribute("data-sub-screen", "list");
  await expect(page.getByRole("heading", { level: 1, name: "Cài đặt" })).toHaveCSS("font-size", "22px");
  await expect(page.getByRole("button", { name: /Tài khoản: Hoàng Huỳnh/ })).toBeVisible();
  const nav = page.locator("[data-subnav] nav");
  await expect(nav).toHaveCount(2);
  await expect(page.locator("[data-subnav] [data-subnav-tile]")).toHaveCount(0);
  await expect(page.locator("[data-subnav] [data-subnav-icon] svg:visible")).toHaveCount(7); // six items and Giao diện
  await expect(page.locator("[data-subnav] [aria-current]")).toHaveCount(0);
  const row = nav.first().getByRole("button", { name: /Thông báo/ });
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-page-column]")).toHaveAttribute("data-sub-screen", "item");
});

test("wide: a SubNav keeps its plain icons", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/settings-list/");
  await expect(page.locator("[data-subnav] nav").first()).toBeVisible();
  await expect(page.locator("[data-subnav] [data-subnav-tile]:visible")).toHaveCount(0);
});
