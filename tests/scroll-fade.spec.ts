// The bottom fade of a scroller is an overlay (#369): the scroller's own ::after (a sticky box of no net height), not a
// mask on the scrolled content and not a node beside it. Geometry on the static demo pages (app/demo/scroll-fade,
// app/demo/sticky-reader); the prerender app has no CSS, so it only checks SSR and hydration.
import { expect, test, type Locator, type Page } from "@playwright/test";

const FADE = "[data-scroll-fade]";

async function open(page: Page, width = 1280, height = 800) {
  await page.setViewportSize({ width, height });
  await page.goto("/demo/scroll-fade/");
  await expect(page.locator('[role="dialog"][aria-label="Danh sách dài"]')).toBeVisible();
  await expect(page.locator('[role="dialog"][aria-label="Danh sách dài"]')).toHaveAttribute("data-scroll-fade", "");
}
const popover = (page: Page) => page.locator('[role="dialog"][aria-label="Danh sách dài"]');
const area = (page: Page, label: string) => page.getByRole("region", { name: label, exact: true });

/** The pseudo's computed box (a pseudo-element has no rect: its height and offsets are read from the style). */
const pseudo = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { position: s.position, z: s.zIndex, height: parseFloat(s.height), content: s.content, pointer: s.pointerEvents, bg: s.backgroundImage };
  });

/** The pixels of a strip at the bottom of a scroller, with and without the fade, to see that the fade is painted. */
async function strip(page: Page, loc: Locator, offset: number) {
  const b = (await loc.boundingBox())!;
  return page.screenshot({ clip: { x: b.x + 8, y: b.y + b.height - offset - 2, width: Math.min(120, b.width - 16), height: 2 } });
}
async function paintedByFade(page: Page, loc: Locator, offset: number) {
  const faded = await strip(page, loc, offset);
  await loc.evaluate((el) => el.removeAttribute("data-scroll-fade"));
  const plain = await strip(page, loc, offset);
  await loc.evaluate((el) => el.setAttribute("data-scroll-fade", ""));
  return !faded.equals(plain);
}

test("a fixed, z-indexed popover fades at its bottom: an overlay in its own stacking context, not a mask", async ({ page }) => {
  await open(page);
  const pop = popover(page);
  expect(await pop.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  const p = await pseudo(pop);
  expect(p.position).toBe("sticky");
  expect(p.z).toBe("1");
  expect(p.pointer).toBe("none");
  expect(p.height).toBeGreaterThan(8);
  expect(p.height).toBeLessThanOrEqual(48);
  expect(p.bg).toContain("linear-gradient");
  // nothing is masked, and no node was added: every [data-scroll-fade] is a scroller itself
  expect(await page.evaluate(() => document.querySelectorAll('[style*="mask"]').length)).toBe(0);
  expect(await page.evaluate((s) => Array.from(document.querySelectorAll(s)).every((e) => e.scrollHeight > e.clientHeight), FADE)).toBe(true);
  expect(await paintedByFade(page, pop, 6)).toBe(true); // the bottom is faded ...
  expect(await paintedByFade(page, pop, 150)).toBe(false); // ... only there
  // the height follows the scroll, the box does not move: half way it is the same, at the end there is no fade
  await pop.evaluate((el) => { el.scrollTop = 40; });
  await expect.poll(async () => (await pseudo(pop)).height).toBeGreaterThan(8);
  expect(await paintedByFade(page, pop, 6)).toBe(true);
  await pop.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(pop).not.toHaveAttribute("data-scroll-fade", "");
  await pop.evaluate((el) => { el.scrollTop = 0; });
  await expect(pop).toHaveAttribute("data-scroll-fade", "");
});

test("the overlay adds no node to a React-owned parent and is gone with the element", async ({ page }) => {
  await open(page);
  const parent = page.locator('[data-test="parent"]');
  expect(await parent.evaluate((el) => el.children.length)).toBe(1);
  // the :first-child rule (bg-accent on the ScrollArea) still hits the ScrollArea, which has exactly its own five children
  const wrap = parent.locator('[data-semi="ScrollArea"]');
  expect(await wrap.evaluate((el) => el.children.length)).toBe(5);
  expect(await wrap.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  // the popover closes: its fade goes with it, nothing is left behind and nothing throws
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  expect(await page.locator(FADE).count()).toBe(5); // the two ScrollAreas and the three demo scrollers
  // an element taken out of the page lets go of its observers: a resize and a theme change after it are harmless
  await page.evaluate(() => document.querySelector('[data-test="parent"]')!.remove());
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.evaluate(() => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; });
  await page.waitForTimeout(150);
  expect(errors).toEqual([]);
});

for (const theme of ["dark", "light"] as const) {
  test(`the fade takes the surface it sits on, ${theme} theme and after a theme change`, async ({ page }) => {
    await open(page);
    const first = theme === "dark" ? "light" : "dark";
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, first);
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    const scroller = area(page, "Danh sách");
    await expect(scroller).toHaveAttribute("data-scroll-fade", "");
    // the area sits on its wrapper's bg-panel: the fade ends in exactly that colour
    await expect
      .poll(() => scroller.evaluate((el) => el.style.getPropertyValue("--semi-fade-bg") === getComputedStyle(el.parentElement!).backgroundColor))
      .toBe(true);
  });
}

test("right to left: the fade spans the whole width; reduced motion changes nothing (it is no motion)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const rtl = area(page, "Danh sách RTL");
  await expect(rtl).toHaveAttribute("data-scroll-fade", "");
  expect(await rtl.evaluate((el) => [el.style.getPropertyValue("--semi-fade-w"), el.style.getPropertyValue("--semi-fade-x")])).toEqual(["100%", "0px"]);
  const b = (await rtl.boundingBox())!;
  for (const x of [b.x + 8, b.x + b.width - 40]) {
    const faded = await page.screenshot({ clip: { x, y: b.y + b.height - 8, width: 30, height: 2 } });
    await rtl.evaluate((el) => el.removeAttribute("data-scroll-fade"));
    const plain = await page.screenshot({ clip: { x, y: b.y + b.height - 8, width: 30, height: 2 } });
    await rtl.evaluate((el) => el.setAttribute("data-scroll-fade", ""));
    expect(faded.equals(plain), `x=${x}`).toBe(false);
  }
});

// A reader panel beside a list under a StickyContextBar sticks the moment the bar sticks and always ends at the bottom
// of the view, scrolled or not (it used to run past it, or scroll on after the bar).
test("a reader panel beside a list sticks with the bar and ends at the bottom of the view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await page.waitForFunction(() => !!document.getElementById("main")?.style.getPropertyValue("--sticky-pin"));
  const read = () =>
    page.evaluate(() => {
      const main = document.getElementById("main")!;
      const pane = document.querySelector<HTMLElement>("[data-reader-pane]")!;
      const bar = document.querySelector<HTMLElement>("[data-sticky-bar]")!;
      const m = main.getBoundingClientRect();
      const r = pane.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, view: m.top + main.clientTop + main.clientHeight, barBottom: bar.getBoundingClientRect().bottom, stuck: bar.hasAttribute("data-stuck"), scroll: main.scrollTop, pin: parseFloat(main.style.getPropertyValue("--sticky-pin")), gap: parseFloat(main.style.getPropertyValue("--sticky-gap")) || 0 };
    });
  const at = async (y: number) => {
    await page.evaluate((v) => { document.getElementById("main")!.scrollTop = v; }, y);
    await page.waitForTimeout(120);
    return read();
  };
  const start = await at(0);
  expect(start.bottom, "at the top").toBeLessThanOrEqual(start.view + 1);
  expect(start.view - start.bottom, "at the top: down to the bottom of the view").toBeLessThanOrEqual(1);
  const pin = start.pin;
  const stuck = await at(pin + 1);
  expect(stuck.stuck).toBe(true);
  const stuck2 = await at(pin + 250);
  expect(Math.abs(stuck2.top - stuck.top), "stops moving the moment the bar sticks").toBeLessThanOrEqual(1);
  expect(Math.abs(stuck2.top - stuck2.barBottom - stuck2.gap), "under the bar, at the gap the list keeps").toBeLessThanOrEqual(1);
  expect(Math.abs(stuck2.view - stuck2.bottom), "stuck: down to the bottom of the view").toBeLessThanOrEqual(1);
  const end = await at(1e6);
  expect(Math.abs(end.view - end.bottom), "at the end of the page").toBeLessThanOrEqual(1);
});

// the box has a width in every kind of scroller (an auto inline-end margin once made it 0px in flex and grid)
test("flex, grid and block scrollers all get a fade as wide as the scroller, flush with its bottom", async ({ page }) => {
  await open(page);
  for (const id of ["flex", "grid", "footer"]) {
    const el = page.locator(`[data-test="${id}"]`);
    await expect(el).toHaveAttribute("data-scroll-fade", "");
    const w = await el.evaluate((e) => ({ w: parseFloat(getComputedStyle(e, "::after").width), cw: e.clientWidth, pl: parseFloat(getComputedStyle(e).paddingLeft), pr: parseFloat(getComputedStyle(e).paddingRight) }));
    expect(w.w, id).toBeGreaterThan(w.cw - w.pl - w.pr - 1);
    if (id !== "footer") expect(await paintedByFade(page, el, 6), id).toBe(true);
    // no layout effect: the scroll height is the same with and without it
    const h = await el.evaluate((e) => e.scrollHeight);
    await el.evaluate((e) => e.removeAttribute("data-scroll-fade"));
    expect(await el.evaluate((e) => e.scrollHeight), `${id} scrollHeight`).toBe(h);
    await el.evaluate((e) => e.setAttribute("data-scroll-fade", ""));
  }
  // a pinned footer: the fade ends above it (an inset), and data-fade-inset keeps it out of the bottom padding
  const footer = page.locator('[data-test="footer"]');
  expect(await footer.evaluate((e) => parseFloat(e.style.getPropertyValue("--semi-fade-inset")))).toBeGreaterThan(30);
  // the flex scroller's row gap and bottom padding are taken into account
  const flex = page.locator('[data-test="flex"]');
  expect(await flex.evaluate((e) => [e.style.getPropertyValue("--semi-fade-gap"), e.style.getPropertyValue("--semi-fade-pad")])).toEqual(["8px", "24px"]);
});

// the document-wide resize listener and theme observer exist only while a scroller is bound
test("no resize listener or theme observer is left when the last scroller is gone", async ({ page }) => {
  // The fade's pair is told apart from every other resize listener and observer on the page: its theme observer is the
  // one that watches data-style, and its resize listener the one added just before that.
  await page.addInitScript(() => {
    const w = window as unknown as { __fade: { observers: number; resize: unknown; listening: boolean } };
    w.__fade = { observers: 0, resize: null, listening: false };
    let last: unknown = null;
    const add = window.addEventListener.bind(window) as (...x: unknown[]) => void;
    const rem = window.removeEventListener.bind(window) as (...x: unknown[]) => void;
    window.addEventListener = ((...a: unknown[]) => { if (a[0] === "resize") { last = a[1]; if (a[1] === w.__fade.resize) w.__fade.listening = true; } add(...a); }) as typeof window.addEventListener;
    window.removeEventListener = ((...a: unknown[]) => { if (a[0] === "resize" && a[1] === w.__fade.resize) w.__fade.listening = false; rem(...a); }) as typeof window.removeEventListener;
    const ours = new WeakSet<MutationObserver>();
    const { observe, disconnect } = MutationObserver.prototype;
    MutationObserver.prototype.observe = function (target, options) {
      if (options?.attributeFilter?.includes("data-style") && options.attributeFilter.includes("data-theme") && !ours.has(this)) {
        ours.add(this);
        w.__fade.observers++;
        w.__fade.resize = last;
        w.__fade.listening = true;
      }
      observe.call(this, target, options);
    };
    MutationObserver.prototype.disconnect = function () {
      if (ours.delete(this)) w.__fade.observers--;
      disconnect.call(this);
    };
  });
  await open(page);
  const fade = () => page.evaluate(() => { const { observers, listening } = (window as unknown as { __fade: { observers: number; listening: boolean } }).__fade; return { observers, listening }; });
  expect(await fade()).toEqual({ observers: 1, listening: true });
  // take every scroller out of the page (the portalled popover too): after the next resize they are all let go
  await page.evaluate(() => { document.querySelector("main")!.remove(); document.querySelectorAll("[data-scroll-fade]").forEach((e) => e.remove()); });
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(fade).toEqual({ observers: 0, listening: false });
});

test("the reader room is the same under reduced motion (the JS fallback --sticky-room for browsers without scroll-driven animations is not covered here)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await page.waitForFunction(() => !!document.getElementById("main")?.style.getPropertyValue("--sticky-pin"));
  await page.evaluate(() => { document.getElementById("main")!.scrollTop = 60; });
  await page.waitForTimeout(150);
  const gap = await page.evaluate(() => {
    const main = document.getElementById("main")!;
    const r = document.querySelector("[data-reader-pane]")!.getBoundingClientRect();
    return main.getBoundingClientRect().top + main.clientTop + main.clientHeight - r.bottom;
  });
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);
});

test("an opaque black surface is a surface; a scroller taken out and put back keeps its fade", async ({ page }) => {
  await open(page);
  const flex = page.locator('[data-test="flex"]');
  await flex.evaluate((e) => { e.parentElement!.style.backgroundColor = "rgb(0, 0, 0)"; e.className = e.className.replace("bg-panel", ""); });
  await page.setViewportSize({ width: 1200, height: 800 }); // a resize measures again
  await expect.poll(() => flex.evaluate((e) => e.style.getPropertyValue("--semi-fade-bg"))).toBe("rgb(0, 0, 0)");
  // detached and put back at once, then a sweep: the fade stays
  await flex.evaluate((e) => { const p = e.parentElement!; e.remove(); p.prepend(e); });
  await page.setViewportSize({ width: 1180, height: 800 });
  await expect(flex).toHaveAttribute("data-scroll-fade", "");
  // detached across a sweep, put back: ScrollArea's effect calls scrollFade(el) again on its next render, and it binds again
  const sa = area(page, "Danh sách");
  await sa.evaluate((e) => { const w = window as unknown as { __p: HTMLElement; __e: HTMLElement }; w.__p = e.parentElement!; w.__e = e; e.remove(); });
  await page.setViewportSize({ width: 1160, height: 800 });
  await page.waitForTimeout(100);
  await page.evaluate(() => { const w = window as unknown as { __p: HTMLElement; __e: HTMLElement }; w.__p.prepend(w.__e); });
  await sa.evaluate((e) => { e.scrollTop = 5; }); // the edge state changes, the component renders again
  await expect(sa).toHaveAttribute("data-scroll-fade", "");
});

// beside a sticky reader pane the list fades over its own column only, mirrored in right-to-left
for (const dir of ["ltr", "rtl"] as const) {
  test(`a fade beside the reader pane covers the list column only (${dir})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await page.goto("/demo/sticky-reader/?open=m-1");
    await page.waitForFunction(() => !!document.getElementById("main")?.style.getPropertyValue("--sticky-pin"));
    await page.evaluate((d) => { document.documentElement.dir = d; document.getElementById("main")!.scrollTop = 5; }, dir);
    await page.setViewportSize({ width: 1430, height: 700 });
    await page.waitForFunction(() => document.getElementById("main")!.hasAttribute("data-scroll-fade"), null, { timeout: 5000 });
    const r = await page.evaluate(() => {
      const main = document.getElementById("main")!;
      const pane = document.querySelector("[data-reader-pane]")!.getBoundingClientRect();
      const list = document.querySelector("[data-reader-list]")!.getBoundingClientRect();
      const m = main.getBoundingClientRect();
      const w = parseFloat(main.style.getPropertyValue("--semi-fade-w"));
      const x = parseFloat(main.style.getPropertyValue("--semi-fade-x"));
      return { on: main.hasAttribute("data-scroll-fade"), w, x, left: m.left + main.clientLeft, right: m.left + main.clientLeft + main.clientWidth, pane: [pane.left, pane.right], list: [list.left, list.right] };
    });
    expect(r.on, "the page scroller fades beside the reader pane").toBe(true);
    // the box starts at the inline start and ends where the pane starts
    const start = dir === "ltr" ? r.left + r.x : r.right - r.x - r.w;
    const end = start + r.w;
    expect(r.w).toBeGreaterThan(100);
    if (dir === "ltr") expect(Math.abs(end - r.pane[0])).toBeLessThanOrEqual(2);
    else expect(Math.abs(start - r.pane[1])).toBeLessThanOrEqual(2);
    expect(start).toBeGreaterThanOrEqual(Math.min(r.list[0], r.left) - 1);
    expect(end).toBeLessThanOrEqual(Math.max(r.list[1], r.right) + 1);
  });
}

// ─── #400: the cases the overlay's own tests left out ────────────────────────────────────────────────────────────

// The fade takes the scroller's ::after while there is more below: an app's utility-layer ::after on the same element
// gives way and comes back at the end. A scroller that needs both puts its own on a wrapper or a child.
// The shell container under a scrolling Page once kept the card's height (flex 1 1 0, min-height 0) while the page ran
// past it: the fade, which follows that box in the card, sat at the card's height and scrolled up into the middle.
for (const [width, height] of [[1280, 720], [390, 844]]) {
  test(`AppShell with a long Page: mid-scroll the fade is at the bottom of the card, not in the page (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/demo/showcase/");
    const main = page.locator("main#main");
    await expect(main).toHaveAttribute("data-scroll-fade", "");
    const box = await main.evaluate((el) => {
      const c = el.querySelector<HTMLElement>("[data-shell-container]")!;
      const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
      const top = el.getBoundingClientRect().top + el.clientTop - el.scrollTop;
      return { scroll: el.scrollHeight, view: el.clientHeight, end: c.getBoundingClientRect().bottom - top + pad };
    });
    expect(box.scroll - box.view, "the page is longer than the card").toBeGreaterThan(200);
    await main.evaluate((el) => { el.scrollTop = Math.round((el.scrollHeight - el.clientHeight) / 2); });
    await expect.poll(async () => (await pseudo(main)).height).toBeGreaterThan(8);
    const inset = await main.evaluate((el) => parseFloat(el.style.getPropertyValue("--semi-fade-inset")) || 0);
    expect(await paintedByFade(page, main, inset + 4), "painted at the bottom edge").toBe(true);
    const view = await main.evaluate((el) => el.clientHeight);
    expect(await paintedByFade(page, main, Math.round(view / 2)), "nothing painted in the middle").toBe(false);
    expect(Math.abs(box.scroll - box.end), "the container holds the whole page").toBeLessThanOrEqual(1);
  });
}

test("a scroller's own ::after gives way to the fade and comes back at the end of the scroll", async ({ page }) => {
  await open(page);
  await page.addStyleTag({ content: '@layer utilities { [data-test="flex"]::after { content: "own"; } }' });
  const flex = page.locator('[data-test="flex"]');
  expect((await pseudo(flex)).content).toBe('""');
  await flex.evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await expect(flex).not.toHaveAttribute("data-scroll-fade", "");
  expect((await pseudo(flex)).content).toBe('"own"');
});

/** The library's own popups and lists bind the fade: made short enough to scroll, they show it. */
async function fadesWhenShort(scroller: Locator) {
  await expect(scroller).toBeVisible();
  await expect(scroller).not.toHaveAttribute("data-scroll-fade", "");
  await scroller.evaluate((el) => { el.style.maxHeight = "56px"; });
  await expect(scroller).toHaveAttribute("data-scroll-fade", "");
  expect((await pseudo(scroller)).bg).toContain("linear-gradient");
  await scroller.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(scroller).not.toHaveAttribute("data-scroll-fade", "");
}
const doc = async (page: Page, id: string) => {
  await page.goto(`/components/${id}/`);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  // a full-screen example's lazy frame takes focus when it loads, which closes a popup
  await page.locator("iframe").evaluateAll((frames) => frames.forEach((f) => f.remove()));
};

test("CustomSelect's listbox takes the fade", async ({ page }) => {
  await doc(page, "select");
  const trigger = page.locator('[data-example="select/field"] button[aria-haspopup="listbox"]');
  // any scroll closes the list: bring the button to the middle and let that scroll be over before opening
  await trigger.evaluate(async (el) => {
    el.scrollIntoView({ block: "center" });
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  });
  await trigger.click();
  await fadesWhenShort(page.getByRole("listbox"));
});

test("Command's list takes the fade", async ({ page }) => {
  await doc(page, "command");
  await fadesWhenShort(page.locator('[data-example="command/inline"]').getByRole("listbox"));
});

test("a Menu's panel takes the fade", async ({ page }) => {
  await doc(page, "menu");
  await page.locator('[data-example="menu/row-actions"] button[aria-haspopup="menu"]').click();
  await fadesWhenShort(page.getByRole("menu"));
});

// Without scroll-driven animations the reader panel's height is the --sticky-room that src/stickyBar.ts writes per
// scroll. This browser has them, so the animation is switched off: the panel is then as tall as CSS makes the variable.
test("without scroll-driven animations --sticky-room follows the scroll: the room from the panel to the bottom of the view", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS) as (...a: string[]) => boolean;
    CSS.supports = ((...a: string[]) => !a[0].startsWith("animation-timeline") && supports(...a)) as typeof CSS.supports;
  });
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await page.waitForFunction(() => !!document.getElementById("main")?.style.getPropertyValue("--sticky-room"));
  await page.addStyleTag({ content: "[data-reader-pane] { animation: none !important; }" });
  const pin = await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-pin")));
  const off = () =>
    page.evaluate(() => {
      const main = document.getElementById("main")!;
      const pane = document.querySelector("[data-reader-pane]")!.getBoundingClientRect();
      const view = main.getBoundingClientRect().top + main.clientTop + main.clientHeight;
      // the number is the room, and the panel takes it: it ends at the bottom of the view
      return Math.max(Math.abs(view - pane.top - parseFloat(main.style.getPropertyValue("--sticky-room"))), Math.abs(view - pane.bottom));
    });
  const rooms: number[] = [];
  for (const y of [0, Math.round(pin / 2), pin + 1, pin + 250]) {
    await page.evaluate((v) => { document.getElementById("main")!.scrollTop = v; }, y);
    await expect.poll(off, { message: `scrollTop ${y}` }).toBeLessThanOrEqual(1.5);
    rooms.push(await page.evaluate(() => parseFloat(document.getElementById("main")!.style.getPropertyValue("--sticky-room"))));
  }
  expect(rooms[2], "more room once the bar sticks").toBeGreaterThan(rooms[0]);
});

// Print: no print rule of its own. The fade is a background, which paper leaves out unless the reader asks for
// backgrounds, so it must not be forced on; it takes no room and hides nothing else.
test("in print the fade stays a plain background: not forced onto paper, no layout effect", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  const flex = page.locator('[data-test="flex"]');
  await expect(flex).toHaveAttribute("data-scroll-fade", "");
  expect(await flex.evaluate((e) => getComputedStyle(e, "::after").getPropertyValue("print-color-adjust"))).toBe("economy");
  const h = await flex.evaluate((e) => e.scrollHeight);
  await flex.evaluate((e) => e.removeAttribute("data-scroll-fade"));
  expect(await flex.evaluate((e) => e.scrollHeight)).toBe(h);
});

// Forced colours: the gradient is kept by the browser, so it must end in the forced surface, not the theme's colour.
test("forced colours: the fade ends in the system colour of the surface under it", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page);
  for (const el of [popover(page), page.locator('[data-test="flex"]')]) {
    const c = await el.evaluate((e) => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "Canvas";
      document.body.append(probe);
      const canvas = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { canvas, surface: getComputedStyle(e).backgroundColor, fade: (e as HTMLElement).style.getPropertyValue("--semi-fade-bg") };
    });
    expect(c.surface).toBe(c.canvas);
    expect(c.fade).toBe(c.surface);
  }
});

// #113u: on a phone the fade covers the side padding; wider it stays in the content box. Nothing widens the scroller.
for (const [width, full] of [[320, true], [375, true], [1280, false]] as const) {
  test(`at ${width}px the fade is as wide as the ${full ? "scroller" : "content box"}`, async ({ page }) => {
    await open(page, width, 800);
    const flex = page.locator('[data-test="flex"]');
    await expect(flex).toHaveAttribute("data-scroll-fade", "");
    const r = await flex.evaluate((e) => {
      const s = getComputedStyle(e);
      const a = getComputedStyle(e, "::after");
      return { w: parseFloat(a.width), ml: parseFloat(a.marginLeft), cw: e.clientWidth, pl: parseFloat(s.paddingLeft), pr: parseFloat(s.paddingRight), sw: e.scrollWidth };
    });
    expect(Math.abs(r.w - (full ? r.cw : r.cw - r.pl - r.pr))).toBeLessThanOrEqual(1);
    expect(r.ml).toBe(full ? -r.pl : 0);
    expect(r.sw).toBeLessThanOrEqual(r.cw);
  });
}

// #113u (the order form's fade came and went): where it ends is measured on every scroll, not once per change of content
test("a change made near the end, and a footer lifted by its style, leave the fade right above the footer", async ({ page }) => {
  await open(page);
  const footer = page.locator('[data-test="footer"]');
  const inset = () => footer.evaluate((e) => parseFloat(e.style.getPropertyValue("--semi-fade-inset")));
  const above = () =>
    footer.evaluate((e) => {
      const bar = e.lastElementChild!.getBoundingClientRect();
      return Math.round(e.getBoundingClientRect().top + e.clientTop + e.clientHeight - bar.top);
    });
  await footer.evaluate((e) => { e.scrollTop = 100; });
  await expect.poll(async () => Math.abs((await inset()) - (await above()))).toBeLessThanOrEqual(1);
  const stuck = await inset();
  await footer.evaluate((e) => { e.scrollTop = e.scrollHeight - e.clientHeight - 4; e.lastElementChild!.before(document.createElement("i")); });
  await footer.evaluate((e) => { e.scrollTop = 100; });
  await expect.poll(inset).toBe(stuck);
  await footer.evaluate((e) => { (e.lastElementChild as HTMLElement).style.bottom = "60px"; }); // as over a keyboard
  await expect.poll(inset).toBeGreaterThan(stuck + 40);
  await expect.poll(async () => Math.abs((await inset()) - (await above()))).toBeLessThanOrEqual(1);
});
