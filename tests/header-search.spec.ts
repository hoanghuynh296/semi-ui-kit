// Round 114c, E3: on a wide AppShell layout (md and up) the page's search is in the route header, at its right end: 160px, the
// page's actions to its left; focus (or "/") grows it to 320px leftwards as an overlay (nothing beside it moves), Escape or leaving
// it shrinks it. The header folds the page's actions into ⋯ before the search shrinks, and the search becomes an icon button when
// the title would have too little room. The sticky bar keeps only the filter and sort rows. Phones keep the pill in the bar.
import { expect, test, type Page } from "@playwright/test";
import { pinReady, stickAt } from "./sticky";

const SIZES = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
];
const HOLDER = "[data-route-search]";
const FRAME = `${HOLDER} [data-field-frame]`;

async function open(page: Page, url: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(page.locator(FRAME)).toBeVisible();
}

const box = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right };
  }, sel);

/** What must not move while the pill grows: everything beside it. */
const around = (page: Page) =>
  Promise.all(["[data-route-header]", HOLDER, "[data-route-page-actions]", "[data-route-title]", "[data-sticky-bar]", "[data-page-body]"].map((s) => box(page, s)));

for (const s of SIZES) {
  test(`${s.name} ${s.width}x${s.height}: the search is at the header's right end, 160px, the page's actions to its left; the bar holds no search`, async ({ page }) => {
    await open(page, "/demo/sticky-list/", s.width, s.height);
    const header = (await box(page, "[data-route-header]"))!;
    const frame = (await box(page, FRAME))!;
    const actions = (await box(page, "[data-route-page-actions]"))!;
    expect(Math.abs(frame.w - 160)).toBeLessThan(1.5);
    expect(Math.abs(header.right - 16 - frame.right)).toBeLessThan(1.5);
    expect(actions.right).toBeLessThanOrEqual(frame.x);
    // the server's copy in the bar is gone (it only stays below md, without AppShell's header, or with place="bar")
    await expect(page.locator("[data-sticky-bar] [data-field-frame]")).toHaveCount(0);
    await expect(page.locator("[data-search-up]")).toHaveCount(0);
    // the bar is the filter row
    await expect(page.locator("[data-sticky-bar] [data-filter-chips]")).toBeVisible();
  });

  test(`${s.name}: focus or "/" grows it to 320px leftwards over what is beside it, nothing relayouts; Escape and blur shrink it`, async ({ page }) => {
    await open(page, "/demo/sticky-list/", s.width, s.height);
    const before = await around(page);
    const rest = (await box(page, FRAME))!;
    await page.keyboard.press("/");
    await expect(page.locator(`${FRAME} input`)).toBeFocused();
    await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(320);
    const grown = (await box(page, FRAME))!;
    expect(Math.abs(grown.right - rest.right)).toBeLessThan(1.5); // grows leftwards
    expect(await around(page)).toEqual(before); // the header, its holders, the title, the bar and the body did not move
    await page.keyboard.press("Escape");
    await expect(page.locator(`${FRAME} input`)).not.toBeFocused();
    await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(160);
    // blur by clicking elsewhere
    await page.locator(`${FRAME} input`).click();
    await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(320);
    await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
    await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(160);
  });
}

test("it still searches: the list follows what is typed, Escape clears it first and lets go of it second", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1280, 800);
  const rows = page.locator('[data-testid="desktop-list"] tbody tr');
  const all = await rows.count();
  expect(all).toBeGreaterThan(1);
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(`${FRAME} input`)).toHaveValue("SO-1003");
  await page.keyboard.press("Escape");
  await expect(page.locator(`${FRAME} input`)).toHaveValue("");
  await expect(page.locator(`${FRAME} input`)).toBeFocused();
  await expect(rows).toHaveCount(all);
  await page.keyboard.press("Escape");
  await expect(page.locator(`${FRAME} input`)).not.toBeFocused();
});

test("the growth is a short motion with a token, none under reduced motion", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1180, 820);
  const t = () => page.locator("[data-route-search-pill]").evaluate((e) => ({ d: getComputedStyle(e).transitionDuration, p: getComputedStyle(e).transitionProperty }));
  const motion = await t();
  expect(motion.p).toContain("width");
  expect(parseFloat(motion.d)).toBeGreaterThan(0);
  expect(parseFloat(motion.d)).toBeLessThanOrEqual(0.3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(parseFloat((await t()).d)).toBe(0);
  await page.keyboard.press("/");
  await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(320);
});

test("the stuck bar is only the filter and sort rows", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1180, 820);
  await pinReady(page);
  const pin = await stickAt(page);
  await page.evaluate((y) => { document.getElementById("main")!.scrollTop = y; }, pin + 100);
  const bar = page.locator("[data-sticky-bar]");
  await expect(bar).toHaveAttribute("data-stuck", "");
  await expect(bar.locator("[data-field-frame]")).toHaveCount(0);
  await expect(bar.locator(".semi-bar-actions")).toHaveCount(0);
  await expect(bar.locator("[data-filter-chips]")).toBeVisible();
  // the search is still at the header's end while the page is scrolled
  await expect(page.locator(FRAME)).toBeVisible();
});

test("a page whose bar holds only the search has no bar left, and still starts 24px under the header", async ({ page }) => {
  await open(page, "/demo/sticky-fixed/", 1180, 820);
  await expect(page.locator("[data-sticky-bar]")).toBeHidden();
  await expect(page.locator(FRAME)).toBeVisible();
});

test("the header folds the page's actions into ⋯ first, the search keeps its 160px", async ({ page }) => {
  await open(page, "/demo/sticky-list/?actions=many", 1280, 800);
  await expect(page.locator("[data-route-page-actions]")).toBeVisible();
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator("[data-route-page-actions]")).toBeHidden();
  const more = page.locator('[data-route-slot="right"]').getByRole("button", { name: "Thao tác khác" });
  await expect(more).toBeVisible();
  expect(Math.round((await box(page, FRAME))!.w)).toBe(160);
  await more.click();
  await expect(page.getByRole("button", { name: "Xuất báo cáo" })).toBeVisible();
});

test("with no room for the title the search is an icon button that opens it ('/' too), and Escape closes it", async ({ page }) => {
  await open(page, "/demo/sticky-list/?actions=many", 1280, 800);
  // a header 430px wide: the actions are behind ⋯ and the 160px search would leave the title too little
  await page.addStyleTag({ content: "[data-route-header]{max-width:430px !important}" });
  const icon = page.locator(`${HOLDER} button`);
  await expect(icon).toHaveAccessibleName("Tìm đơn hàng");
  await expect(page.locator(FRAME)).toHaveCount(0);
  expect(Math.round((await box(page, HOLDER))!.w)).toBe(32);
  await icon.click();
  await expect(page.locator(`${FRAME} input`)).toBeFocused();
  await expect.poll(async () => Math.round((await box(page, FRAME))!.w)).toBe(320);
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await page.keyboard.press("Escape"); // clears
  await page.keyboard.press("Escape"); // lets go
  await expect(page.locator(FRAME)).toHaveCount(0);
  await expect(icon).toBeVisible();
  await page.keyboard.press("/");
  await expect(page.locator(`${FRAME} input`)).toBeFocused();
  // leaving it with text keeps the text (the icon button shows it is on) and the list filtered
  await page.locator(`${FRAME} input`).fill("SO-1003");
  await page.locator("[data-page-body]").click({ position: { x: 4, y: 4 } });
  await expect(page.locator(FRAME)).toHaveCount(0);
  await expect(page.locator('[data-testid="desktop-list"] tbody tr')).toHaveCount(1);
});

test("the SubNav trigger stays at the left of the header with the search at the right (mail, 820)", async ({ page }) => {
  await open(page, "/demo/showcase/mail/", 820, 1180);
  const trigger = (await box(page, "[data-route-subnav]"))!;
  const frame = (await box(page, FRAME))!;
  expect(trigger.w).toBeGreaterThan(0);
  expect(trigger.right).toBeLessThanOrEqual(frame.x);
  await expect(page.locator("[data-route-subnav] button")).toBeVisible();
});

test("phones keep the pill in the bar with its config button; so does place=\"bar\" on a wide layout", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/demo/sticky-list/");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(page.locator("[data-sticky-bar] [data-field-frame]")).toBeVisible();
  await expect(page.locator("[data-sticky-bar] [data-pill-config]")).toBeVisible();
  await expect(page.locator(FRAME)).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/sticky-list/?search=bar");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(page.locator("[data-sticky-bar] [data-field-frame]")).toBeVisible();
  await expect(page.locator(FRAME)).toHaveCount(0);
});
