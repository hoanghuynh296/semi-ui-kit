// Round 114d, the parts together (C-179..C-182): where the search is (the header's icon for one list, the top of the list's
// panel beside a reader), a detail header's long title, a page with a parent from md, and a sticky table header under a search
// that hides. Fixture: app/demo/cross-114d.
import { expect, test, type Locator, type Page } from "@playwright/test";

const BASE = "/demo/cross-114d";
const SIZES = [
  { width: 820, height: 1180 },
  { width: 1180, height: 820 },
  { width: 1280, height: 800 },
];
const box = async (l: Locator) => (await l.boundingBox())!;
const apart = async (a: Locator, b: Locator) => {
  const [p, q] = [await box(a), await box(b)];
  return p.x + p.width <= q.x + 0.5 || q.x + q.width <= p.x + 0.5 || p.y + p.height <= q.y + 0.5 || q.y + q.height <= p.y + 0.5;
};
/** Nothing of it is cut: no line clamp, nothing past its width, and no box that hides what runs under it. */
const whole = (l: Locator) => l.evaluate((e) => { const s = getComputedStyle(e); return s.webkitLineClamp === "none" && e.scrollWidth - e.clientWidth <= 1 && (s.overflowY === "visible" || e.scrollHeight - e.clientHeight <= 1); });
const scroll = (l: Locator, top: number) => l.evaluate((e, y) => e.scrollTo({ top: y, behavior: "instant" }), top);
async function open(page: Page, path: string, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto(`${BASE}/${path}`);
}

for (const size of SIZES) {
  const at = `${size.width}x${size.height}`;

  test(`list + reader: search in the list's panel, a long title beside its actions · ${at}`, async ({ page }) => {
    await open(page, "reader/", size);
    const bar = page.locator("[data-list-panel] [data-sticky-bar]");
    const list = page.locator("[data-reader-list]");
    await expect(bar.locator("[data-field-frame]")).toBeVisible();
    await expect(page.locator("[data-route-search] *")).toHaveCount(0);
    await scroll(list, 400);
    await expect(bar).toHaveAttribute("data-search-hidden", "");
    await scroll(list, 300);
    await expect(bar).not.toHaveAttribute("data-search-hidden");
    await page.getByRole("button", { name: /Đơn hàng số 8/ }).click();
    const title = page.locator("[data-reader-title] h2");
    await expect(title).toContainText("Báo giá");
    expect(await whole(title)).toBe(true);
    expect(await apart(title, page.locator("[data-reader-actions]"))).toBe(true);
    // 820: the open record replaces the list, and the search goes with it; wider they sit side by side
    if (size.width === 820) await expect(bar).toBeHidden();
    else await expect(bar).toBeVisible();
  });

  test(`one list: the header's search icon beside the page's actions · ${at}`, async ({ page }) => {
    await open(page, "orders/", size);
    const icon = page.locator("[data-route-search] button");
    await expect(icon).toBeVisible();
    expect(await apart(icon, page.locator("[data-route-page-actions]"))).toBe(true);
    await expect(page.locator("main [data-sticky-bar] [data-field-frame]:visible")).toHaveCount(0);
    await icon.click();
    await expect(page.locator("[data-route-search-pill] input")).toBeFocused();
  });

  test(`a page with a parent: the whole title at rest, two lines in the header once scrolled · ${at}`, async ({ page }) => {
    await open(page, "child/?state=1&title=" + encodeURIComponent("Ổ cứng Ấn Độ đặt hàng ủy quyền cho đại lý phía Nam, đợt giao thứ hai của quý này"), size);
    const title = page.locator("main h1");
    await expect(title).toContainText("Ổ cứng Ấn Độ");
    await expect(title).toHaveCSS("-webkit-line-clamp", "none");
    expect(await whole(title)).toBe(true);
    await expect(page.locator("[data-title-toggle]")).toHaveCount(0);
    await expect(page.locator("[data-route-parent-link]")).toContainText("Ổ cứng Ấn Độ");
    await page.mouse.move(size.width / 2, size.height / 2);
    await page.mouse.wheel(0, 800);
    const state = page.locator("[data-route-parent-title]");
    await expect(state).toHaveAttribute("data-title-state", "bar");
    const head = await box(page.locator("[data-route-header]"));
    for (const each of [state.locator("[data-route-parent]"), state.locator("[data-bar-title]")]) {
      await expect.poll(async () => {
        const b = await box(each);
        return b.y >= head.y && b.y + b.height <= head.y + head.height;
      }).toBe(true);
    }
  });

  test(`a sticky table header in the list's panel moves up with the search · ${at}`, async ({ page }) => {
    await open(page, "table/", size);
    const list = page.locator("[data-reader-list]");
    const bar = page.locator("[data-list-panel] [data-sticky-bar]");
    const head = list.locator("thead th").first();
    await expect(bar.locator("[data-field-frame]")).toBeVisible();
    // the header's top under the bar's bottom, as drawn
    const gap = async () => Math.abs((await box(head)).y - ((await box(bar)).y + (await box(bar)).height));
    await scroll(list, 500);
    await expect(bar).toHaveAttribute("data-search-hidden", "");
    await expect.poll(gap).toBeLessThanOrEqual(1.5);
    await scroll(list, 400);
    await expect(bar).not.toHaveAttribute("data-search-hidden");
    await expect.poll(gap).toBeLessThanOrEqual(1.5);
  });
}

test("rotating does not move the search out of the list's panel", async ({ page }) => {
  await open(page, "reader/?open=r-2", SIZES[1]);
  const bar = page.locator("[data-list-panel] [data-sticky-bar]");
  await expect(bar).toBeVisible();
  await page.setViewportSize(SIZES[0]);
  await expect(bar).toBeHidden();
  await expect(page.locator("[data-route-search] *")).toHaveCount(0);
  await page.setViewportSize(SIZES[1]);
  await expect(bar).toBeVisible();
});

test("a phone keeps the search over its list and the large title whole", async ({ page }) => {
  await open(page, "reader/", { width: 375, height: 667 });
  await expect(page.locator("[data-sticky-bar] [data-field-frame]")).toBeVisible();
  await expect(page.locator("[data-list-panel] [data-sticky-bar]")).toHaveCount(0);
  await open(page, "orders/?title=" + encodeURIComponent("Ổ cứng Ấn Độ đặt hàng ủy quyền cho đại lý phía Nam, đợt giao thứ hai"), { width: 375, height: 667 });
  const title = page.locator("main h1:visible");
  await expect(title).toContainText("Ổ cứng Ấn Độ");
  expect(await whole(title)).toBe(true);
  await expect(page.locator("[data-title-toggle]")).toHaveCount(0);
  await expect(page.locator("[data-sticky-bar] [data-field-frame]")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
