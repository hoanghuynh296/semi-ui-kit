// Install as an app (A5, DESIGN_SYSTEM.md §2c): the head an installable product sends, the manifest, the safe areas of the shell,
// and the "Toàn màn hình" switch of "Giao diện" (a browser tab with the Fullscreen API only; keyboard).
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;
type P = import("@playwright/test").Page;

/** An app with no Settings: the avatar menu's one item "Giao diện" opens a dialog with the screen. */
async function openAppearance(page: P) {
  await page.locator('[aria-label^="Tài khoản"]').click();
  await page.getByRole("menuitem", { name: "Giao diện" }).click();
  const dialog = page.getByRole("dialog", { name: "Giao diện" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("The head of an installable app: viewport-fit=cover, the Apple meta tags and the manifest link; no zoom lock", async ({ page }) => {
  await page.goto(`${BASE}/motion/orders`);
  const meta = (name: string) => page.locator(`head meta[name="${name}"]`).getAttribute("content");
  const viewport = await meta("viewport");
  expect(viewport).toContain("viewport-fit=cover");
  expect(viewport).toContain("width=device-width");
  expect(viewport).not.toMatch(/user-scalable|maximum-scale/);
  expect(await meta("apple-mobile-web-app-capable")).toBe("yes");
  expect(await meta("mobile-web-app-capable")).toBe("yes");
  expect(await meta("apple-mobile-web-app-title")).toBe("Semi regression");
  expect(await meta("apple-mobile-web-app-status-bar-style")).toBe("default");
  await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
});

test("The manifest: standalone, the scope is the app root, so every route is inside it", async ({ page, request }) => {
  const res = await request.get(`${BASE}/manifest.webmanifest`);
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.display).toBe("standalone");
  expect([m.scope, m.start_url, m.id]).toEqual(["/", "/", "/"]);
  expect(m.name).toBe("Semi regression app");
  expect(m.short_name).toBe("Semi");
  expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  // every route the shell links to is under the scope
  await page.goto(`${BASE}/motion/orders`);
  const hrefs = await page.locator("aside a[href^='/']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h.startsWith(m.scope)).toBe(true);
});

test("AppShell pads the safe areas from md, not twice: its frame takes max(8px, inset), the phone's pieces keep their own", async ({ page }) => {
  await page.goto(`${BASE}/motion/orders`);
  const pad = () => page.locator("[data-app-shell]").evaluate((el) => {
    const c = getComputedStyle(el);
    return [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft];
  });
  await page.setViewportSize({ width: 1180, height: 820 });
  // no inset in a browser tab: the frame's own 8px
  expect(await pad()).toEqual(["8px", "8px", "8px", "8px"]);
  // an inset (a stand-in custom property cannot reach env(), so read the rule instead): the class holds max(0.5rem, env(...)) per side
  const rule = await page.evaluate(() => {
    const text = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((r) => r.cssText); } catch { return []; } }).join("\n");
    return ["top", "right", "bottom", "left"].map((side) => text.includes(`env(safe-area-inset-${side}`));
  });
  expect(rule).toEqual([true, true, true, true]);
  // a phone: the frame has no padding (the route header, the column and the tab bar pad themselves)
  await page.setViewportSize({ width: 375, height: 667 });
  expect(await pad()).toEqual(["0px", "0px", "0px", "0px"]);
});

test("'Toàn màn hình' in 'Giao diện': a switch that enters and leaves fullscreen from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto(`${BASE}/motion/orders`);
  const supported = await page.evaluate(() => Boolean(document.fullscreenEnabled));
  test.skip(!supported, "this browser has no Fullscreen API");
  const dialog = await openAppearance(page);
  const sw = dialog.getByRole("switch", { name: "Toàn màn hình" });
  await expect(sw).toBeVisible();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.focus();
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await expect(sw).toHaveAttribute("aria-checked", "false");
});

test("'Toàn màn hình' follows the browser: Escape (the browser's own way out) turns the switch off", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto(`${BASE}/motion/orders`);
  test.skip(!(await page.evaluate(() => Boolean(document.fullscreenEnabled))), "this browser has no Fullscreen API");
  const dialog = await openAppearance(page);
  const sw = dialog.getByRole("switch", { name: "Toàn màn hình" });
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await page.evaluate(() => document.exitFullscreen()); // what Escape does
  await expect(sw).toHaveAttribute("aria-checked", "false");
});

test("'Toàn màn hình' is hidden in an installed app (display-mode standalone, iOS navigator.standalone) and without the Fullscreen API", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  // installed: display-mode matches standalone
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    const fake = (q: string) => ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
    window.matchMedia = ((q: string) => (q.includes("display-mode: standalone") ? fake(q) : real(q))) as typeof window.matchMedia;
  });
  await page.goto(`${BASE}/motion/orders`);
  let dialog = await openAppearance(page);
  await expect(dialog.getByRole("radio").first()).toBeVisible();
  await expect(dialog.getByRole("switch", { name: "Toàn màn hình" })).toHaveCount(0);
  // iOS: navigator.standalone, no display-mode
  const page2 = await page.context().newPage();
  await page2.setViewportSize({ width: 1180, height: 820 });
  await page2.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await page2.goto(`${BASE}/motion/orders`);
  dialog = await openAppearance(page2);
  await expect(dialog.getByRole("radio").first()).toBeVisible();
  await expect(dialog.getByRole("switch", { name: "Toàn màn hình" })).toHaveCount(0);
  // no Fullscreen API (iPhone Safari)
  const page3 = await page.context().newPage();
  await page3.setViewportSize({ width: 1180, height: 820 });
  await page3.addInitScript(() => {
    for (const k of ["fullscreenEnabled", "webkitFullscreenEnabled"]) Object.defineProperty(Document.prototype, k, { value: false, configurable: true });
  });
  await page3.goto(`${BASE}/motion/orders`);
  dialog = await openAppearance(page3);
  await expect(dialog.getByRole("radio").first()).toBeVisible();
  await expect(dialog.getByRole("switch", { name: "Toàn màn hình" })).toHaveCount(0);
});

test("In an installed app the status bar follows the theme: one theme-color meta on the panel colour, kept after a theme change; a product's own is never touched", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    const fake = (q: string) => ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
    window.matchMedia = ((q: string) => (q.includes("display-mode: standalone") ? fake(q) : real(q))) as typeof window.matchMedia;
  });
  await page.goto(`${BASE}/motion/orders`);
  const bar = () => page.locator('head meta[name="theme-color"]').evaluateAll((ms) => ms.map((m) => (m as HTMLMetaElement).content));
  const panel = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--semi-panel").trim());
  // bar and panel are read together, in the same task: the panel read before ThemeProvider has applied the theme (hydration) is the pre-theme colour
  const barAndPanel = () => page.evaluate(() => ({ bar: [...document.querySelectorAll<HTMLMetaElement>('head meta[name="theme-color"]')].map((m) => m.content), panel: getComputedStyle(document.documentElement).getPropertyValue("--semi-panel").trim() }));
  const follows = async () => { const s = await barAndPanel(); return JSON.stringify(s.bar) === JSON.stringify([s.panel]) && s.panel !== ""; };
  await expect.poll(follows).toBe(true);
  const light = await panel();
  await page.evaluate(() => localStorage.setItem("semi-theme", "dark"));
  const dialog = await openAppearance(page);
  await dialog.getByRole("radio", { name: "Tối" }).click();
  await expect.poll(async () => (await panel()) !== light).toBe(true);
  await expect.poll(follows).toBe(true);
  // a product's own theme-color wins
  await page.evaluate(() => {
    document.head.querySelectorAll("meta[data-semi-theme-color]").forEach((m) => m.remove());
    const own = document.createElement("meta");
    own.name = "theme-color";
    own.content = "#123456";
    document.head.appendChild(own);
  });
  await dialog.getByRole("radio", { name: "Sáng" }).click();
  await expect.poll(async () => (await panel()) === light).toBe(true);
  expect(await bar()).toEqual(["#123456"]);
});

test("In a browser tab nothing sets a theme-color (the product's choice)", async ({ page }) => {
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await expect(page.locator('head meta[name="theme-color"]')).toHaveCount(0);
});
