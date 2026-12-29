// Round 114d, F1 (C-179; supersedes the search placement of 114c E3): search sits with what it searches. A page with one list and
// nothing else that could be the target has an icon at the route header's right end that opens the field. A list that shares the
// page with another panel has its bar (search, then filters) at the top of its own panel, the search leaving on a scroll down and
// returning on a scroll up. Phones keep the pill in the bar.
import { expect, test, type Page } from "@playwright/test";
import { waitStreamSwapped } from "./streamed";

const SIZES = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "wide desktop", width: 1440, height: 900 },
];
const HOLDER = "[data-route-search]";
const ICON = `${HOLDER} button[aria-expanded]`;
const FRAME = `${HOLDER} [data-field-frame]`;
const BAR = "[data-sticky-bar]";
const PANEL_FIELD = "[data-list-panel] [data-sticky-bar] [data-field-frame] input";

async function open(page: Page, url: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await waitStreamSwapped(page); // else a hidden second copy of the page is there too
}

const box = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e || !e.getClientRects().length) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  }, sel);
const width = (page: Page, sel: string) => async () => Math.round((await box(page, sel))?.w ?? 0);

/** What must not move while the field opens: everything beside it. */
const around = (page: Page) =>
  Promise.all(["[data-route-header]", HOLDER, "[data-route-page-actions]", "[data-route-title]", BAR, "[data-page-body]"].map((s) => box(page, s)));

for (const s of SIZES) {
  test(`${s.name} ${s.width}x${s.height}: one list, the search is an icon at the header's right end, the page's actions to its left; the bar holds no search`, async ({ page }) => {
    await open(page, "/demo/sticky-list/", s.width, s.height);
    await expect(page.locator(ICON)).toHaveAccessibleName("Tìm đơn hàng");
    await expect(page.locator(FRAME)).toHaveCount(0);
    const header = (await box(page, "[data-route-header]"))!;
    const icon = (await box(page, HOLDER))!;
    const actions = (await box(page, "[data-route-page-actions]"))!;
    expect(icon.w).toBeLessThanOrEqual(44);
    expect(Math.abs(header.right - 16 - icon.right)).toBeLessThan(1.5);
    expect(actions.right).toBeLessThanOrEqual(icon.x);
    // the server's copy in the bar is gone (it only stays below md, without AppShell's header, or with place="bar")
    await expect(page.locator(`${BAR} [data-field-frame]`)).toHaveCount(0);
    await expect(page.locator("[data-search-up]")).toHaveCount(0);
    await expect(page.locator(`${BAR} [data-filter-chips]`)).toBeVisible();
  });

  test(`${s.name}: a click or "/" opens 320px leftwards over what is beside it, nothing relayouts; Escape and blur close it`, async ({ page }) => {
    await open(page, "/demo/sticky-list/", s.width, s.height);
    await expect(page.locator(ICON)).toBeVisible();
    const before = await around(page);
    const rest = (await box(page, HOLDER))!;
    await page.keyboard.press("/");
    await expect(page.locator(`${FRAME} input`)).toBeFocused();
    await expect.poll(width(page, FRAME)).toBe(320);
    expect(Math.abs((await box(page, FRAME))!.right - rest.right)).toBeLessThan(1.5);
    expect(await around(page)).toEqual(before);
    await page.keyboard.press("Escape");
    await expect(page.locator(FRAME)).toHaveCount(0);
    await expect(page.locator(ICON)).toBeFocused(); // the keyboard is back where it opened
    await page.locator(ICON).click();
    await expect(page.locator(`${FRAME} input`)).toBeFocused();
    await expect.poll(width(page, FRAME)).toBe(320);
    await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
    await expect(page.locator(FRAME)).toHaveCount(0);
    expect(await around(page)).toEqual(before);
  });
}

test("it searches, and stays open while it holds a query: 160px at rest beside the actions, an icon again once empty", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1280, 800);
  const rows = page.locator('[data-testid="desktop-list"] tbody tr');
  await expect(page.locator(ICON)).toBeVisible();
  const all = await rows.count();
  expect(all).toBeGreaterThan(1);
  await page.locator(ICON).click();
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await expect(rows).toHaveCount(1);
  await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
  await expect(page.locator(`${FRAME} input`)).toHaveValue("SO-1003");
  await expect.poll(width(page, FRAME)).toBe(160);
  expect((await box(page, "[data-route-page-actions]"))!.right).toBeLessThanOrEqual((await box(page, FRAME))!.x);
  await page.keyboard.press("/");
  await expect.poll(width(page, FRAME)).toBe(320);
  await page.keyboard.press("Escape"); // clears, the field stays
  await expect(page.locator(`${FRAME} input`)).toHaveValue("");
  await expect(page.locator(`${FRAME} input`)).toBeFocused();
  await expect(rows).toHaveCount(all);
  await page.keyboard.press("Escape");
  await expect(page.locator(FRAME)).toHaveCount(0);
  await expect(page.locator(ICON)).toBeVisible();
});

test("the growth is a short motion with a token, none under reduced motion", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1180, 820);
  await expect(page.locator(ICON)).toBeVisible();
  const t = () => page.locator("[data-route-search-pill]").evaluate((e) => ({ d: getComputedStyle(e).transitionDuration, p: getComputedStyle(e).transitionProperty }));
  const motion = await t();
  expect(motion.p).toContain("width");
  expect(parseFloat(motion.d)).toBeGreaterThan(0);
  expect(parseFloat(motion.d)).toBeLessThanOrEqual(0.3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(parseFloat((await t()).d)).toBe(0);
});

test("a header with no room for a query keeps the icon, marked as on, and the list stays filtered", async ({ page }) => {
  await open(page, "/demo/sticky-list/?actions=many", 1280, 800);
  await page.addStyleTag({ content: "[data-route-header]{max-width:430px !important}" });
  await expect(page.locator("[data-route-page-actions]")).toBeHidden(); // behind ⋯
  await page.locator(ICON).click();
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
  await expect(page.locator(FRAME)).toHaveCount(0);
  await expect(page.locator(ICON)).toBeVisible();
  await expect(page.locator('[data-testid="desktop-list"] tbody tr')).toHaveCount(1);
});

test("a Menu and a Modal opened from the actions behind a narrow header's ⋯ survive the press (the Popover stays open)", async ({ page }) => {
  await open(page, "/demo/sticky-list/?actions=menu", 1280, 800);
  await page.addStyleTag({ content: "[data-route-header]{max-width:430px !important}" });
  const more = page.locator('[data-route-slot="right"]').getByRole("button", { name: "Thao tác khác" });
  await more.click();
  const popover = page.getByRole("dialog", { name: "Thao tác khác" });
  await popover.getByRole("button", { name: "Báo cáo" }).click();
  await page.getByRole("menuitem", { name: "Xuất báo cáo" }).click();
  await expect(page.getByTestId("action-log")).toHaveText("exported");
  await expect(popover).toBeVisible();
  await popover.getByRole("button", { name: "Hỏi lại" }).click();
  const modal = page.getByRole("dialog", { name: "Hỏi lại" });
  await expect(modal).toBeVisible();
  await page.keyboard.press("Escape"); // closes the Modal only
  await expect(modal).toBeHidden();
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
});

test("the header folds the page's actions into ⋯ to keep a query's 160px", async ({ page }) => {
  await open(page, "/demo/sticky-list/?actions=many", 900, 800);
  await page.locator(ICON).click();
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
  await expect.poll(width(page, FRAME)).toBe(160);
  await expect(page.locator("[data-route-page-actions]")).toBeHidden();
  await page.locator('[data-route-slot="right"]').getByRole("button", { name: "Thao tác khác" }).click();
  await expect(page.getByRole("button", { name: "Xuất báo cáo" })).toBeVisible();
});

// ---- a list that shares the page: the bar is at the top of the list's panel

const SPLITS = [
  { name: "fixed page", url: "/demo/sticky-fixed/", label: "Tìm thư" },
  { name: "scrolling page", url: "/demo/sticky-reader/", label: "Tìm thư" },
  { name: "list + reader demo", url: "/demo/list-reader/", label: "Tìm thư" },
  { name: "mail with filters and a SubNav", url: "/demo/showcase/mail/", label: "Tìm thư khách" },
];

for (const s of SIZES) {
  test(`${s.name} ${s.width}x${s.height}: beside a reader the search is at the top of the list's panel, full width, none in the header`, async ({ page }) => {
    for (const d of SPLITS) {
      await open(page, d.url, s.width, s.height);
      const input = page.locator(PANEL_FIELD);
      await expect(input, d.name).toHaveCount(1);
      // the scrolling demo shows its first mail at once: in one pane that record has the screen
      if (await page.locator("[data-reader-list]").isHidden()) await page.getByRole("button", { name: "Về danh sách" }).click();
      await expect(input, d.name).toBeVisible();
      await expect(input, d.name).toHaveAccessibleName(d.label);
      await expect(page.locator(`${HOLDER} *`), d.name).toHaveCount(0);
      await expect(page.locator(BAR), d.name).toHaveCount(1);
      await expect(page.locator("[data-bar-actions]"), d.name).toHaveCount(0);
      const panel = (await box(page, "[data-list-panel]"))!;
      const frame = (await box(page, "[data-list-panel] [data-field-frame]"))!;
      expect(panel.w - frame.w, d.name).toBeLessThanOrEqual(20);
      expect(frame.y - panel.y, d.name).toBeLessThanOrEqual(10);
      // "/" focuses it, without opening anything over the page
      await page.keyboard.press("/");
      await expect(input, d.name).toBeFocused();
    }
  });
}

test("rotation does not move it: the same field in the list panel side by side and in one pane", async ({ page }) => {
  await open(page, "/demo/showcase/mail/", 1180, 820);
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
  await expect(page.locator(`${HOLDER} *`)).toHaveCount(0);
});

test("a hidden list takes its search with it: nothing over an open record on a narrow iPad", async ({ page }) => {
  await open(page, "/demo/sticky-reader/?open=m-1", 820, 1180);
  await expect(page.locator("[data-reader-list]")).toBeHidden();
  await expect(page.locator(PANEL_FIELD)).toBeHidden();
  await expect(page.locator(`${HOLDER} *`)).toHaveCount(0);
  await page.keyboard.press("/");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("INPUT");
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
});

test("it still searches from the panel, and a row, not the search, takes focus back from a record", async ({ page }) => {
  await open(page, "/demo/sticky-fixed/", 820, 1180);
  await page.locator(PANEL_FIELD).fill("#7 ");
  await expect(page.locator("[data-reader-list] [data-item-row]")).toHaveCount(1);
  await page.locator(PANEL_FIELD).fill("");
  await page.locator("[data-reader-list] [data-item-row] button").first().click();
  await expect(page.locator("[data-reader-list]")).toBeHidden();
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[data-item-row]")))).toBe(true);
});

/** The list's scroller, and where the bar is against its stick edge: 0 while all of it shows. */
const SCROLLERS = [
  { name: "fixed page (the list pane scrolls)", url: "/demo/sticky-fixed/", scroller: "[data-reader-list]" },
  { name: "scrolling page (the page scrolls)", url: "/demo/sticky-reader/", scroller: "#main" },
];
const scrollTo = (page: Page, sel: string, y: number) => page.evaluate(([s, top]) => { document.querySelector(s as string)!.scrollTop = top as number; }, [sel, y]);
const searchSeen = (page: Page) => () =>
  page.evaluate(() => {
    const input = document.querySelector<HTMLElement>("[data-list-panel] [data-sticky-bar] input")!;
    const r = input.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return hit === input;
  });
/** Scroll in steps, as a finger does: one jump is one scroll event. */
async function drag(page: Page, sel: string, from: number, to: number) {
  for (let i = 1; i <= 5; i++) {
    await scrollTo(page, sel, from + ((to - from) * i) / 5);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
}

for (const c of SCROLLERS) {
  test(`${c.name}: the search leaves on a scroll down and returns on a scroll up, by transform only, with no scroll write`, async ({ page }) => {
    await open(page, c.url, 1280, 800);
    await expect(page.locator(PANEL_FIELD)).toBeVisible();
    await expect.poll(searchSeen(page)).toBe(true);
    const bar = page.locator(BAR);
    await drag(page, c.scroller, 0, 600);
    await expect(bar).toHaveAttribute("data-stuck", "");
    await expect(bar).toHaveAttribute("data-search-hidden", "all");
    await expect.poll(searchSeen(page)).toBe(false);
    expect(await page.locator(c.scroller).evaluate((e) => e.scrollTop)).toBe(600);
    expect(await bar.evaluate((e) => getComputedStyle(e).position)).toBe("sticky");
    // a finger at rest moves nothing (hysteresis)
    await drag(page, c.scroller, 600, 592);
    await expect(bar).toHaveAttribute("data-search-hidden", "all");
    await drag(page, c.scroller, 592, 480);
    await expect(bar).not.toHaveAttribute("data-search-hidden", /.*/);
    await expect.poll(searchSeen(page)).toBe(true);
    expect(await page.locator(c.scroller).evaluate((e) => e.scrollTop)).toBe(480);
  });

  test(`${c.name}: never hidden at the top, while focused or holding a query; "/" brings it back without moving the list`, async ({ page }) => {
    await open(page, c.url, 1280, 800);
    const bar = page.locator(BAR);
    await expect(page.locator(PANEL_FIELD)).toBeVisible();
    await drag(page, c.scroller, 0, 600);
    await expect(bar).toHaveAttribute("data-search-hidden", "all");
    await page.keyboard.press("/");
    await expect(page.locator(PANEL_FIELD)).toBeFocused();
    await expect.poll(searchSeen(page)).toBe(true);
    expect(await page.locator(c.scroller).evaluate((e) => e.scrollTop)).toBe(600);
    await drag(page, c.scroller, 600, 800);
    await expect(bar).not.toHaveAttribute("data-search-hidden", /.*/);
    await page.locator(PANEL_FIELD).fill("thư");
    await page.locator(PANEL_FIELD).blur();
    await drag(page, c.scroller, 100, 700);
    await expect(bar).not.toHaveAttribute("data-search-hidden", /.*/);
    await page.locator(PANEL_FIELD).fill("");
    await page.locator(PANEL_FIELD).blur();
    await drag(page, c.scroller, 700, 900);
    await expect(bar).toHaveAttribute("data-search-hidden", "all");
    await drag(page, c.scroller, 900, 0);
    await expect.poll(searchSeen(page)).toBe(true);
  });
}

test("a list too short to scroll keeps its search", async ({ page }) => {
  await open(page, "/demo/showcase/mail/", 1180, 820);
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
  await page.locator("[data-reader-list]").hover();
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 200);
  await expect(page.locator(BAR)).not.toHaveAttribute("data-search-hidden", /.*/);
  await expect.poll(searchSeen(page)).toBe(true);
});

test("with filters only the search leaves: the filter rows move up to the panel's top", async ({ page }) => {
  await open(page, "/demo/showcase/mail/", 1180, 420);
  const bar = page.locator(BAR);
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
  const filters = () => page.locator(`${BAR} > :not([data-bar-search], [data-stuck-back])`).first();
  const before = (await filters().boundingBox())!;
  await drag(page, "[data-reader-list]", 0, 200);
  await expect(bar).toHaveAttribute("data-search-hidden", "");
  const panel = (await box(page, "[data-list-panel]"))!;
  await expect.poll(async () => Math.round((await filters().boundingBox())!.y - panel.y)).toBeLessThanOrEqual(10);
  expect((await filters().boundingBox())!.y).toBeLessThan(before.y);
  await expect(filters()).toBeVisible();
});

test("under reduced motion the search leaves and returns with no animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/demo/sticky-fixed/", 1280, 800);
  await expect(page.locator(PANEL_FIELD)).toBeVisible();
  expect(await page.locator(BAR).evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBe(0);
});

test.describe("touch iPad", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const [w, h] of [[820, 1180], [1180, 820]] as const) {
    test(`${w}x${h}: the header's icon is a header button like the page's action; a tap opens the field`, async ({ page }) => {
      await open(page, "/demo/sticky-list/", w, h);
      await expect(page.locator(ICON)).toBeVisible();
      const icon = (await box(page, ICON))!;
      const holder = (await box(page, HOLDER))!;
      const header = (await box(page, "[data-route-header]"))!;
      const action = (await box(page, "[data-route-page-actions] button:last-of-type"))!;
      expect(Math.abs(icon.h - action.h)).toBeLessThan(1);
      expect(Math.abs(holder.w - icon.w)).toBeLessThan(1);
      expect(Math.abs(header.right - 16 - icon.right)).toBeLessThan(1.5);
      expect((await box(page, "[data-route-page-actions]"))!.right).toBeLessThanOrEqual(icon.x);
      await page.locator(ICON).tap();
      await expect(page.locator(`${FRAME} input`)).toBeFocused();
      await expect.poll(width(page, FRAME)).toBe(320);
    });
  }
});

test("phones keep the pill in the bar over the list with its config button; so does place=\"bar\" on a wide layout", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 375, 667);
  await expect(page.locator(`${BAR} [data-field-frame]`)).toBeVisible();
  await expect(page.locator(`${BAR} [data-pill-config]`)).toBeVisible();
  await expect(page.locator(FRAME)).toHaveCount(0);
  await open(page, "/demo/sticky-fixed/", 375, 667);
  await expect(page.locator(`${BAR} [data-field-frame]`)).toBeVisible();
  await expect(page.locator("[data-list-panel] [data-sticky-bar]")).toHaveCount(0);
  await open(page, "/demo/sticky-list/?search=bar", 1280, 800);
  await expect(page.locator(`${BAR} [data-field-frame]`)).toBeVisible();
  await expect(page.locator(ICON)).toHaveCount(0);
});
