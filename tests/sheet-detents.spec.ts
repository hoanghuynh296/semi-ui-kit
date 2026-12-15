// #247: bottom sheet detents on Drawer, in the server-rendered app (tests/prerender-app/app/sheet-detents).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const H = 844;
const LARGE = H - 12;
const URL_ = `http://127.0.0.1:${PRERENDER_PORT}/sheet-detents/closed`;
const CLOSED = /sheet-detents\/closed$/;
test.use({ viewport: { width: 390, height: H }, hasTouch: true });

const sheet = (p: Page) => p.locator('[data-semi="Drawer"] [role="dialog"]');
const grab = (p: Page) => p.locator("[data-sheet-grabber]");
const height = async (p: Page) => Math.round((await sheet(p).boundingBox())!.height);
// resting: the height and, after a drag below it, the place
const settled = (p: Page, h: number, bottom = H) =>
  expect.poll(async () => { const b = (await sheet(p).boundingBox())!; return [Math.round(b.height), Math.round(b.y + b.height)]; }).toEqual([h, bottom]);
async function start(p: Page, id: string) {
  await p.goto(URL_);
  await p.waitForFunction(() => { const el = document.querySelector("main"); return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$")); });
  await p.locator(`[data-case="${id}"]`).click();
}
async function openCase(p: Page, id: string) {
  await start(p, id);
  await expect(sheet(p)).toBeVisible();
  await sheet(p).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}
/** A touch drag of the grabber (CDP, so the browser does its own gesture arbitration). */
async function touchDrag(p: Page, x: number, from: number, to: number, { steps = 20, ms = 16, release = true, hold = 0 } = {}) {
  const c = await p.context().newCDPSession(p);
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let i = 1; i <= steps; i++) {
    await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + ((to - from) * i) / steps }] });
    await p.waitForTimeout(ms);
  }
  if (hold) await p.waitForTimeout(hold);
  const end = () => c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  if (release) await end();
  return end;
}

test("the grabber is a labelled 44px button: click, Enter, Space and arrows change the detent", async ({ page }) => {
  await openCase(page, "filters");
  await settled(page, H / 2);
  const g = page.getByRole("button", { name: "Mở rộng bảng" });
  const box = (await g.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await expect(g).toBeFocused();
  await expect(g).toHaveAttribute("aria-expanded", "false");
  await g.click();
  await settled(page, LARGE);
  await expect(g).toHaveAttribute("aria-expanded", "true");
  for (const [key, h] of [["Enter", H / 2], ["Space", LARGE], ["ArrowDown", H / 2], ["ArrowDown", H / 2], ["ArrowUp", LARGE]] as const) {
    await g.focus();
    await page.keyboard.press(key);
    await settled(page, h);
  }
  // focus order and trap
  await page.keyboard.press("Tab");
  await expect(sheet(page).getByRole("button", { name: "Đóng", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Áp dụng" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('[data-case="filters"]')).toBeFocused();
});

test("a touch drag follows the finger, settles on the nearest detent and dismisses downward", async ({ page }) => {
  await openCase(page, "filters");
  const top = H / 2 + 12;
  const release = await touchDrag(page, 195, top, top - 100, { release: false, hold: 150 });
  expect(Math.abs((await height(page)) - (H / 2 + 100))).toBeLessThanOrEqual(1);
  await release();
  await settled(page, H / 2);
  await touchDrag(page, 195, top, top - 300, { hold: 150 });
  await settled(page, LARGE);
  await touchDrag(page, 195, 24, 324, { hold: 150 });
  await settled(page, H / 2);
  await touchDrag(page, 195, top, top + 80, { hold: 150 });
  await settled(page, H / 2);
  await expect(sheet(page)).toBeVisible();
  await touchDrag(page, 195, top, top + 280, { hold: 150 });
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(CLOSED);
});

test("a flick goes one stop; from large it stops at medium, from medium it closes", async ({ page }) => {
  await openCase(page, "large");
  await settled(page, LARGE);
  await touchDrag(page, 195, 24, 144, { steps: 6, ms: 0 });
  await settled(page, H / 2);
  await touchDrag(page, 195, H / 2 + 12, H / 2 + 112, { steps: 5, ms: 0 });
  await expect(sheet(page)).toHaveCount(0);
});

test("a mouse drag works, its click does not toggle; a refused close comes back up", async ({ page }) => {
  await openCase(page, "keep");
  const y = H / 2 + 12;
  await page.mouse.move(195, y);
  await page.mouse.down();
  await page.mouse.move(195, y + 30, { steps: 5 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await settled(page, H / 2);
  await expect(grab(page)).toHaveAttribute("aria-expanded", "false");
  await touchDrag(page, 195, y, y + 300, { hold: 150 });
  await expect.poll(async () => Math.round((await sheet(page).boundingBox())!.y)).toBe(H / 2);
  await expect(sheet(page)).toBeVisible();
});

test("scrolling the content never drags the sheet, and the page behind does not move", async ({ page }) => {
  await openCase(page, "long");
  const body = page.locator('[data-line="0"]').locator("..");
  const before = (await sheet(page).boundingBox())!;
  const y = await page.evaluate(() => window.scrollY);
  const at = (await body.boundingBox())!;
  await touchDrag(page, 195, at.y + at.height - 20, at.y + 20);
  expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  expect(await sheet(page).boundingBox()).toEqual(before);
  await touchDrag(page, 195, at.y + 20, at.y + at.height - 10); // back
  await touchDrag(page, 195, at.y + 20, at.y + at.height - 10); // past the top
  expect(await sheet(page).boundingBox()).toEqual(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
});

test("modal: everything behind is inert, the toast region is not; a confirm in the app tree still works", async ({ page }) => {
  await openCase(page, "nested");
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  expect(await page.locator('[data-semi="ToastHost"]').evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await page.locator("[data-open-confirm]").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  expect(await confirm.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(sheet(page)).toBeVisible();
  await expect(page.locator("[data-open-confirm]")).toBeFocused();
  await page.locator("[data-open-modal]").click();
  await expect(page.getByRole("dialog", { name: "Chọn người giao" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Chọn người giao" })).toHaveCount(0);
  await expect(page.locator("[data-open-modal]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
});

test("non-modal at medium: the page scrolls and answers, Tab is free, Escape only from inside; large is modal", async ({ page }) => {
  await openCase(page, "order");
  expect(await sheet(page).getAttribute("aria-modal")).toBeNull();
  expect(await page.locator("[inert]").count()).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe(`${H / 2}px`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: /Lê Phước/ }).click();
  await expect(sheet(page)).toHaveAccessibleName(/Lê Phước/);
  await page.getByLabel("Tìm đơn").focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeVisible();
  await expect(page.getByLabel("Tìm đơn")).toBeFocused();
  // growing to large by a drag while focus is in the page: focus comes in, the page is inert
  await touchDrag(page, 195, H / 2 + 12, 60, { hold: 150 });
  await settled(page, LARGE);
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await expect(grab(page)).toBeFocused();
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  await grab(page).click();
  await settled(page, H / 2);
  expect(await page.locator("[inert]").count()).toBe(0);
  await page.getByLabel("Tìm đơn").focus();
  await grab(page).focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe("");
});

test("Back closes; changing the detent adds no history", async ({ page }) => {
  await openCase(page, "filters");
  const n = await page.evaluate(() => history.length);
  await grab(page).click();
  await settled(page, LARGE);
  expect(await page.evaluate(() => history.length)).toBe(n);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(CLOSED);
});

// Round 113x X4: a Back the browser already animated (the iPhone's edge swipe) closes a sheet with no slide of ours, also when its
// open state is in the URL. Chromium's goBack has no animation of its own: `hasUAVisualTransition` is set by hand. A real
// iPhone is UNVERIFIED.
for (const [visual, slides] of [[true, false], [false, true]] as const) {
  test(`Back with hasUAVisualTransition ${visual}: the sheet ${slides ? "slides out" : "is gone with no exit"}`, async ({ page }) => {
    await page.addInitScript(`for (const E of [PopStateEvent, window.NavigateEvent]) E && Object.defineProperty(E.prototype, "hasUAVisualTransition", { configurable: true, get: () => ${visual} });`);
    await openCase(page, "filters");
    await page.evaluate(() => {
      const w = window as unknown as { __closing: boolean };
      w.__closing = false;
      new MutationObserver(() => void (document.querySelector('[data-semi="Drawer"] [data-closing]') && (w.__closing = true))).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-closing"] });
    });
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __closing: boolean }).__closing)).toBe(slides);
  });
}

// where the browser cannot tell (no `hasUAVisualTransition`): a touch screen's Back swipe is instant, but a script's own
// history.back() (a × that goes back through the history) has no browser animation, so the sheet slides out
for (const [how, slides] of [["goBack", false], ["history.back()", true]] as const) {
  test(`touch, the browser cannot tell: ${how} ${slides ? "slides the sheet out" : "closes it with no exit"}`, async ({ page }) => {
    await page.addInitScript(`for (const E of [PopStateEvent, window.NavigateEvent]) E && Object.defineProperty(E.prototype, "hasUAVisualTransition", { configurable: true, get: () => undefined });`);
    await openCase(page, "filters");
    await page.evaluate(() => {
      const w = window as unknown as { __closing: boolean };
      w.__closing = false;
      new MutationObserver(() => void (document.querySelector('[data-semi="Drawer"] [data-closing]') && (w.__closing = true))).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-closing"] });
    });
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    if (how === "goBack") await page.goBack();
    else await page.evaluate(() => history.back());
    await expect(sheet(page)).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __closing: boolean }).__closing)).toBe(slides);
  });
}

test("keyboard (visualViewport emulated): the sheet sits on it, is as tall as what is left, and goes back", async ({ page }) => {
  await openCase(page, "form");
  const kb = (h: number) =>
    page.evaluate((height) => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => height });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, h);
  await kb(508); // no field focused: nothing
  await settled(page, H / 2);
  await page.getByLabel("Họ tên").focus();
  await kb(508);
  await settled(page, 496, 508);
  await expect.poll(async () => Math.round((await sheet(page).boundingBox())!.y)).toBe(12);
  await kb(844);
  await settled(page, H / 2);
});

test("reduced motion: settles at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCase(page, "filters");
  await grab(page).evaluate((el: HTMLElement) => el.click());
  expect(await height(page)).toBe(LARGE);
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).transitionProperty + getComputedStyle(el).animationName)).toBe("opacitysemi-fade-in");
});

test("a controlled detent that refuses a change: asked once per press, the sheet stays, also after a drag", async ({ page }) => {
  await openCase(page, "fixed");
  await grab(page).click();
  await page.keyboard.press("ArrowDown");
  await settled(page, H / 2);
  await expect(grab(page)).toHaveAttribute("aria-expanded", "false");
  await touchDrag(page, 195, H / 2 + 12, 100, { hold: 150 });
  await settled(page, H / 2);
  expect(await page.evaluate(() => window.__sheetAsked)).toEqual(["large", "large"]);
  expect(await sheet(page).getAttribute("style")).not.toMatch(/height|transform/);
});

test("a non-modal sheet opened from a Modal stays modal, and the Modal gets focus back", async ({ page }) => {
  await start(page, "modal");
  await page.locator("[data-open-over]").click();
  const s = page.getByRole("dialog", { name: "Danh sách người giao" });
  await expect(s).toHaveAttribute("aria-modal", "true");
  expect(await page.locator('[data-semi="Modal"]').evaluate((el: HTMLElement) => el.inert)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"))).toBe("");
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await s.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(s).toHaveCount(0);
  await expect(page.locator("[data-open-over]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-semi="Modal"]')).toHaveCount(0);
  await expect(page.locator('[data-case="modal"]')).toBeFocused();
});

test("a Modal over a non-modal sheet: the trap is the Modal's; afterwards the page is usable again", async ({ page }) => {
  await openCase(page, "order");
  await page.locator("[data-page-modal]").click();
  const m = page.getByRole("dialog", { name: "Chọn người giao" });
  await expect(m).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await m.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(m).toHaveCount(0);
  await expect(page.locator("[data-page-modal]")).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});

test("a sheet over a sheet: the lower one is inert, Escape closes one at a time, focus goes back down", async ({ page }) => {
  await openCase(page, "stack");
  await page.locator("[data-open-upper]").click();
  const up = page.getByRole("dialog", { name: "Bảng trên" });
  const low = page.locator('[role="dialog"]', { hasText: "Bảng dưới" });
  await expect(up).toHaveAttribute("aria-modal", "true");
  expect(await low.evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  expect(await up.evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  await expect(page.locator("[data-open-upper]")).toBeFocused();
  expect(await low.evaluate((el) => !!el.closest("[inert]"))).toBe(false);
  expect(await page.locator("main").evaluate((el) => !!el.closest("[inert]"))).toBe(true);
  // again: the marks of the first time are gone
  await page.locator("[data-open-upper]").click();
  expect(await up.evaluate((el) => el.contains(document.activeElement) && !el.closest("[inert]"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
  await expect(page.locator('[data-case="stack"]')).toBeFocused();
});

for (const how of ["Escape", "drag"])
  test(`reopening while it slides out turns round and stays (${how})`, async ({ page }) => {
    await openCase(page, "quick");
    const before = await sheet(page).elementHandle();
    await grab(page).click();
    await settled(page, LARGE);
    await grab(page).click();
    await settled(page, H / 2);
    // frame by frame: no jump down when it turns round
    await page.evaluate(() => {
      const ys: number[] = ((window as unknown as { ys: number[] }).ys = []);
      const el = document.querySelector('[role="dialog"]')!;
      const f = () => { ys.push(el.getBoundingClientRect().y); requestAnimationFrame(f); };
      f();
    });
    if (how === "Escape") await page.keyboard.press("Escape");
    else await touchDrag(page, 195, H / 2 + 12, H / 2 + 292, { hold: 150 });
    await page.waitForTimeout(900);
    await settled(page, H / 2);
    expect(await sheet(page).evaluate((el, b) => el === b, before)).toBe(true);
    expect(await sheet(page).evaluate((el: HTMLElement) => [el.inert, el.contains(document.activeElement), el.style.transform])).toEqual([false, true, ""]);
    const ys = await page.evaluate(() => (window as unknown as { ys: number[] }).ys);
    expect(Math.max(...ys)).toBeLessThan(H); // it never reached the bottom
    expect(Math.max(...ys)).toBeGreaterThan(H / 2 + 5);
  });

test("a keyboard that shrinks the page (resizes-content): a medium sheet takes the space left, then goes back", async ({ page }) => {
  await openCase(page, "form");
  await page.setViewportSize({ width: 390, height: 508 }); // no field focused: a smaller window
  await settled(page, 320, 508);
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
  await page.getByLabel("Họ tên").focus();
  await page.setViewportSize({ width: 390, height: 508 });
  await settled(page, 496, 508);
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
});

test("open from the server render on: the sheet comes after hydration, without an error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL_.replace("closed", "open"));
  await expect(sheet(page)).toBeVisible();
  await settled(page, H / 2);
  expect(await sheet(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(errors.filter((e) => !/favicon|404/.test(e))).toEqual([]);
});

test("one detent: no button, the drag still closes", async ({ page }) => {
  await openCase(page, "one");
  await expect(grab(page)).toHaveCount(0);
  await touchDrag(page, 195, H / 2 + 12, H / 2 + 292, { hold: 150 });
  await expect(sheet(page)).toHaveCount(0);
});

for (const width of [820, 1280])
  test(`from sm up nothing changes (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    const shape = async () =>
      sheet(page).evaluate((el) => ({
        box: JSON.stringify(el.getBoundingClientRect()),
        html: el.outerHTML.replace(/«[^»]*»|_[rR]_\w+_/g, "id"),
        max: getComputedStyle(el).maxHeight,
      }));
    await openCase(page, "unset");
    const before = await shape();
    await openCase(page, "filters");
    expect(await shape()).toEqual(before);
    await openCase(page, "order");
    await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  });

const focusIn = (l: import("@playwright/test").Locator) => l.evaluate((el) => el.contains(document.activeElement));
const isInert = (l: import("@playwright/test").Locator) => l.evaluate((el) => !!el.closest("[inert]"));
const rotate = async (p: Page) => {
  for (const width of [844, 390]) {
    await p.setViewportSize({ width, height: width === 844 ? 390 : H });
    await p.waitForTimeout(150);
  }
};

// #269 review 1: their backdrop is the panel's sibling
for (const id of ["CommandDialog", "CommandPalette", "DetailOverlay", "Drawer"])
  test(`a tap outside closes a ${id} over a sheet and gives focus back`, async ({ page }) => {
    await openCase(page, "layers");
    await page.setViewportSize({ width: 600, height: H });
    await page.locator(`[data-layer="${id}"]`).click();
    const top = page.locator(`[data-semi="${id}"]`).last();
    const panel = top.locator('[role="dialog"]');
    await expect(panel).toBeVisible();
    expect(await focusIn(panel)).toBe(true);
    expect(await isInert(top)).toBe(false);
    expect(await isInert(page.getByLabel("Tìm đơn"))).toBe(true);
    expect(await isInert(top.locator("> [aria-hidden]").first())).toBe(false);
    // DetailOverlay covers a whole phone: no finger reaches its backdrop
    if (id === "DetailOverlay") await page.keyboard.press("Escape");
    else await page.touchscreen.tap(4, 4);
    await expect(panel).toHaveCount(id === "Drawer" ? 1 : 0); // the sheet under it is a Drawer too
    // (a Command takes focus before its trap sees the opener, so it cannot give it back: the sheet takes it)
    if (id.startsWith("Command")) await expect.poll(() => focusIn(page.getByRole("dialog", { name: "Bảng nền" }))).toBe(true);
    else await expect(page.locator(`[data-layer="${id}"]`)).toBeFocused();
    await expect(page.getByRole("dialog", { name: "Bảng nền" })).toBeVisible();
    await expect(page.locator("[role=dialog]")).toHaveCount(1);
  });

test("crossing 640 under a confirm, and growing to large under a Modal, leave the top dialog its focus", async ({ page }) => {
  await openCase(page, "nested");
  await page.locator("[data-open-confirm]").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await rotate(page);
  expect(await focusIn(confirm)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(page.locator("[data-open-confirm]")).toBeFocused();
  // a field of a Modal keeps its focus and text
  await page.locator("[data-open-modal]").click();
  const field = page.getByLabel("Tên người giao");
  await field.fill("Tr");
  await rotate(page);
  await page.keyboard.type("ang");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Trang");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-open-modal]")).toBeFocused();
  await page.keyboard.press("Escape");
  // `detent="large"` from outside while a Modal is over a non-modal sheet
  await openCase(page, "order");
  await page.locator("[data-page-modal]").click();
  await field.fill("Tr");
  await page.evaluate(() => window.__sheetLarge!());
  await expect(page.locator('[data-semi="Drawer"] [role="dialog"]')).toHaveAttribute("data-detent", "large");
  await page.keyboard.type("ang");
  await expect(field).toHaveValue("Trang");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-page-modal]")).toBeFocused();
});

test("a sheet that turned modal under a Modal takes focus when the Modal's opener in the page is inert", async ({ page }) => {
  await openCase(page, "order");
  await page.locator('[data-case="quick"]').waitFor();
  await page.evaluate(() => {
    const b = document.querySelector<HTMLElement>("[data-page-modal]")!;
    document.querySelector<HTMLElement>('[aria-label="Tìm đơn"]')!.focus();
    b.click();
  });
  await expect(page.getByLabel("Tên người giao")).toBeVisible();
  await page.evaluate(() => window.__sheetLarge!());
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-semi="Modal"]')).toHaveCount(0);
  await expect(grab(page)).toBeFocused();
});

test("two modal sheets, rotated: the lower one stays the inert one", async ({ page }) => {
  // the upper one comes first in the tree, so its effects run first
  await openCase(page, "stack");
  await page.locator("[data-open-first]").click();
  const up = page.getByRole("dialog", { name: "Bảng đứng trước" });
  const low = page.locator('[role="dialog"]', { hasText: "Bảng dưới" });
  await expect(up).toBeVisible();
  await rotate(page);
  expect([await isInert(low), await isInert(up)]).toEqual([true, false]);
  expect(await focusIn(up)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  expect(await isInert(low)).toBe(false);
});

test("two sheets opened in one commit: the lower one is inert", async ({ page }) => {
  await start(page, "two");
  const up = page.getByRole("dialog", { name: "Bảng trên" });
  await expect(up).toBeVisible();
  const low = page.locator('[role="dialog"]', { hasText: "Bảng đứng trước" });
  expect([await isInert(low), await isInert(up)]).toEqual([true, false]);
});

test("crossing 640 during a drag leaves no inline height or transform, above and back below", async ({ page }) => {
  for (const to of [60, H - 120]) {
    await openCase(page, "filters");
    const top = H / 2 + 12;
    const release = await touchDrag(page, 195, top, to, { release: false, hold: 50 });
    expect(await sheet(page).getAttribute("style")).toMatch(/height|transform/);
    await page.setViewportSize({ width: 844, height: 900 });
    await expect(grab(page)).toHaveCount(0);
    expect(await sheet(page).evaluate((el: HTMLElement) => [el.style.height, el.style.transform, el.hasAttribute("data-dragging")])).toEqual(["", "", false]);
    const b = (await sheet(page).boundingBox())!;
    expect(Math.round(b.y + b.height)).toBe(900);
    await release();
    await page.setViewportSize({ width: 390, height: H });
    await settled(page, H / 2);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
  }
});

test("inert spares ToastHost and screen-reader live regions, not content that sits in a live region", async ({ page }) => {
  await openCase(page, "filters");
  expect(await isInert(page.locator("[data-in-log]"))).toBe(true);
  expect(await isInert(page.locator("[data-visible-live]"))).toBe(true);
  expect(await isInert(page.locator("[data-sr-live]"))).toBe(false);
  expect(await isInert(page.locator("[data-hidden-live]"))).toBe(false);
  await expect(page.locator("next-route-announcer")).toHaveCount(1);
  expect(await isInert(page.locator("next-route-announcer"))).toBe(false);
  expect(await isInert(page.locator('[data-semi="ToastHost"]'))).toBe(false);
  expect(await isInert(page.getByLabel("Tìm đơn"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
});

// #269 review 2
test("a node the sheet's own child puts on <body> stays usable, also after a confirm; so does a later one", async ({ page }) => {
  await openCase(page, "widget");
  const w = page.locator("[data-body-widget]");
  await page.evaluate(() => {
    const d = document.createElement("div");
    d.id = "later";
    d.innerHTML = "<button>Sau</button>";
    document.body.appendChild(d);
  });
  for (const round of [0, 1]) {
    expect([await isInert(w), await isInert(page.locator("#later")), await isInert(page.getByLabel("Tìm đơn"))]).toEqual([false, false, true]);
    if (round) break;
    await page.locator("[data-widget-confirm]").click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  }
  await page.setViewportSize({ width: 844, height: 900 });
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
  expect(await isInert(w)).toBe(false);
  const b = (await w.boundingBox())!;
  await page.touchscreen.tap(b.x + 20, b.y + 20);
  await expect(w).toHaveAttribute("data-pressed", "");
  await expect(sheet(page)).toBeVisible();
});

test("a body node that was there is inert, with data-semi-floating it is not: tap, focus and Escape work", async ({ page }) => {
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => setTimeout(() => {
    for (const [id, floating, left] of [["plain", false, 8], ["opted", true, 160]] as const) {
      const b = document.createElement("button");
      b.id = id;
      b.textContent = id;
      if (floating) b.setAttribute("data-semi-floating", "");
      b.style.cssText = `position:fixed;top:8px;left:${left}px;z-index:999;width:120px;height:44px`;
      b.onclick = () => b.setAttribute("data-pressed", "");
      document.body.appendChild(b);
    }
  }, 300)));
  await page.goto(URL_);
  await page.locator("#opted").waitFor();
  await page.waitForTimeout(500);
  await page.locator('[data-case="filters"]').click();
  await settled(page, H / 2);
  expect([await isInert(page.locator("#plain")), await isInert(page.locator("#opted"))]).toEqual([true, false]);
  await page.touchscreen.tap(200, 30);
  await expect(page.locator("#opted")).toHaveAttribute("data-pressed", "");
  await expect(sheet(page)).toBeVisible();
  await page.locator("#opted").focus();
  await expect(page.locator("#opted")).toBeFocused();
  await page.keyboard.press("Tab"); // Tab out of it comes back into the sheet
  await page.keyboard.press("Tab");
  expect(await focusIn(sheet(page))).toBe(true);
  await page.locator("#opted").focus();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
});

test("the app's own inert wins when the sheet closes; what it clears meanwhile stays out of use until then", async ({ page }) => {
  const aside = page.locator("[data-app-inert]");
  const set = (v: boolean) => page.evaluate((x) => window.__appInert!(x), v);
  const own = () => aside.evaluate((el: HTMLElement) => el.inert);
  await openCase(page, "nested");
  expect(await own()).toBe(true);
  await set(true);
  await page.locator("[data-open-confirm]").click(); // another walk
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await own()).toBe(true);
  // inert before it opened, cleared while it is open: still behind, then free
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-case="filters"]')!.click());
  await expect(sheet(page)).toBeVisible();
  await set(false);
  await page.waitForTimeout(50);
  expect(await own()).toBe(true);
  // set and cleared in one go, then set from outside React and cleared again
  await aside.evaluate((el: HTMLElement) => { el.inert = true; el.inert = false; });
  await page.waitForTimeout(50);
  expect(await own()).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await own()).toBe(false);
  expect(await page.locator("[inert]").count()).toBe(0);
});

test("ToastHost mounted late, and twice: both stay usable, what is beside them does not", async ({ page }) => {
  await openCase(page, "filters");
  const late = page.locator("[data-late-toasts]");
  for (const n of [1, 2]) {
    await page.evaluate((x) => window.__toasts!(x), n);
    await expect(late.locator('[data-semi="ToastHost"]')).toHaveCount(n);
  }
  for (const i of [0, 1]) expect(await isInert(late.locator('[data-semi="ToastHost"]').nth(i))).toBe(false);
  expect(await isInert(late.getByText("Khác"))).toBe(true);
  expect(await isInert(page.getByLabel("Tìm đơn"))).toBe(true);
  await page.evaluate(() => window.__toasts!(0));
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.locator("[inert]").count()).toBe(0);
});

test("a non-modal sheet, 390 to 844 and back: focus stays in it, Escape closes; under a Modal nothing moves", async ({ page }) => {
  await openCase(page, "order");
  await sheet(page).getByRole("button", { name: "Đóng", exact: true }).focus();
  await page.setViewportSize({ width: 844, height: 900 });
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  expect(await focusIn(sheet(page))).toBe(true);
  await page.setViewportSize({ width: 390, height: H });
  await settled(page, H / 2);
  expect(await focusIn(sheet(page))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  // focus in the page is not pulled in on the way back down
  await openCase(page, "order");
  await page.locator("[data-page-modal]").click();
  const field = page.getByLabel("Tên người giao");
  await field.fill("Tr");
  await rotate(page);
  await expect(field).toBeFocused();
});

test("non-modal: a press on its text, then Escape, closes it; modal it is not focusable and Tab stays inside", async ({ page }) => {
  await openCase(page, "order");
  await page.getByLabel("Tìm đơn").focus();
  await sheet(page).locator("h2").click();
  await expect(sheet(page)).toBeFocused();
  // growing to large from there: focus is on a control of the sheet, not on the body
  await touchDrag(page, 195, H / 2 + 12, 60, { hold: 150 });
  await settled(page, LARGE);
  await expect(grab(page)).toBeFocused();
  expect(await sheet(page).getAttribute("tabindex")).toBeNull();
  await page.keyboard.press("Shift+Tab");
  expect(await focusIn(sheet(page))).toBe(true);
  await grab(page).click();
  await settled(page, H / 2);
  await page.getByLabel("Tìm đơn").focus();
  await sheet(page).locator("h2").click();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
});

test("non-modal turned modal by crossing 640: focus comes in, typing does not land in the page", async ({ page }) => {
  await openCase(page, "order");
  await page.getByLabel("Tìm đơn").focus();
  await page.setViewportSize({ width: 844, height: 900 });
  await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
  await expect.poll(() => focusIn(sheet(page))).toBe(true);
  await page.keyboard.type("abc");
  await expect(page.locator('[aria-label="Tìm đơn"]')).toHaveValue("");
});

test("Escape during a drag: after reopening, Enter on the grabber works", async ({ page }) => {
  await openCase(page, "filters");
  const release = await touchDrag(page, 195, H / 2 + 12, H / 2 - 60, { release: false });
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await release();
  await page.locator('[data-case="filters"]').click();
  await settled(page, H / 2);
  await grab(page).focus();
  await page.keyboard.press("Enter");
  await settled(page, LARGE);
});

test("two non-modal sheets: closing the upper one leaves the lower one's --semi-sheet-inset", async ({ page }) => {
  const inset = () => page.evaluate(() => document.documentElement.style.getPropertyValue("--semi-sheet-inset"));
  await openCase(page, "pair");
  expect(await inset()).toBe(`${H / 2}px`);
  await page.locator("[data-open-pair]").click();
  const up = page.getByRole("dialog", { name: "Cặp trên" });
  await expect(up).toBeVisible();
  expect(await up.getAttribute("aria-modal")).toBeNull();
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
  expect(await inset()).toBe(`${H / 2}px`);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await inset()).toBe("");
});

test("nonModalAtMedium opened from a Modal: [data-autofocus] has the focus", async ({ page }) => {
  await start(page, "modal");
  await page.locator("[data-open-over]").click();
  await expect(page.getByRole("button", { name: "Chọn người này" })).toBeFocused();
});

test("a short screen (568x320): medium and large are different heights", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await openCase(page, "filters");
  const medium = await height(page);
  expect(medium).toBeGreaterThanOrEqual(200);
  await grab(page).click();
  await settled(page, 308, 320);
  expect(308 - medium).toBeGreaterThanOrEqual(64);
});

test("without matchMedia (a test DOM) a closed or open Drawer does not throw", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await start(page, "unset"); // hydrated: Next and the theme need it
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await page.evaluate(() => { (window as unknown as { matchMedia?: unknown }).matchMedia = undefined; });
  await page.locator('[data-case="filters"]').click();
  await expect(sheet(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("a link in the title takes its own taps under the grabber, whose target stays 96x44", async ({ page }) => {
  await openCase(page, "link");
  const g = (await grab(page).boundingBox())!;
  expect([g.width, g.height]).toEqual([96, 44]);
  const a = (await sheet(page).getByRole("link").boundingBox())!;
  const at = { x: g.x + g.width / 2, y: Math.max(a.y, g.y) + 6 };
  expect(at.y).toBeLessThan(g.y + g.height);
  await page.touchscreen.tap(at.x, at.y);
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#don");
  await openCase(page, "link");
  // above the link it is still the grabber
  await page.touchscreen.tap(g.x + g.width / 2, g.y + 10);
  await settled(page, LARGE);
  await page.keyboard.press("Tab");
  await expect(sheet(page).getByRole("link")).toBeFocused();
});

for (const theme of ["dark", "light"])
  test(`axe (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => { try { localStorage.setItem("theme", t); localStorage.setItem("semi-theme", t); } catch {} }, theme);
    for (const id of ["filters", "order", "long", "one", "link"]) {
      await openCase(page, id);
      await page.evaluate((t) => { document.documentElement.classList.toggle("dark", t === "dark"); document.documentElement.dataset.theme = t; }, theme);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).include('[data-semi="Drawer"]').analyze();
      expect(r.violations.map((v) => `${id}: ${v.id} ${v.nodes[0].html}`)).toEqual([]);
    }
  });
