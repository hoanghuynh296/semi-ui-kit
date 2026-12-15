// A phone's pushed screens, iOS's push and pop (round 113z, Z5; DESIGN_SYSTEM.md §4g "Pushed screens"): a SubNav item's screen
// slides in from the right over a still copy of the list that moves left and dims, `‹` slides it out; nothing plays while
// "Hiệu ứng chuyển trang" is off or under reduced motion, nor for a Back the browser already animated, nor on a wide screen.
import { expect, test } from "@playwright/test";

const URL = "/demo/settings-list/";
const COLUMN = "[data-page-column]";
type P = import("@playwright/test").Page;
const phone = { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true } as const;
const turn = (page: P, v: "on" | "off") => page.addInitScript((x) => localStorage.setItem("semi-page-motion", x), v);
const open = async (page: P) => {
  await page.goto(URL);
  await expect(page.getByRole("heading", { name: "Cài đặt", level: 1 })).toBeVisible();
};
/** Everything of the push still on the page. */
const traces = (page: P) =>
  page.evaluate(() => ({
    top: document.querySelectorAll("[data-push]").length,
    under: document.querySelectorAll("[data-push-under]").length,
    ghosts: document.querySelectorAll("[data-push-ghost]").length,
    root: document.documentElement.hasAttribute("data-pushing"),
  }));
const clean = (page: P) => expect.poll(() => traces(page).then((t) => t.top + t.under + t.ghosts + (t.root ? 1 : 0)), { timeout: 3000 }).toBe(0);

test.describe("phone", () => {
  test.use(phone);

  test("with the setting on a SubNav item pushes in and ‹ pops it out; the copy of the old screen is under and gone after", async ({ page }) => {
    await turn(page, "on");
    await open(page);
    // watch the first frames of each run: the attributes are on for the length of the animation only
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { __seen: string[] }).__seen = seen;
      new MutationObserver(() => {
        const t = document.querySelector("[data-push]");
        const u = document.querySelector("[data-push-under]");
        if (t) seen.push(`${t.getAttribute("data-push")}:${u ? (u.hasAttribute("data-push-ghost") ? "ghost" : "page") : "none"}`);
      }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-push", "data-push-under"] });
    });
    await page.locator("[data-page-subnav]").getByText("Bảo mật", { exact: true }).tap();
    await expect(page.locator(`${COLUMN}[data-sub-screen="item"]`)).toBeVisible();
    await clean(page);
    await page.locator("[data-page-subnav-back] button").first().tap();
    await expect(page.locator(`${COLUMN}[data-sub-screen="list"]`)).toBeVisible();
    await clean(page);
    const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
    expect(seen).toContain("in:ghost"); // the new screen over a copy of the list
    expect(seen).toContain("out:page"); // the copy of the item leaving over the real list
  });

  test("the pushed screen starts off the right edge and the screen under it moves 30% left and dims", async ({ page }) => {
    await turn(page, "on");
    await open(page);
    await page.evaluate(() => {
      const el = document.querySelector("[data-page-column]") as HTMLElement;
      const rec: { top: number; under: number; filter: string }[] = [];
      (window as unknown as { __rec: typeof rec }).__rec = rec;
      const tick = () => {
        const t = document.querySelector("[data-push]");
        const u = document.querySelector("[data-push-under]");
        if (t && u) rec.push({ top: t.getBoundingClientRect().left, under: u.getBoundingClientRect().left, filter: getComputedStyle(u).filter });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      void el;
    });
    await page.locator("[data-page-subnav]").getByText("Bảo mật", { exact: true }).tap();
    await clean(page);
    const rec = await page.evaluate(() => (window as unknown as { __rec: { top: number; under: number; filter: string }[] }).__rec);
    expect(rec.length).toBeGreaterThan(3);
    // while it moves, the screen under is shifted by 30% of the pushed one's progress; at the end (-30% of 375px, brightness 0.89)
    const last = rec[rec.length - 1];
    expect(Math.max(...rec.map((r) => r.top))).toBeGreaterThan(20);
    expect(last.under).toBeLessThan(-90);
    expect(last.under).toBeGreaterThan(-115);
    expect(last.filter).toMatch(/brightness\(0\.8[89]/);
  });

  test("setting off (the default), reduced motion and a Back the browser animated play nothing", async ({ page, browser }) => {
    await open(page); // never chosen: off
    await page.locator("[data-page-subnav]").getByText("Bảo mật", { exact: true }).tap();
    await expect(page.locator(`${COLUMN}[data-sub-screen="item"]`)).toBeVisible();
    expect(await traces(page)).toEqual({ top: 0, under: 0, ghosts: 0, root: false });

    const ctx = await browser.newContext({ ...phone, reducedMotion: "reduce" });
    const quiet = await ctx.newPage();
    await turn(quiet, "on");
    await open(quiet);
    await quiet.locator("[data-page-subnav]").getByText("Bảo mật", { exact: true }).tap();
    await expect(quiet.locator(`${COLUMN}[data-sub-screen="item"]`)).toBeVisible();
    expect(await traces(quiet)).toEqual({ top: 0, under: 0, ghosts: 0, root: false });
    await ctx.close();
  });

  test("the browser's own Back (the edge swipe slides the page itself) plays no pop of ours", async ({ page }) => {
    // Chromium's goBack has no animation of its own: the claim of the browser (hasUAVisualTransition) is made by hand, as chat-history.spec.ts does. A real iPhone is UNVERIFIED.
    await page.addInitScript(
      `for (const E of [PopStateEvent, window.NavigateEvent]) E && Object.defineProperty(E.prototype, "hasUAVisualTransition", { configurable: true, get: () => true });`,
    );
    await turn(page, "on");
    await open(page);
    await page.locator("[data-page-subnav]").getByText("Bảo mật", { exact: true }).tap();
    await expect(page.locator(`${COLUMN}[data-sub-screen="item"]`)).toBeVisible();
    await clean(page);
    await page.evaluate(() => {
      const seen: number[] = [];
      (window as unknown as { __n: number[] }).__n = seen;
      new MutationObserver(() => void (document.querySelector("[data-push]") && seen.push(1))).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-push"] });
    });
    await page.goBack();
    await expect(page.locator(`${COLUMN}[data-sub-screen="list"]`)).toBeVisible();
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as unknown as { __n: number[] }).__n.length)).toBe(0);
    expect(await traces(page)).toEqual({ top: 0, under: 0, ghosts: 0, root: false });
  });
});

test("a phone's record (DetailOverlay) slides in, and out as a picture of itself that is gone after", async ({ browser }) => {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  await turn(page, "on");
  await page.goto("/demo/title-toggle/");
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __seen: string[] }).__seen = seen;
    new MutationObserver(() => {
      const t = document.querySelector("[data-push]");
      if (t) seen.push(`${t.getAttribute("data-push")}:${t.hasAttribute("data-push-ghost") ? "copy" : "real"}`);
    }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-push"] });
  });
  await page.getByRole("button", { name: "Mở chi tiết" }).tap();
  await expect(page.locator('[data-semi="DetailOverlay"]')).toBeVisible();
  await clean(page);
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-semi="DetailOverlay"]')).toHaveCount(0);
  await clean(page);
  const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
  expect(seen).toContain("in:real");
  expect(seen).toContain("out:copy");
  await ctx.close();
});

test("a wide screen never pushes: the SubNav card switches in place", async ({ page }) => {
  await turn(page, "on");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(URL);
  await page.locator("[data-page-subnav]").getByRole("button", { name: "Bảo mật" }).click();
  await page.waitForTimeout(500);
  expect(await traces(page)).toEqual({ top: 0, under: 0, ghosts: 0, root: false });
});
