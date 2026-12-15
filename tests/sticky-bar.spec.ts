// StickyContextBar pin behaviour, pinned BarActions slot, and URL state (#150, #129, #124, #139).
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const PRERENDER_BASE = `http://127.0.0.1:${PRERENDER_PORT}`;

// Timers (the focus pin's 250ms, the 1s guard after new results) must not depend on the runner's load (#398): the
// page's clock is paused instead, and only `pause` moves it on. Native scrolling is not on that clock.
async function pauseClock(page: Page) {
  // a minute ahead: the clock runs on between the read and the pause, and a time already past is refused
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
}
/** `ms` of page time after what was just sent has been handled (real time for the browser's own scroll). */
async function pause(page: Page, ms: number) {
  await page.waitForTimeout(ms);
  await page.clock.runFor(ms);
}

/** Sends a realistic trackpad wheel sequence: initial deltas followed by a decelerating momentum tail. */
async function trackpadWheel(page: Page, x: number, y: number, deltas: number[], gapMs = 16) {
  await page.mouse.move(x, y);
  for (const dy of deltas) {
    await page.mouse.wheel(0, dy);
    if (gapMs > 0) await pause(page, gapMs);
  }
}

async function readMetrics(page: Page, innerSelector: string) {
  return page.evaluate((sel) => {
    const main = document.getElementById("main");
    const bar = document.querySelector<HTMLElement>("[data-sticky-bar]");
    const inner = document.querySelector<HTMLElement>(sel);
    return {
      mainScroll: main?.scrollTop ?? -1,
      mainRange: main ? main.scrollHeight - main.clientHeight : -1,
      pinVar: main ? parseFloat(main.style.getPropertyValue("--sticky-pin")) : NaN,
      viewVar: main ? parseFloat(main.style.getPropertyValue("--sticky-view")) : NaN,
      stuck: bar?.hasAttribute("data-stuck") ?? false,
      searching: bar?.hasAttribute("data-searching") ?? false,
      innerScroll: inner?.scrollTop ?? -1,
      innerOverflow: inner ? inner.scrollHeight - inner.clientHeight : -1,
    };
  }, innerSelector);
}

// The page is the one scroller (#353) and the bar sticks natively without a stall. Nothing writes the scroll position in
// answer to the person's scrolling (round 114a, A2): an upward scroll is native from its first notch and the bar unsticks
// once it is above the pin; the old hold at the pin (a wheel takeover, a clamp) is gone.
const SCROLL_TARGETS = [
  { name: "list page", url: "/demo/sticky-list/", width: 1440, over: "[data-page-body]" },
  { name: "list page on a tablet", url: "/demo/sticky-list/", width: 834, over: "[data-page-body]" },
  { name: "list page on a phone", url: "/demo/sticky-list/", width: 430, over: "#main" },
  { name: "list + reader, side by side", url: "/demo/sticky-reader/?open=m-1", width: 1440, over: "[data-reader-list]" },
];

const pinReady = (page: Page) =>
  page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

test("list + reader, one pane: an open record takes the page header's room, and Back brings it back", async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await expect(page.locator("[data-reader-pane]")).toBeVisible();
  await expect(page.locator("[data-sticky-bar]")).toBeHidden();
  // 114a (A7): the page's title is the route header's from md up, so no title row is left in the card to give back
  await expect(page.locator("[data-semi=PageTitle]")).toHaveCount(0);
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(page.locator("[data-sticky-bar]")).toBeVisible();
  await expect(page.locator("header [data-header-title]")).toBeVisible();
});

for (const t of SCROLL_TARGETS) {
  test(`${t.name}: sticks without a stall; an upward scroll is native, never held or pushed back, and unsticks the bar`, async ({ page }) => {
    await page.setViewportSize({ width: t.width, height: 700 });
    await page.goto(t.url);
    await pinReady(page);
    const box = (await page.locator(t.over).first().boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = Math.min(600, box.y + Math.min(200, box.height / 2));
    await page.mouse.move(cx, cy);
    const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
    const { pin, range } = await page.evaluate(() => {
      const m = document.getElementById("main")!;
      return { pin: parseFloat(m.style.getPropertyValue("--sticky-pin")), range: m.scrollHeight - m.clientHeight };
    });
    expect(range, "the page scrolls past the pin").toBeGreaterThan(pin + 40);

    // Down through the pin: every step moves the page by itself, none is swallowed at the pin.
    const step = 20;
    let at = 0;
    while (at < pin + 40) {
      await page.mouse.wheel(0, step);
      const want = Math.min(range, at + step);
      await expect.poll(top, { message: `step to ${want}` }).toBeGreaterThanOrEqual(want - 1);
      at = want;
    }
    await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");

    // Up, one hard gesture with no pause: native from the first notch, so it runs through the pin to the top, never
    // stopped at the pin and never put back (the position only ever goes up the page, step by step).
    let last = await top();
    for (let i = 0; i < Math.ceil(at / step) + 4; i++) {
      await page.mouse.wheel(0, -step);
      await page.waitForTimeout(20);
      const now = await top();
      expect(now, "an upward scroll never moves the page down").toBeLessThanOrEqual(last + 0.5);
      last = now;
    }
    await expect.poll(top).toBe(0);
    await expect(page.locator("[data-sticky-bar]")).not.toHaveAttribute("data-stuck", "");
  });
}

// Round 114a, A2 (guard): the page's scroll position is written by the page only when it answers something other than the
// person's scrolling (a focus pin, new results). No wheel listener that can cancel is on the scroller either (a handler of
// that kind keeps the browser from scrolling until it has run, and was how the old hold wrote against a trackpad's momentum).
for (const t of SCROLL_TARGETS) {
  test(`${t.name}: no scroll-position write and no cancelable wheel listener while a person scrolls`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __writes: string[]; __wheelHandlers: string[]; __scrolling: number };
      w.__writes = [];
      w.__wheelHandlers = [];
      w.__scrolling = -1e9;
      addEventListener("wheel", () => (w.__scrolling = performance.now()), { capture: true, passive: true });
      const note = (what: string) => {
        if (performance.now() - w.__scrolling < 600) w.__writes.push(what);
      };
      const d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!;
      Object.defineProperty(Element.prototype, "scrollTop", { ...d, set(v: number) { note(`scrollTop=${v}`); d.set!.call(this, v); } });
      for (const m of ["scrollTo", "scrollBy", "scroll"] as const) {
        const f = Element.prototype[m] as (...a: unknown[]) => void;
        (Element.prototype as unknown as Record<string, unknown>)[m] = function (this: Element, ...a: unknown[]) { note(m); return f.apply(this, a); };
      }
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) {
        const passive = typeof opts === "object" && opts !== null ? opts.passive : undefined;
        if (type === "wheel" && passive === false && this instanceof Element) w.__wheelHandlers.push((this as Element).id || this.constructor.name);
        return add.call(this, type, fn, opts);
      } as typeof add;
    });
    await page.setViewportSize({ width: t.width, height: 700 });
    await page.goto(t.url);
    await pinReady(page);
    const box = (await page.locator(t.over).first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, Math.min(600, box.y + Math.min(200, box.height / 2)));
    const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
    // down across the pin to the middle of the page, then a long way up, notch after notch, as a trackpad's tail would
    for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 40); await page.waitForTimeout(8); }
    await expect.poll(top).toBeGreaterThan(300);
    for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, -30); await page.waitForTimeout(8); }
    await page.waitForTimeout(300);
    const w = await page.evaluate(() => {
      const x = window as unknown as { __writes: string[]; __wheelHandlers: string[] };
      return { writes: x.__writes, handlers: x.__wheelHandlers };
    });
    expect(w.writes, "scroll position written while the person scrolled").toEqual([]);
    expect(w.handlers, "wheel listeners that can cancel").toEqual([]);
  });
}

test("scroll down to the pin, stop, scroll up: the first upward scroll releases (not held)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const box = (await page.locator("[data-page-body]").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.mouse.wheel(0, pin);
  await expect.poll(top).toBeGreaterThanOrEqual(pin - 1);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, -30);
  await expect.poll(top).toBeLessThan(pin - 10);
});

test("a wheel over the reader beside a list never moves or unpins the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await pinReady(page);
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.evaluate((y) => { document.getElementById("main")!.scrollTop = y; }, pin + 200);
  const box = (await page.locator("[data-reader-pane]").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, Math.min(600, box.y + 100));
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(40); }
  await page.waitForTimeout(300);
  expect(await top(), "the reader keeps its scroll to itself").toBe(pin + 200);
});

test("after the focus pin, the first upward scroll releases the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const box = (await page.locator("[data-page-body]").first().boundingBox())!;
  await page.locator("[data-sticky-bar] input").first().focus();
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await expect.poll(top).toBeGreaterThanOrEqual(pin - 1);
  await page.waitForTimeout(400);
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.wheel(0, -30);
  await expect.poll(top).toBeLessThan(pin - 10);
});

test("a filter or sort change keeps the stuck bar stuck, also with few or no results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const bar = page.locator("[data-sticky-bar]");
  const stuck = async (what: string) => {
    await page.waitForTimeout(300);
    const m = await readMetrics(page, "[data-page-body]");
    expect(m.stuck, what).toBe(true);
    expect(m.mainScroll, what).toBeGreaterThanOrEqual(m.pinVar - 2);
  };
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.scrollTop = parseFloat(m.style.getPropertyValue("--sticky-pin")) + 100;
  });
  await stuck("scrolled");
  await bar.getByRole("button", { name: /Sắp xếp/ }).filter({ visible: true }).click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  await stuck("sorted");
  await bar.getByRole("button", { name: "Trạng thái" }).click();
  await page.getByRole("dialog", { name: "Trạng thái" }).getByRole("checkbox", { name: "Đang xử lý" }).check();
  await page.keyboard.press("Escape");
  await stuck("filtered");
  await bar.locator("input[type='search']").fill("no-matching-row-xyz");
  await stuck("no results");
  await bar.locator("input[type='search']").fill("");
  await stuck("all results again");
});

test("focus pins on short list, chips do not pin, filter/sort/search keep state, and unmount cleans CSS vars", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.clock.install();
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

  // Focusing a filter chip does NOT pin or set data-searching.
  const statusChip = page.locator("[data-sticky-bar]").getByRole("button", { name: "Trạng thái" });
  await statusChip.focus();
  await page.waitForTimeout(300);
  let m = await readMetrics(page, "[data-page-body]");
  expect(m.mainScroll).toBe(0);
  expect(m.stuck).toBe(false);
  expect(m.searching).toBe(false);

  // Changing filter while unpinned keeps it unpinned.
  await statusChip.click();
  await page.getByRole("dialog", { name: "Trạng thái" }).getByRole("checkbox", { name: "Đang xử lý" }).check();
  await page.keyboard.press("Escape");
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(false);
  expect(m.mainScroll).toBe(0);

  // Focusing the search input on a short list (2 rows) smoothly pins it in <= 250ms.
  const searchInput = page.locator("[data-sticky-bar] input[type='search']");
  // On the page's clock: a loaded runner draws too few frames to read a wall-clock 350ms as the pin's 250ms (#398).
  await pauseClock(page);
  await searchInput.focus();
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-searching", "");
  await page.clock.runFor(250 + 20); // the pin's duration and the frame that ends it
  await expect.poll(async () => (await readMetrics(page, "[data-page-body]")).stuck).toBe(true); // marked on the scroll event
  await page.clock.resume();
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);
  expect(Math.abs(m.mainScroll - m.pinVar)).toBeLessThanOrEqual(2);

  // Typing a search that yields 0 results while pinned keeps it pinned.
  await searchInput.fill("no-matching-row-xyz");
  await page.waitForTimeout(100);
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);
  expect(Math.abs(m.mainScroll - m.pinVar)).toBeLessThanOrEqual(2);

  // Clearing search & changing sort while pinned keeps it pinned.
  await searchInput.fill("");
  await searchInput.blur();
  await page.locator("[data-sticky-bar]").getByRole("button", { name: /Sắp xếp/ }).filter({ visible: true }).click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  m = await readMetrics(page, "[data-page-body]");
  expect(m.stuck).toBe(true);

  // Unmounting StickyContextBar clears --sticky-pin, --sticky-view, and data-sticky-host.
  await page.getByTestId("toggle-bar").click();
  await expect(page.locator("[data-sticky-bar]")).toHaveCount(0);
  const cleaned = await page.evaluate(() => {
    const main = document.getElementById("main");
    return {
      host: main?.hasAttribute("data-sticky-host") ?? false,
      pin: main?.style.getPropertyValue("--sticky-pin") ?? "",
      view: main?.style.getPropertyValue("--sticky-view") ?? "",
    };
  });
  expect(cleaned).toEqual({ host: false, pin: "", view: "" });
});

test("BarActions slot (#378, #355): outside the pill, several actions are one ••• menu, 44px, hidden on focus & out of a11y tree", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });

  const field = page.locator("[data-sticky-bar] [data-field-frame]");
  const actionsWrap = page.locator("[data-sticky-bar] [data-bar-actions]");

  // Unpinned: BarActions is hidden (out of the a11y tree) and the pill takes the whole row.
  await expect(actionsWrap).toBeHidden();
  await expect(page.locator("[data-sticky-bar]").getByRole("button", { name: "Thao tác khác" })).toHaveCount(0);
  const wideWidth = (await field.boundingBox())!.width;

  // Pin by wheel down.
  const bodyBox = await page.locator("[data-page-body]").boundingBox();
  await trackpadWheel(page, bodyBox!.x + 120, bodyBox!.y + 120, [48, 80, 96]);
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");
  await expect(actionsWrap).toBeVisible();

  // Three actions: ONE round ••• button, outside the pill (not a child of it), as high as the pill.
  const buttons = actionsWrap.locator("button");
  await expect(buttons).toHaveCount(1);
  await expect(buttons.first()).toHaveAttribute("aria-label", "Thao tác khác");
  await expect(field.locator("[data-bar-actions]")).toHaveCount(0);
  await page.waitForTimeout(300); // the slot widens in 150ms
  const geom = await page.evaluate(() => {
    const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
    const b = document.querySelector("[data-bar-actions] button")!.getBoundingClientRect();
    return { w: b.width, h: b.height, fh: f.height, gap: b.left - f.right, inside: b.left < f.right };
  });
  expect(geom.inside).toBe(false);
  expect(Math.abs(geom.h - geom.fh)).toBeLessThanOrEqual(1);
  expect(Math.abs(geom.w - geom.h)).toBeLessThanOrEqual(1);
  expect(Math.abs(geom.gap - 8)).toBeLessThanOrEqual(1);
  expect((await field.boundingBox())!.width).toBeLessThan(wideWidth);

  // The menu lists the primary first, then the others in order.
  await buttons.first().click();
  const items = page.getByRole("menuitem");
  await expect(items).toHaveText(["Tạo đơn", "Làm mới", "Xuất CSV"]);
  await page.keyboard.press("Escape");

  // Focusing the search field hides BarActions (out of a11y tree) and the pill is wide again; blurring restores them.
  const searchInput = page.locator("[data-sticky-bar] input[type='search']");
  await searchInput.focus();
  await expect(actionsWrap).toBeHidden();
  await expect(page.locator("[data-sticky-bar]").getByRole("button", { name: "Thao tác khác" })).toHaveCount(0);
  await searchInput.blur();
  await expect(actionsWrap).toBeVisible();
});

async function pinBar(page: Page) {
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const bodyBox = await page.locator("[data-page-body]").boundingBox();
  await trackpadWheel(page, bodyBox!.x + 120, bodyBox!.y + 120, [48, 80, 96]);
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");
  await page.waitForTimeout(300); // the slot widens in 150ms
}

test("BarActions (#378): the lone main action is a round 44px icon-only button, outside the pill; showLabel keeps its label inside the 44px, clear of the pill", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  for (const mode of ["one", "label"]) {
    await page.goto(`/demo/sticky-list/?bar=${mode}`);
    await pinBar(page);
    const btn = page.locator("[data-sticky-bar] [data-bar-actions] button");
    await expect(btn).toHaveCount(1);
    await expect(btn).toHaveAttribute("aria-label", "Tạo đơn");
    const g = await page.evaluate(() => {
      const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
      const e = document.querySelector("[data-sticky-bar] [data-bar-actions] button")!;
      const b = e.getBoundingClientRect();
      return { w: b.width, h: b.height, fh: f.height, left: b.left, fright: f.right, text: e.textContent!.trim(), radius: getComputedStyle(e).borderTopLeftRadius, wrapRight: e.parentElement!.getBoundingClientRect().right, right: b.right };
    });
    expect(Math.abs(g.h - g.fh)).toBeLessThanOrEqual(1);
    expect(g.left).toBeGreaterThanOrEqual(g.fright + 7); // outside the pill, 8px apart
    expect(parseFloat(g.radius)).toBeGreaterThanOrEqual(g.h / 2 - 1); // round
    expect(g.right).toBeLessThanOrEqual(g.wrapRight + 1); // the wrapper does not clip it
    if (mode === "one") {
      expect(Math.abs(g.w - g.h)).toBeLessThanOrEqual(1);
      expect(g.text).toBe("");
    } else {
      expect(g.text).toBe("Tạo đơn");
      expect(g.w).toBeGreaterThan(g.h);
    }
  }
});

for (const density of ["", "airy"]) test(`BarActions (#402): a showLabel label longer than 24rem is cut inside the cap, density "${density}"`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/?bar=label");
  await page.evaluate((d) => d && document.documentElement.setAttribute("data-density", d), density);
  await pinBar(page);
  const btn = page.locator("[data-sticky-bar] [data-bar-actions] button");
  await btn.locator("span").evaluate((el) => (el.textContent = "Tạo đơn hàng mới và gửi xác nhận cho khách hàng qua email, tin nhắn"));
  const g = await btn.evaluate((e) => {
    const span = e.querySelector("span")!;
    return { w: e.getBoundingClientRect().width, right: e.getBoundingClientRect().right, wrapRight: e.parentElement!.getBoundingClientRect().right, cut: span.scrollWidth - span.clientWidth };
  });
  expect(g.w).toBeLessThanOrEqual(24 * 16 + 1);
  expect(g.right).toBeLessThanOrEqual(g.wrapRight + 1);
  expect(g.cut).toBeGreaterThan(0);
});

test("BarActions (#378): the ••• menu button reports aria-expanded and gets focus back after Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/");
  await pinBar(page);
  const more = page.locator("[data-sticky-bar] [data-bar-actions] button");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toBeFocused();
});

test("BarActions (#378): dark scheme and reduced motion keep the buttons shown, 44px and outside the pill", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/demo/sticky-list/");
  await pinBar(page);
  const more = page.locator("[data-sticky-bar] [data-bar-actions] button");
  await expect(more).toBeVisible();
  const g = await page.evaluate(() => {
    const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
    const b = document.querySelector("[data-sticky-bar] [data-bar-actions] button")!.getBoundingClientRect();
    return { h: b.height, fh: f.height, outside: b.left >= f.right };
  });
  expect(Math.abs(g.h - g.fh)).toBeLessThanOrEqual(1);
  expect(g.outside).toBe(true);
});

test("SearchPill config button (#378): round, inside the pill, badge counts filters + a non-default sort, the panel has no search field, Escape closes it; none from 640px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const config = page.locator("[data-sticky-bar] [data-field-frame] [data-pill-config]");

  // nothing on: no badge
  await page.goto("/demo/sticky-list/");
  await expect(config).toBeVisible();
  await expect(config).toHaveAttribute("aria-label", "Bộ lọc và sắp xếp");
  await expect(config.locator("[data-semi=CountBadge]")).toHaveCount(0);

  // one filter group: 1; plus a non-default sort: 2
  await page.goto("/demo/sticky-list/?f.status=done");
  await expect(config).toHaveAttribute("aria-label", "Bộ lọc và sắp xếp, 1 đang áp dụng");
  await expect(config.locator("[data-semi=CountBadge]")).toHaveText("1");
  await page.goto("/demo/sticky-list/?f.status=done&sort=total.desc");
  await expect(config.locator("[data-semi=CountBadge]")).toHaveText("2");

  // round and inside the pill's box
  const g = await page.evaluate(() => {
    const f = document.querySelector("[data-sticky-bar] [data-field-frame]")!.getBoundingClientRect();
    const e = document.querySelector("[data-pill-config]")!;
    const b = e.getBoundingClientRect();
    return { w: b.width, h: b.height, radius: getComputedStyle(e).borderTopLeftRadius, inside: b.top >= f.top && b.bottom <= f.bottom && b.left >= f.left && b.right <= f.right };
  });
  expect(Math.abs(g.w - g.h)).toBeLessThanOrEqual(1);
  expect(parseFloat(g.radius)).toBeGreaterThanOrEqual(g.h / 2 - 1);
  expect(g.inside).toBe(true);

  await config.click();
  const dialog = page.getByRole("dialog", { name: "Bộ lọc" });
  await expect(dialog).toBeVisible();
  await expect(config).toHaveAttribute("aria-expanded", "true");
  await expect(dialog.getByRole("searchbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(config).toHaveAttribute("aria-expanded", "false");

  // from 640px the filter row is shown instead
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(config).toBeHidden();
});

test("URL state (#129, #124, #139): legacy rewrite, patch single entry, ?sort= sync/reload/Back, and single radio arrow keys", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });

  // 1. Legacy params rewritten once after hydration with replace (zero extra history entries).
  await page.goto(`${PRERENDER_BASE}/sticky/list?status=done&old_q=SO-1002`);
  await expect(page).toHaveURL(/f\.status=done/);
  await expect(page).toHaveURL(/q=SO-1002/);
  await expect(page).not.toHaveURL(/[?&]status=/);
  await expect(page).not.toHaveURL(/[?&]old_q=/);
  const histAfterLegacy = await page.evaluate(() => history.length);

  // 114a (A7): the page's actions are the route header's; this unstyled test app has no width to fit them, so they sit behind its ⋯
  const act = async (id: string) => {
    const button = page.getByTestId(id);
    if (!(await button.isVisible())) await page.locator("header[data-semi=RouteHeader]").getByRole("button", { name: "Thao tác khác" }).click();
    await button.click();
  };

  // 2. patch() changes multiple filters in ONE history entry.
  await act("patch-filters");
  await expect(page).toHaveURL(/f\.status=done/);
  await expect(page).toHaveURL(/f\.box=sales/);
  const histAfterPatch = await page.evaluate(() => history.length);
  expect(histAfterPatch).toBe(histAfterLegacy + 1);

  // External replaceFilters replaces without adding a history entry.
  await act("replace-ext");
  await expect(page).toHaveURL(/f\.status=open/);
  expect(await page.evaluate(() => history.length)).toBe(histAfterPatch);

  // 3. ?sort=key.dir shared by FilterChipRow, DataTable, and FilterPanel; restores on reload and Back; onResultsChange matches.
  await page.locator("[data-sticky-bar] input[type='search']").fill("");
  await page.locator("[data-sticky-bar]").getByRole("button", { name: /Sắp xếp/ }).first().click();
  await page.getByRole("menuitemradio", { name: "Giá trị cao" }).click();
  await expect(page).toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1039/);

  await page.reload();
  await expect(page).toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1039/);

  await page.goBack();
  await expect(page).not.toHaveURL(/sort=total\.desc/);
  await expect(page.getByTestId("result-ids")).toHaveText(/^SO-1003/);

  // 4. #139: empty single chip is disabled (cannot open empty menu).
  const emptyChip = page.locator("[data-sticky-bar]").getByRole("button", { name: "Kho hàng" });
  await expect(emptyChip).toBeDisabled();

  // 5. #139: FilterPanel single radiogroup has accessible name (no extra wrapping role="group") and arrowing adds ZERO history entries.
  await act("open-panel");
  const dialog = page.getByRole("dialog", { name: "Bộ lọc" });
  await expect(dialog).toBeVisible();
  // "Hộp thư" is active (f.box=sales), so FilterPanel opens its accordion automatically.
  const radioGroup = dialog.getByRole("radiogroup", { name: "Hộp thư" });
  await expect(radioGroup).toBeVisible();
  const hasExtraGroup = await radioGroup.evaluate((el) => Boolean(el.parentElement?.getAttribute("role") === "group"));
  expect(hasExtraGroup).toBe(false);

  const histBeforeArrows = await page.evaluate(() => history.length);
  const checkedRadio = radioGroup.locator("input[type='radio']:checked");
  await checkedRadio.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(page).toHaveURL(/f\.box=/);
  expect(await page.evaluate(() => history.length)).toBe(histBeforeArrows);

  // 6. DataTable.onResultsChange with inline rows/columns + setState does not infinite-loop.
  await page.waitForTimeout(200);
  const calls1 = Number(await page.getByTestId("results-calls").textContent());
  await page.waitForTimeout(200);
  const calls2 = Number(await page.getByTestId("results-calls").textContent());
  expect(calls1).toBeGreaterThan(0);
  expect(calls1).toBeLessThan(15);
  expect(calls2).toBe(calls1);
});

test("short-list focus-pin works below md (< 768px), reduced-motion pins instantly, and wheel cancels smoothTo", async ({ page }) => {
  // (a) Short-list focus-pin at < 768px (phone viewport, no layout-pin CSS).
  await page.setViewportSize({ width: 430, height: 820 });
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const phoneInput = page.locator("[data-sticky-bar] input[type='search']");
  await phoneInput.focus();
  await page.waitForTimeout(350);
  const phoneMetrics = await readMetrics(page, "[data-page-body]");
  expect(phoneMetrics.stuck).toBe(true);
  expect(Math.abs(phoneMetrics.mainScroll - phoneMetrics.pinVar)).toBeLessThanOrEqual(2);

  // (b1) Reduced-motion pins synchronously without waiting 250ms.
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo/sticky-list/?short=1");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const reducedInput = page.locator("[data-sticky-bar] input[type='search']");
  await reducedInput.focus();
  const reducedScroll = await page.evaluate(() => {
    const m = document.getElementById("main")!;
    return { y: m.scrollTop, pin: parseFloat(m.style.getPropertyValue("--sticky-pin")) };
  });
  expect(Math.abs(reducedScroll.y - reducedScroll.pin)).toBeLessThanOrEqual(2);

  // (b2) Wheel during smoothTo cancels the animation and fallback timer does not snap back to pin.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo/sticky-list/");
  await page.waitForFunction(() => {
    const m = document.getElementById("main");
    return m && parseFloat(m.style.getPropertyValue("--sticky-pin")) > 0;
  });
  const desktopInput = page.locator("[data-sticky-bar] input[type='search']");
  await desktopInput.focus();
  await page.waitForTimeout(30);
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.dispatchEvent(new WheelEvent("wheel", { deltaY: -40, bubbles: true, cancelable: true }));
    m.scrollTop = 0;
  });
  await page.waitForTimeout(360);
  const afterCancel = await readMetrics(page, "[data-page-body]");
  expect(afterCancel.mainScroll).toBeLessThan(afterCancel.pinVar - 2);
  expect(afterCancel.stuck).toBe(false);
});

// opening and closing a record writes the URL, but the results are the same: the scroll stays where it was
test("opening and closing a record from deep in the results keeps the scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/");
  await pinReady(page);
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.evaluate(() => {
    const m = document.getElementById("main")!;
    m.scrollTop = parseFloat(m.style.getPropertyValue("--sticky-pin")) + 400;
  });
  const row = page.getByTestId("desktop-list").locator("tbody tr").nth(14);
  await row.scrollIntoViewIfNeeded();
  const before = await top();
  await row.locator("td").nth(2).click();
  await expect(page).toHaveURL(/open=/);
  await page.waitForTimeout(400);
  expect(await top()).toBe(before);
  await page.goBack();
  await expect(page).not.toHaveURL(/open=/);
  await page.waitForTimeout(400);
  expect(await top()).toBe(before);
});

test("a table header with stickyHeader sticks under the bar, and at the top without one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/?head=1");
  await pinReady(page);
  const gap = () =>
    page.evaluate(() => {
      const m = document.getElementById("main")!;
      const th = m.querySelector("[data-testid='desktop-list'] thead th")!.getBoundingClientRect();
      const bar = m.querySelector("[data-sticky-bar]");
      return Math.round(th.top - (bar ? bar.getBoundingClientRect().bottom : m.getBoundingClientRect().top));
    });
  const deep = () => page.evaluate(() => void (document.getElementById("main")!.scrollTop = 600));
  await deep();
  await expect.poll(async () => Math.abs(await gap())).toBeLessThanOrEqual(1);
  await page.getByTestId("toggle-bar").evaluate((b: HTMLElement) => b.click());
  await expect(page.locator("[data-sticky-bar]")).toHaveCount(0);
  await deep();
  await expect.poll(async () => Math.abs(await gap())).toBeLessThanOrEqual(1);
});

test("an action chip runs its command: nothing in the URL, nothing counted as a filter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-list/?action=1");
  await pinReady(page);
  const bar = page.locator("[data-sticky-bar]");
  for (const log of ["picked owner;", "picked owner;picked owner;"]) {
    await bar.getByRole("button", { name: "Thêm bộ lọc" }).click();
    await page.getByRole("menuitem", { name: "Người phụ trách" }).click();
    await expect(page.getByTestId("action-log")).toHaveText(log);
  }
  expect(new URL(page.url()).search).toBe("?action=1");
  await expect(bar.getByRole("button", { name: "Xoá lọc" })).toHaveCount(0);
});

// #402: under a finger (pointer: coarse) every round control of the phone's sticky bar takes a 44px tap, drawn or not.
test.describe("coarse pointer", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

  /** A tap 44px across and down around the middle hits the control (a hit area may reach past its box). The corners are
   * the round ones: (±15, ±15) is inside a 44px circle. */
  const takes44 = async (control: Locator) => {
    await expect(control).toBeVisible();
    await expect
      .poll(() =>
        control.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          const misses: string[] = [];
          for (const [dx, dy] of [[0, 0], [-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5], [-15, -15], [15, -15], [-15, 15], [15, 15]])
            if (!el.contains(document.elementFromPoint(x + dx, y + dy))) misses.push(`${dx},${dy}`);
          return misses;
        }),
      )
      .toEqual([]);
  };
  const stick = async (page: Page) => {
    await pinReady(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await page.evaluate(() => {
      const m = document.getElementById("main")!;
      m.scrollTop = parseFloat(m.style.getPropertyValue("--sticky-pin")) + 100;
    });
    await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");
  };

  for (const mode of ["", "one", "label"]) {
    test(`the filters button is a 44px target (#402) and a phone's stuck bar has no action beside it${mode && ` (${mode})`}`, async ({ page }) => {
      await page.goto(`/demo/sticky-list/${mode && `?bar=${mode}`}`);
      await stick(page);
      await takes44(page.locator("[data-sticky-bar] [data-pill-config]"));
      await expect(page.locator("[data-sticky-bar] [data-bar-actions] button")).toBeHidden();
    });
  }
});
