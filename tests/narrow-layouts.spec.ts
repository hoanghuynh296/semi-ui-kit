// Narrow layouts (#188): the reader header shows its title whole (C-180, the rest: detail-title.spec.ts), the route
// header shows only the current page below sm and uses the content's 16px inset, and ListReaderLayout only sits side by
// side while the reader keeps 360px (else the reader replaces the list). Phone, tablet and small laptop.
import { expect, test, type Browser } from "@playwright/test";

const SIZES = [
  { width: 390, height: 844, phone: true },
  { width: 744, height: 1024, phone: false },
  { width: 1024, height: 768, phone: false },
] as const;

async function newPage(browser: Browser, size: (typeof SIZES)[number]) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    isMobile: size.phone,
    hasTouch: size.phone,
    colorScheme: "dark",
  });
  return ctx.newPage();
}

/** Crumbs of the route header (all, and the visible ones) and the trail's left edge from the header's left edge; `null` when the header has no trail. */
async function trail(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const nav = document.querySelector<HTMLElement>('header nav[aria-label="Đường dẫn"]');
    if (!nav) return null;
    const header = nav.closest("header")!;
    const all = [...nav.querySelectorAll<HTMLElement>("ol > li")];
    const items = all.filter((li) => li.getBoundingClientRect().width > 0);
    const first = items[0].getBoundingClientRect();
    return {
      count: items.length,
      total: all.length,
      current: items.length === 1 && items[0].querySelector('[aria-current="page"]') !== null,
      inset: Math.round(first.left - header.getBoundingClientRect().left),
    };
  });
}

// How many crumbs the route header holds per page and width (C-177: only the nav's levels the page does not show itself; ?open= adds none);
// `null` = the header has no trail. sticky-reader has a parent level (Workspace), list-reader does not: the first is the positive case.
const TRAIL: Record<string, Record<number, number | null>> = {
  "/demo/list-reader/?open=m-1": { 390: 1, 744: 1, 1024: null },
  "/demo/sticky-reader/?open=m-1": { 390: 2, 744: 2, 1024: 1 },
};

for (const path of Object.keys(TRAIL)) {
  for (const size of SIZES) {
    test(`reader header, breadcrumb and reader width · ${path} · ${size.width}px (#188)`, async ({ browser }) => {
      const page = await newPage(browser, size);
      await page.goto(path);
      const pane = page.locator("[data-reader-pane]");
      const list = page.locator("[data-reader-list]");
      // a phone (below md, 113u): the title is large under the header row, whole
      const phone = size.width < 768;
      const title = pane.locator("[data-reader-title] h2");
      await expect(title).toBeVisible();

      // the whole title, no line limit
      const paneBox = (await pane.boundingBox())!;
      expect(await title.evaluate((el) => [getComputedStyle(el).webkitLineClamp, el.scrollHeight > el.clientHeight + 1, el.scrollWidth > el.clientWidth + 1])).toEqual(["none", false, false]);
      // on a phone it is under the row, the pane's width; from md on the row, clear of the actions
      if (phone) expect((await title.boundingBox())!.width).toBeGreaterThanOrEqual(paneBox.width * 0.6);
      else {
        const [t, a] = [(await title.boundingBox())!, (await pane.locator("[data-reader-actions]").boundingBox())!];
        expect(t.x + t.width).toBeLessThanOrEqual(a.x);
      }

      // side by side only while the reader keeps 360px; else the reader replaces the list
      if (await list.isVisible()) expect(paneBox.width).toBeGreaterThanOrEqual(360);
      else await expect(pane.getByRole("button", { name: "Về danh sách" })).toBeVisible();

      // below sm the breadcrumb is the current page only; from sm no crumb is hidden. How many there are is the page's: only the nav's
      // levels the page does not show itself, and a record opened with ?open= adds none (C-177), so a page of the first level has one or no trail
      const crumbs = await trail(page);
      // the exact trail of this page, so a header that loses its trail (or grows one) fails
      expect(crumbs?.total ?? null).toBe(TRAIL[path][size.width]);
      if (size.width < 640) {
        expect(crumbs!.count).toBe(1);
        expect(crumbs!.current).toBe(true);
      } else if (crumbs) expect(crumbs.count).toBe(crumbs.total);
      await page.context().close();
    });
  }
}

for (const size of SIZES) {
  test(`route header inset and one crumb · /demo/workspace/ · ${size.width}px (#188)`, async ({ browser }) => {
    const page = await newPage(browser, size);
    await page.goto("/demo/workspace/");
    // the demo has the tab bar: a phone has no header bar (C-105)
    if (size.width < 768) {
      await expect(page.locator("nav[data-semi=MobileTabBar]")).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Đường dẫn" })).toBeHidden();
      await page.context().close();
      return;
    }
    await expect(page.getByRole("navigation", { name: "Đường dẫn" })).toBeVisible();
    const crumbs = (await trail(page))!;
    expect(crumbs.count).toBe(1);
    // the same horizontal inset as the content (16px), phones included
    expect(crumbs.inset).toBe(16);
    await page.context().close();
  });
}

test("ListReaderLayout at 744 (single pane): the reader replaces the list, Back and an item work by keyboard (#188)", async ({ browser }) => {
  const page = await newPage(browser, SIZES[1]);
  await page.goto("/demo/list-reader/?open=m-1");
  const pane = page.locator("[data-reader-pane]");
  const list = page.locator("[data-reader-list]");
  const back = pane.getByRole("button", { name: "Về danh sách" });
  await expect(back).toBeVisible();
  await expect(list).toBeHidden();
  // the static HTML is there before React hydrates: retry until Enter on Back shows the list (the one manual focus)
  await expect(async () => {
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(list).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(pane).toBeHidden();
  // focus moved to the row that was open, never to <body>
  const first = list.getByRole("button").first();
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pane).toBeVisible();
  await expect(list).toBeHidden();
  await expect(page).toHaveURL(/open=m-1/);
  // focus moved to the reader's title; Shift+Tab goes up through the header's actions to Back (they are above the title
  // on a phone, 113u), Enter gives focus back to the row
  await expect(pane.locator("[data-reader-title] h2")).toBeFocused();
  for (let i = 0; i < 4 && !(await back.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Shift+Tab");
  await expect(back).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(list).toBeVisible();
  await expect(first).toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
  await page.keyboard.press("Enter");
  await expect(pane.locator("[data-reader-title] h2")).toBeFocused();
  // wide enough for both: side by side again, the Back button hidden
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(list).toBeVisible();
  await expect(back).toBeHidden();
  expect((await pane.boundingBox())!.width).toBeGreaterThanOrEqual(360);
  await page.context().close();
});

test("ReaderHeader with an app's own onBack inside ListReaderLayout at 744 (single pane): Back shows and works by keyboard (#188 review)", async ({ browser }) => {
  const page = await newPage(browser, SIZES[1]);
  // below md the folder's screen (`?sub=`, C-102) holds the list and the reader
  await page.goto("/demo/sticky-reader/?sub=inbox");
  const pane = page.locator("[data-reader-pane]");
  const list = page.locator("[data-reader-list]");
  const back = pane.getByRole("button", { name: "Về danh sách" });
  await expect(list).toBeHidden();
  await expect(back).toBeVisible();
  await expect(async () => {
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(list).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(pane).toBeHidden();
  await expect(list.getByRole("button", { name: /Thư trao đổi #1 —/ })).toBeFocused();
  await page.context().close();
});

test("DetailOverlay on a laptop keeps its one 56px header row, title and subtitle included (#188)", async ({ browser }) => {
  const page = await newPage(browser, { width: 1280, height: 800, phone: false } as unknown as (typeof SIZES)[number]);
  await page.goto("/components/detail-overlay/?item=DH-1041");
  const header = page.getByRole("dialog").locator("[data-detail-header]");
  await expect(header).toBeVisible();
  expect(Math.round((await header.boundingBox())!.height)).toBe(56);
  await page.context().close();
});

// #196: where list + reader + SubNav do not fit, the SubNav (not the list) gives way: a trigger opens its items as a dropdown list (E7).
// From md only: on a phone the SubNav is the page's list screen (tests/subnav-screens.spec.ts).
for (const size of SIZES.filter((s) => s.width >= 768)) {
  test(`SubNav becomes a dropdown trigger · /demo/list-reader/ · ${size.width}px (#196)`, async ({ browser }) => {
    const page = await newPage(browser, size);
    await page.goto("/demo/list-reader/");
    const trigger = page.getByRole("button", { name: "Thư mục hộp thư: Hộp thư đến" });
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("[data-page-subnav]")).toBeHidden();
    const list = page.locator("[data-reader-list]");
    const pane = page.locator("[data-reader-pane]");
    if (size.width >= 1024) {
      // the room the SubNav gave: list and reader side by side, the reader at least 360px, no Back
      await expect(list).toBeVisible();
      expect((await pane.boundingBox())!.width).toBeGreaterThanOrEqual(360);
      await expect(pane.getByRole("button", { name: "Về danh sách" })).toBeHidden();
    } else {
      await expect(list).toBeVisible();
      await expect(pane).toBeHidden();
    }
    // keyboard (E7, a dropdown Menu): Enter opens it (retry until hydrated), arrows to a folder, Enter chooses it and closes the list
    const sheet = page.getByRole("menu", { name: "Thư mục hộp thư" });
    await expect(async () => {
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(sheet).toBeVisible({ timeout: 500 });
    }).toPass();
    const sent = sheet.getByRole("menuitemradio", { name: /Đã gửi/ });
    for (let i = 0; i < 8 && !(await sent.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("ArrowDown");
    await expect(sent).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(sheet).toBeHidden();
    const chosen = page.getByRole("button", { name: "Thư mục hộp thư: Đã gửi" });
    await expect(chosen).toBeVisible();
    await expect(chosen).toBeFocused();
    // Escape closes it too
    await page.keyboard.press("Enter");
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await page.context().close();
  });
}

test("SubNav stays a card where list + reader + SubNav fit (1440) (#196)", async ({ browser }) => {
  const page = await newPage(browser, { width: 1440, height: 900, phone: false } as unknown as (typeof SIZES)[number]);
  await page.goto("/demo/list-reader/");
  await expect(page.locator("[data-page-subnav]")).toBeVisible();
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
  await expect(page.locator("[data-reader-list]")).toBeVisible();
  expect((await page.locator("[data-reader-pane]").boundingBox())!.width).toBeGreaterThanOrEqual(360);
  await page.context().close();
});

test("SubNav dropdown: a link item navigates by keyboard and closes the list · 1024px (#196)", async ({ browser }) => {
  const page = await newPage(browser, SIZES[2]);
  await page.goto("/demo/sticky-reader/");
  const trigger = page.getByRole("button", { name: "Thư mục: Hộp thư đến" });
  const sheet = page.getByRole("menu", { name: "Thư mục" });
  await expect(async () => {
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(sheet).toBeVisible({ timeout: 500 });
  }).toPass();
  const link = sheet.getByRole("menuitemradio", { name: "Hộp thư mẫu" });
  for (let i = 0; i < 10 && !(await link.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("ArrowDown");
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/demo\/list-reader\/$/);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Thư mục hộp thư: Hộp thư đến" })).toBeVisible();
  await page.context().close();
});

test("a phone width (744): the SubNav is the list screen, a link item navigates from it (C-102)", async ({ browser }) => {
  const page = await newPage(browser, SIZES[1]);
  await page.goto("/demo/sticky-reader/");
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
  const link = page.locator("[data-page-subnav]").getByRole("link", { name: "Hộp thư mẫu" });
  await expect(link).toBeVisible();
  await expect(async () => {
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/demo\/list-reader\/$/, { timeout: 500 });
  }).toPass();
  // a link item that is another page: that page opens on its own list
  await expect(page.locator("[data-page-subnav]")).toBeVisible();
  await page.context().close();
});

