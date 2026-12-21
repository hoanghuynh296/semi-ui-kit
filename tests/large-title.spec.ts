// #246: a large page title that collapses into the top bar on touch, in the server-rendered app
// (tests/prerender-app/app/large-title): shell and document scroller, every state, route change, back, and nothing without it.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/large-title`;
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, wide: { width: 1180, height: 820 } };
// the large title is below 640px (1.12.0)
const LARGE = { narrow: { width: 360, height: 740 }, phone: SIZES.phone, edge: { width: 639, height: 900 } };
const isLarge = (v: { width: number }) => v.width < 640;
// E9: from md up, a page with a parent under AppShell: the large title is in the content, the header holds the parents and the copy
// (a product's own `header.left` has no holder for the title: nothing of it there)
const isWide = (v: { width: number }) => v.width >= 768;
const hasParent = (mode: string) => mode.startsWith("shell") && !mode.includes("nocrumb") && !mode.includes("left");
test.use({ viewport: SIZES.phone, hasTouch: true, isMobile: true });
const fine = { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false };

const header = (p: Page) => p.locator("[data-semi=RouteHeader]:visible");
const copy = (p: Page) => p.locator("[data-bar-title]:visible");
const h1 = (p: Page) => p.locator("h1:visible").first();
const settled = (p: Page) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));
async function ready(p: Page) {
  await p.waitForFunction(() => { const el = document.querySelector("main"); return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$")); });
  await expect(p.locator("html")).toHaveClass(/light|dark/);
  await expect(p.locator("[data-route-slot] .shimmer:visible")).toHaveCount(0); // a slot that still streams in
  await p.evaluate(() => document.fonts.ready);
  await settled(p);
}
async function go(p: Page, path: string, { size, theme }: { size?: string | null; theme?: string } = {}) {
  await p.addInitScript(() => {
    const w = window as unknown as { shift: number; shifts: { at: number; value: number; from: string[] }[]; skeletons: { from: number; to: number }[] };
    w.shift = 0;
    w.shifts = [];
    // when the right slot's skeleton was on screen: up to the second frame after it left, the frame that shows the swap
    w.skeletons = [];
    let shown: { from: number; to: number } | null = null;
    new MutationObserver(() => {
      const there = !!document.querySelector("[data-route-slot=right] .shimmer");
      if (there && !shown) w.skeletons.push((shown = { from: performance.now(), to: Infinity }));
      if (!there && shown) {
        const gone = shown;
        shown = null;
        requestAnimationFrame(() => requestAnimationFrame(() => (gone.to = performance.now())));
      }
    }).observe(document, { childList: true, subtree: true, attributes: true });
    type Shift = PerformanceEntry & { value: number; sources: { node: Node | null }[] };
    new PerformanceObserver((l) => (l.getEntries() as Shift[]).forEach((e) => {
      w.shift += e.value;
      const from = e.sources.map(({ node }) => (node instanceof Element ? `${node.tagName} ${node.getAttribute("data-route-slot") ?? node.getAttribute("data-do") ?? ""}`.trim() : String(node?.nodeName)));
      w.shifts.push({ at: e.startTime, value: e.value, from });
    })).observe({ type: "layout-shift", buffered: true });
  });
  await p.goto(`${URL}/${path}`);
  await ready(p);
  if (size) await p.evaluate((s) => void (document.documentElement.dataset.textSize = s), size);
  if (theme) await p.evaluate((t) => { document.documentElement.classList.remove("light", "dark"); document.documentElement.classList.add(t); document.documentElement.dataset.theme = t; }, theme);
  await settled(p);
}
/** The scroller of the page: the app's own, the shell's card, else the document. */
const scrollTo = (p: Page, y: number) =>
  p.evaluate(async (top) => {
    (document.querySelector("[data-inner]") ?? document.querySelector("main[data-shell-card]") ?? document.scrollingElement!).scrollTop = top;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); // the observer has answered
  }, y);
async function state(p: Page, want: "rest" | "bar" | null) {
  if (want === null) {
    await expect(header(p)).not.toHaveAttribute("data-large-title");
    return void (await settled(p)); // the crumb may still be fading
  }
  await expect(header(p)).toHaveAttribute("data-large-title", want);
  await expect(copy(p)).toHaveCSS("opacity", want === "bar" ? "1" : "0");
  await settled(p);
}
/** Boxes of the bar and everything in it but the copy's own text. */
const boxes = (p: Page) =>
  p.evaluate(() => [...document.querySelectorAll("[data-semi=RouteHeader], [data-semi=RouteHeader] *")].map((e) => { const r = e.getBoundingClientRect(); return [e.tagName, r.x, r.y, r.width, r.height].join(" "); }));
const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const tree = async (p: Page) => {
  const c = await p.context().newCDPSession(p);
  const { nodes } = (await c.send("Accessibility.getFullAXTree")) as { nodes: { ignored: boolean; role?: { value: string }; name?: { value: string }; properties?: { name: string; value: { value: unknown } }[] }[] };
  await c.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === "heading" && n.properties?.some((x) => x.name === "level" && x.value.value === 1)).map((n) => n.name?.value);
};

test("measuring a cut title leaves no style attribute on its row", async ({ page: p }) => {
  await go(p, "doc-off-huge"); // a large title is never cut (C-182): the plain one is
  await expect(p.locator("[data-work-title] [data-title-toggle]")).toBeVisible(); // it was measured, and is cut
  expect(await p.locator("[data-work-title]").evaluate((el) => el.hasAttribute("style"))).toBe(false);
});

for (const [name, viewport] of Object.entries(LARGE))
  for (const frame of ["shell", "doc"])
    // null: nothing set (dense since #287); "legacy": the opt-out, as v1.4.0
    for (const size of [null, "legacy", "dense", "standard"])
      test(`${name}, ${frame}, ${size ?? "no text size"}: rest, half, bar, back`, async ({ page: p }) => {
        test.setTimeout(120_000);
        await p.setViewportSize(viewport);
        for (const mode of ["short", "long", "node", "record-banner", "left-long", "actions-long"]) {
          await go(p, `${frame}-${mode}`, { size, theme: mode === "long" ? "dark" : "light" });
          await state(p, "rest");
          const rest = await boxes(p);
          const [name1] = await tree(p);
          const box = (await h1(p).boundingBox())!;
          const top = (await header(p).boundingBox())!.height;
          expect(await overflow(p)).toBe(0);
          await p.evaluate(() => void ((window as unknown as { shift: number }).shift = 0));
          for (const [y, want] of [[box.y - top + box.height / 2, "rest"], [box.y - top + box.height + 4, "bar"], [0, "rest"]] as const) {
            await scrollTo(p, y);
            await state(p, want);
            expect(await boxes(p), `${mode} ${want}`).toEqual(rest);
            expect(await tree(p)).toEqual([name1]);
            expect(await overflow(p)).toBe(0);
            if (want !== "bar") continue;
            // the same words, one line, inside its slot, under nothing else
            const bar = await copy(p).evaluate((el) => {
              const s = getComputedStyle(el);
              const r = el.firstElementChild!.getBoundingClientRect();
              const slot = el.closest("[data-route-slot]")!.getBoundingClientRect();
              return { text: el.textContent, hidden: el.getAttribute("aria-hidden"), size: s.fontSize, weight: s.fontWeight, duration: s.transitionDuration, inside: r.left >= slot.left - 0.5 && r.right <= slot.right + 0.5, one: r.height < 30, room: slot.right - r.left, whole: getComputedStyle(el.closest("[data-route-slot]")!).overflowY === "visible" || r.height <= slot.height, off: Math.abs((r.top + r.bottom) / 2 - (slot.top + slot.bottom) / 2) };
            });
            // the copy's box in the middle of the slot: over the last crumb, beside the app's own left slot (#295)
            expect(bar.off, `${mode} centred`).toBeLessThan(0.1);
            expect(bar).toMatchObject({ hidden: "true", weight: "600", size: size !== "legacy" ? "17px" : "15px", duration: "0.15s", inside: true, one: true, whole: true });
            expect(bar.room).toBeGreaterThan(viewport.width < 390 ? 50 : 70); // at 360 the actions leave little
            expect(bar.text!.replace(/\s+/g, " ").trim()).toBe(await h1(p).evaluate((e) => e.textContent!.replace(/\s+/g, " ").trim()));
          }
          expect(await p.evaluate(() => (window as unknown as { shift: number }).shift)).toBe(0);
          const fs = await h1(p).evaluate((e) => getComputedStyle(e).fontSize);
          expect(fs).toBe(size !== "legacy" ? "34px" : "32px");
          // soft: the rest of the matrix still runs while the weight is off (docs §4: text-hero / 400)
          expect.soft(await h1(p).evaluate((e) => getComputedStyle(e).fontWeight)).toBe("400");
        }
      });

// a route header of your own (no AppShell): from 640px the title is the work title and the bar has no copy of it
for (const [name, viewport] of [["tablet", SIZES.tablet], ["wide", SIZES.wide]] as const)
  for (const frame of ["doc"])
    test(`${name}, ${frame}, touch from 640px: the work title, no copy in the bar, nothing moves`, async ({ page: p }) => {
      await p.setViewportSize(viewport);
      for (const mode of ["short", "long", "record-banner", "left-long", "actions-long"]) {
        await go(p, `${frame}-${mode}`);
        await state(p, null);
        await expect(h1(p)).toHaveCSS("font-size", "22px");
        await expect(h1(p)).toHaveCSS("font-weight", "500");
        const rest = await boxes(p);
        const [name1] = await tree(p);
        await p.evaluate(() => void ((window as unknown as { shift: number }).shift = 0));
        for (const y of [600, 0]) {
          await scrollTo(p, y);
          await state(p, null);
          // no copy shows: none at all beside the app's own left slot, else an invisible one in the crumb's place
          expect(await p.locator("[data-bar-title]").evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== "0").length)).toBe(0);
          expect(await boxes(p), mode).toEqual(rest);
          expect(await tree(p)).toEqual([name1]);
          expect(await overflow(p)).toBe(0);
        }
        expect(await p.evaluate(() => (window as unknown as { shift: number }).shift)).toBe(0);
      }
    });

// under AppShell, on a tablet, a page with a parent keeps its large title in the content (E9); the bar takes a copy once it has scrolled away
for (const [name, viewport] of [["tablet", SIZES.tablet], ["wide", SIZES.wide]] as const)
  test(`${name}, shell: the page with a parent has the large title in the content and the parents in the bar; nothing moves`, async ({ page: p }) => {
    await p.setViewportSize(viewport);
    // not shell-left-long: a product's own left slot has no title holder (the header keeps the app's content)
    for (const mode of ["shell-short", "shell-long", "shell-record-banner", "shell-actions-long"]) {
      await go(p, mode);
      await state(p, "rest");
      expect(await tree(p), mode).toHaveLength(1);
      expect(parseFloat(await h1(p).evaluate((e) => getComputedStyle(e).fontSize)), mode).toBeGreaterThanOrEqual(30);
      await p.evaluate(() => void ((window as unknown as { shift: number }).shift = 0));
      for (const y of [600, 0]) {
        await scrollTo(p, y);
        await state(p, y ? "bar" : "rest");
        expect(await tree(p), mode).toHaveLength(1);
        expect(await overflow(p)).toBe(0);
      }
      expect(await p.evaluate(() => (window as unknown as { shift: number }).shift), mode).toBe(0);
    }
  });

test("desktop with a mouse: nothing of the prop, the header and the title are those without it", async ({ browser }) => {
  for (const frame of ["shell", "doc"])
    for (const [on, off] of [["short", "off"], ["long", "off-long"], ["left", "off-left"], ["record", "off-record"]]) {
      const out: string[][] = [];
      for (const mode of [on, off]) {
        const p = await (await browser.newContext(fine)).newPage();
        await go(p, `${frame}-${mode}`);
        await scrollTo(p, 600);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        // with or without the prop: a page with a parent has its title's copy in the header once it has scrolled away (E9), any other none
        const parented = hasParent(`${frame}-${on}`);
        await state(p, parented ? "bar" : null);
        expect(await p.locator("[data-bar-title]").evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== "0").length)).toBe(parented ? 1 : 0);
        const plain = (l: ReturnType<typeof h1>) => l.evaluate((e) => e.outerHTML.replace(/<!--.*?-->/g, "").replace(/_r_\w+_|_R_\w+_/g, "").replace(/ semi-large[:-][^\s"]+/g, "").replace(/--w: ?(\d+);?/g, "--w:$1")); // a server's style and a client's read differently
        out.push([await plain(header(p)), await plain(h1(p)), await h1(p).evaluate((e) => [getComputedStyle(e).font, getComputedStyle(e).webkitLineClamp, getComputedStyle(e).padding, getComputedStyle(e).margin, ...Object.values(e.getBoundingClientRect().toJSON())].join(" "))]);
        await p.context().close();
      }
      expect(out[0]).toEqual(out[1]);
    }
});

// The sizes these tests read are v1.4.0's: they run under the opt-out (#287); the main loop above covers nothing set.
test("off: a touch screen draws the page as without the prop", async ({ page: p }) => {
  for (const mode of ["shell-off-long", "doc-off-long"]) {
    await go(p, mode, { size: "legacy" });
    await scrollTo(p, 900);
    await state(p, null);
    await expect(h1(p)).toHaveCSS("font-size", "22px");
    await expect(copy(p)).toHaveCSS("opacity", "0");
  }
});

test("a window that crosses 640 with a mouse takes it and gives it back", async ({ browser }) => {
  const p = await (await browser.newContext(fine)).newPage();
  await go(p, "doc-short"); // no parent: a page with one keeps the large title from md (E9)
  await state(p, null);
  await p.setViewportSize({ width: 600, height: 800 });
  await state(p, "rest");
  await scrollTo(p, 400);
  await state(p, "bar");
  await p.setViewportSize({ width: 1280, height: 800 });
  await state(p, null);
  await p.setViewportSize({ width: 600, height: 800 });
  await state(p, "bar");
  await scrollTo(p, 0);
  await state(p, "rest");
  await p.context().close();
});

test("a coarse pointer alone does not take it, the width does", async ({ browser }) => {
  const p = await (await browser.newContext(fine)).newPage();
  await go(p, "doc-short"); // no parent: a page with one keeps the large title from md (E9)
  await state(p, null);
  const c = await p.context().newCDPSession(p);
  await c.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }] });
  if (!(await p.evaluate(() => matchMedia("(pointer: coarse)").matches))) await c.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  expect(await p.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  await state(p, null);
  await p.setViewportSize({ width: 639, height: 800 });
  await state(p, "rest");
  await p.context().close();
});

test("reduced motion: no transition", async ({ browser }) => {
  const p = await (await browser.newContext({ viewport: SIZES.phone, hasTouch: true, isMobile: true, reducedMotion: "reduce" })).newPage();
  await go(p, "shell-short");
  await scrollTo(p, 400);
  await state(p, "bar");
  await expect(copy(p)).toHaveCSS("transition-duration", "0s");
  await p.context().close();
});

test("the current crumb is not repeated while the title is on screen; a bar text of its own", async ({ page: p }) => {
  const crumb = p.locator("[data-semi=RouteHeader] nav [aria-current=page]");
  await go(p, "shell-long");
  await state(p, "rest");
  await expect(crumb).toHaveCSS("opacity", "0");
  expect(await tree(p)).toHaveLength(1);
  await expect(p.getByRole("navigation", { name: /Đường dẫn|Breadcrumb/i })).toContainText("Đơn hàng của khách sỉ");
  // also a crumb that says something else than the heading (a record, a node title)
  for (const mode of ["shell-record-long", "shell-node", "shell-node-bar"]) {
    await go(p, mode);
    await state(p, "rest");
    await expect(crumb).toHaveCSS("opacity", "0");
  }
  await go(p, "shell-record-long");
  await scrollTo(p, 600);
  await state(p, "bar");
  await expect(crumb).toHaveCSS("opacity", "0"); // the copy has its place
  // barTitle: the copy says it
  await go(p, "shell-bar");
  await state(p, "rest");
  await expect(crumb).toHaveCSS("opacity", "0");
  await scrollTo(p, 400);
  await state(p, "bar");
  await expect(copy(p)).toHaveText("Đơn gọn");
  await expect(h1(p)).toHaveText("Đơn hàng");
  await go(p, "doc-node");
  await scrollTo(p, 400);
  await expect(copy(p)).toHaveText("Đơn hàng 12 chờ duyệt");
});

for (const mode of ["shell-record-long", "shell-record-banner"])
  test(`${mode}: on a tablet the parents are the bar's overline, the title is in the content and the bar takes it once it has left; below 640px only the copy`, async ({ page: p }) => {
    await p.setViewportSize(SIZES.tablet);
    await go(p, mode);
    if (mode.endsWith("banner")) await expect(p.locator("[data-route-slot=center] > *")).toBeVisible();
    const parents = p.locator("[data-semi=RouteHeader] [data-route-parent] li");
    await state(p, "rest");
    await expect(parents).toHaveCount(2);
    await expect(parents.first().getByRole("link")).toHaveAccessibleName("Bán hàng");
    await expect(parents.last().getByRole("link")).toHaveAccessibleName("Đơn hàng khách sỉ");
    await scrollTo(p, 600);
    await state(p, "bar");
    await expect(parents.first()).toBeVisible();
    await expect(copy(p)).toHaveText((await h1(p).textContent())!.replace(/\s+/g, " ").trim());
    // below 640px the trail is the current page only, so the copy has the whole slot
    await p.setViewportSize(SIZES.phone);
    await scrollTo(p, 600);
    await state(p, "bar");
    await expect(p.locator("[data-semi=RouteHeader] nav li").first()).toBeHidden();
    expect((await copy(p).boundingBox())!.width).toBeGreaterThan(180);
  });

for (const mode of ["doc-record-long"])
  test(`${mode}: from 640px the parents stay and the current crumb comes back once the title has left; below, only the copy`, async ({ page: p }) => {
    await p.setViewportSize(SIZES.tablet);
    await go(p, mode);
    if (mode.endsWith("banner")) await expect(p.locator("[data-route-slot=center] > *")).toBeVisible();
    const trail = p.locator("[data-semi=RouteHeader] nav");
    const parent = trail.locator("li").first();
    const current = trail.locator("[aria-current=page]");
    await state(p, null);
    await expect(current).toHaveCSS("opacity", "0");
    const before = await boxes(p);
    await scrollTo(p, 600);
    await expect(current).toHaveCSS("opacity", "1");
    await expect(parent).toHaveCSS("opacity", "1");
    await expect(parent.getByRole("link")).toHaveAccessibleName("Bán hàng");
    await expect(copy(p)).toHaveCSS("opacity", "0");
    await settled(p);
    expect(await boxes(p)).toEqual(before);
    // below 640px the trail is the current page only, so the copy has the whole slot
    await p.setViewportSize(SIZES.phone);
    await scrollTo(p, 600);
    await state(p, "bar");
    await expect(parent).toBeHidden();
    await expect(current).toHaveCSS("opacity", "0");
    expect((await copy(p).boundingBox())!.width).toBeGreaterThan(180);
  });

test("slots: the app's own left, the banner and the actions keep their boxes", async ({ page: p }) => {
  for (const viewport of Object.values(SIZES)) {
    await p.setViewportSize(viewport);
    for (const frame of ["shell", "doc"]) {
      const at = async (mode: string) => {
        await go(p, mode);
        if (mode.endsWith("banner") && viewport.width >= 768) await expect(p.locator("[data-route-slot=center] > *")).toBeVisible();
        await scrollTo(p, 900);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        return p.evaluate(() => [...document.querySelectorAll("[data-semi=RouteHeader], [data-route-slot], [data-left], [data-route-slot=right] *, [data-route-slot=center] *")].map((e) => { const r = e.getBoundingClientRect(); return [e.tagName, r.x, r.y, r.width, r.height].join(" "); }));
      };
      for (const mode of ["left", "fill"]) expect(await at(`${frame}-${mode}`)).toEqual(await at(`${frame}-off-${mode}`));
      await state(p, null);
    }
  }
});

test("a crowded trail keeps its boxes, an own left is not a container", async ({ page: p }) => {
  // not from md: a page with a parent has its own header there (E9, shell-header.spec.ts)
  for (const viewport of Object.values(SIZES).filter((v) => !isWide(v))) {
    await p.setViewportSize(viewport);
    const at = async (mode: string) => {
      await go(p, mode);
      await state(p, mode.includes("off") || !isLarge(viewport) ? null : "rest");
      return p.locator("[data-semi=RouteHeader] nav li .truncate:not([data-bar-title] *)").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(" "); }));
    };
    expect(await at("shell-crowd")).toEqual(await at("shell-off-crowd"));
  }
  await p.setViewportSize(SIZES.phone);
  await go(p, "shell-left");
  await state(p, "rest");
  await expect(p.locator("[data-route-slot=left]")).toHaveCSS("container-type", "normal");
  await expect(copy(p).locator("span")).toHaveCSS("padding-left", "8px"); // the gap to it, inside the copy
});

test("a long large title is whole: no clamp, no toggle, and it collapses as any other", async ({ page: p }) => {
  for (const size of [null, "legacy"]) {
    await go(p, "shell-huge", { size });
    await state(p, "rest");
    await expect(h1(p)).toHaveCSS("-webkit-line-clamp", "none");
    // room for the marks of a stacked capital on the first line (Ẫ, Ổ), taken back by the margin
    expect(await h1(p).evaluate((e) => { const s = getComputedStyle(e); return [s.paddingTop, s.marginTop, s.paddingBottom, s.marginBottom].map((v) => parseFloat(v) / parseFloat(s.fontSize)).map((n) => n.toFixed(2)); })).toEqual(["0.20", "-0.20", "0.10", "-0.10"]);
    expect(await h1(p).evaluate((e) => { const s = getComputedStyle(e); return Math.round((e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight)); })).toBeGreaterThan(3);
    await expect(h1(p)).toHaveCSS("overflow", "visible"); // no box hides a line
    expect(await h1(p).evaluate((e) => (parseFloat(getComputedStyle(e).lineHeight) / parseFloat(getComputedStyle(e).fontSize)).toFixed(3))).toBe("1.206");
    await expect(p.locator("[data-title-toggle]")).toHaveCount(0);
    const b = (await h1(p).boundingBox())!;
    await scrollTo(p, b.y + b.height);
    await state(p, "bar");
    await scrollTo(p, 0);
    await state(p, "rest");
  }
});

test("page actions: beside a short title, under one that does not fit", async ({ page: p }) => {
  for (const [mode, beside] of [["shell-actions", true], ["shell-actions-long", false]] as const) {
    await go(p, mode);
    const t = (await h1(p).boundingBox())!;
    const a = (await p.getByRole("button", { name: "Tạo đơn" }).boundingBox())!;
    expect(a.y < t.y + t.height - 2).toBe(beside);
    if (!beside) expect(t.width).toBeGreaterThan(300);
    expect(a.x + a.width).toBeLessThanOrEqual(390);
  }
});

test("reading: its own size, and it collapses", async ({ page: p }) => {
  await go(p, "shell-reading", { size: "legacy" });
  await expect(h1(p)).toHaveCSS("font-weight", "500");
  await expect(h1(p)).toHaveCSS("font-size", "44px");
  await scrollTo(p, 500);
  await state(p, "bar");
  await scrollTo(p, 0);
  await state(p, "rest");
});

test("a Page fixed ignores it", async ({ page: p }) => {
  await go(p, "shell-fixed", { size: "legacy" });
  await state(p, null);
  await expect(h1(p)).toHaveCSS("font-size", "22px");
});

for (const mode of ["shell-inner", "shell-wrapper", "doc-wrapx", "doc-notice", "shell-strict", "doc-strict", "shell-two", "doc-two"])
  test(`${mode}: an app's own structure`, async ({ page: p }) => {
    await go(p, mode);
    await state(p, "rest");
    const b = (await h1(p).boundingBox())!;
    const bar = (await header(p).boundingBox())!;
    const end = b.y + b.height - (mode === "doc-notice" ? 56 : bar.y + bar.height);
    await scrollTo(p, end - 14); // still rest with 14px left under the bar (the notice scrolls away first)
    await state(p, "rest");
    await scrollTo(p, end - 4);
    await state(p, "bar");
    await scrollTo(p, 0);
    await state(p, "rest");
  });

/** Every state the bar takes from now on. */
const record = (p: Page) =>
  p.evaluate(() => {
    const el = document.querySelector("[data-semi=RouteHeader]")!;
    const w = window as unknown as { states: (string | null)[] };
    w.states = [];
    new MutationObserver(() => w.states.push(el.getAttribute("data-large-title"))).observe(el, { attributes: true, attributeFilter: ["data-large-title"] });
  });
const states = (p: Page) => p.evaluate(() => (window as unknown as { states: (string | null)[] }).states);

test("a list that a reader replaces in the shell gives the bar back, from collapsed and from rest", async ({ page: p }) => {
  const list = p.locator("[data-list-reader] section").first();
  const crumb = p.locator("[data-semi=RouteHeader] nav:not([aria-hidden]) [aria-current=page]");
  await go(p, "shell-reader");
  for (const y of [400, 0]) {
    await list.evaluate((e, top) => void (e.scrollTop = top), y);
    await state(p, y ? "bar" : "rest");
    await p.getByRole("button", { name: "Đơn 2052" }).evaluate((e: HTMLElement) => e.click());
    await expect(list).toBeHidden();
    await state(p, null);
    // the reader's own header has a copy of its title (113u): not the shell's
    await expect(p.locator("[data-bar-title]:not([data-reader-header] *)")).toHaveCount(0);
    // a record opened in a reader is not a level of the trail (E8): the current page stays the page
    await expect(crumb).toHaveText("Đơn hàng");
    await expect(crumb).toHaveCSS("opacity", "1");
    await p.getByRole("button", { name: /Về danh sách|Back to/i }).click();
    await expect(crumb).toHaveText("Đơn hàng");
    await state(p, (await list.evaluate((e) => e.scrollTop)) > 100 ? "bar" : "rest");
  }
});

test("a hidden tab: from rest and from collapsed, shown again at either", async ({ page: p }) => {
  /** The tab comes back scrolled to `y` in the same frame. */
  const flip = (y?: number) =>
    p.evaluate(async (top) => {
      document.querySelector<HTMLElement>("[data-do=tab]")!.click();
      await Promise.resolve();
      if (top !== undefined) document.querySelector("[data-inner]")!.scrollTop = top;
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    }, y);
  await go(p, "shell-tab");
  for (const from of [0, 400])
    for (const to of [0, 400]) {
      await scrollTo(p, from);
      await state(p, from ? "bar" : "rest");
      await record(p);
      await flip();
      await state(p, null);
      await expect(p.locator("[data-semi=RouteHeader] nav [aria-current=page]")).toHaveCSS("opacity", "1");
      await flip(to);
      await state(p, to ? "bar" : "rest");
      // a title that is at rest when it comes back is never in the bar, not for one frame
      expect((await states(p)).filter((x, i, all) => x !== all[i - 1]), `${from} ${to}`).toEqual(to ? [null, "rest", "bar"] : [null, "rest"]);
      await scrollTo(p, to ? 0 : 400);
      await state(p, to ? "rest" : "bar");
    }
});

for (const frame of ["shell", "doc"])
  test(`${frame}: no crumbs, the copy takes the whole left slot`, async ({ page: p }) => {
    test.setTimeout(120_000);
    for (const size of ["legacy", null, "dense", "standard"])
    for (const viewport of Object.values(LARGE))
      for (const mode of ["nocrumb", "nocrumb-long"]) {
        await p.setViewportSize(viewport);
        await go(p, `${frame}-${mode}`, { size });
        await state(p, "rest");
        const rest = await boxes(p);
        const head = await header(p).boundingBox();
        await scrollTo(p, 500);
        await state(p, "bar");
        expect(await boxes(p)).toEqual(rest);
        expect(await header(p).boundingBox()).toEqual(head);
        await expect(copy(p)).toHaveText((await h1(p).textContent())!);
        const at = await copy(p).evaluate((e) => {
          const r = e.getBoundingClientRect(), t = e.firstElementChild!.getBoundingClientRect(), s = e.closest("[data-route-slot]")!.getBoundingClientRect();
          return { left: r.left - s.left, right: r.right - s.right, off: Math.abs((t.top + t.bottom) / 2 - (s.top + s.bottom) / 2), text: t.width };
        });
        expect(at).toMatchObject({ left: 0, right: 0 });
        // centred under nothing set (dense) too: the room semi-marks gives above the line is matched below it (#295)
        expect(at.off).toBeLessThan(0.1);
        expect(at.text).toBeGreaterThan(mode === "nocrumb" ? 50 : 150);
        expect(await overflow(p)).toBe(0);
        await scrollTo(p, 0);
        await state(p, "rest");
      }
  });

test("the chevron before a hidden current crumb hides with it and comes back with it", async ({ page: p }) => {
  const chevrons = p.locator("[data-semi=RouteHeader] nav li > svg");
  await p.setViewportSize({ width: 700, height: 1000 }); // parents show from 640px; from 768px (E9, C-178) they are an overline, not a trail with chevrons
  const at = () => p.locator("[data-semi=RouteHeader] nav li :is(a, a *), [data-semi=RouteHeader] nav li > svg").evaluateAll((all) => all.map((e) => Object.values(e.getBoundingClientRect().toJSON()).join(" ")));
  await go(p, "shell-short");
  await expect(chevrons).toHaveCSS("opacity", "0");
  await expect(chevrons).toHaveCSS("transition-property", "opacity");
  const rest = await at();
  await scrollTo(p, 500);
  await expect(chevrons).toHaveCSS("opacity", "1");
  expect(await at()).toEqual(rest);
  // only the one before it
  for (const mode of ["shell-record-same", "shell-record-long"]) {
    await go(p, mode);
    await expect(chevrons).toHaveCount(2);
    await expect(chevrons.first()).toHaveCSS("opacity", "1");
    await expect(chevrons.last()).toHaveCSS("opacity", "0");
    await scrollTo(p, 600);
    await expect(chevrons.last()).toHaveCSS("opacity", "1");
  }
});

test("what changes while it is on screen: title, bar text, the prop, the heading, a second one, the bar itself", async ({ page: p }) => {
  const act = (name: string) => p.locator(`[data-do=${name}]`).dispatchEvent("click");
  await go(p, "doc-short");
  await scrollTo(p, 400);
  await state(p, "bar");
  await act("text");
  await expect(copy(p)).toHaveText("Đơn đã giao");
  await act("bar");
  await expect(copy(p)).toHaveText("Tên ngắn");
  await state(p, "bar");
  await act("large");
  await state(p, null);
  await scrollTo(p, 0);
  await scrollTo(p, 400);
  await state(p, null); // nothing is watched any more
  await act("large");
  await scrollTo(p, 400);
  await state(p, "bar");
  // a second large title takes the bar; when it goes the first has it again
  await act("second");
  await expect(copy(p)).toHaveText("Trang thứ hai");
  await act("second");
  await expect(copy(p)).toHaveText("Tên ngắn");
  await state(p, "bar");
  // a heading that is not drawn has no copy (here nothing else changes its size either)
  await go(p, "shell-wrapper");
  await state(p, "rest");
  await act("none");
  await state(p, null);
  await act("none");
  await state(p, "rest");
  await go(p, "doc-short");
  await act("bar");
  await scrollTo(p, 400);
  await act("none");
  await state(p, null);
  await act("none");
  await state(p, "bar");
  await act("header");
  await expect(header(p)).toHaveCount(0);
  await act("header");
  await state(p, "bar");
  await scrollTo(p, 0);
  await state(p, "rest");
});

test("a bar that mounts after the page", async ({ page: p }) => {
  await go(p, "doc-late", { size: "legacy" });
  await expect(h1(p)).toHaveCSS("font-size", "32px");
  await p.locator("[data-do=header]").dispatchEvent("click");
  await state(p, "rest");
  await scrollTo(p, await p.evaluate(() => document.querySelector("h1")!.getBoundingClientRect().bottom - 56 - 4));
  await state(p, "bar");
  const end = await p.evaluate(() => { const h = document.querySelector("h1")!.getBoundingClientRect(); return h.bottom + scrollY - 56; });
  await scrollTo(p, end - 14);
  await state(p, "rest");
  await scrollTo(p, end - 4);
  await state(p, "bar");
});

test("a title further down the page than the window is not one that has scrolled away", async ({ page: p }) => {
  for (const mode of ["doc-below", "shell-below"]) {
    await go(p, mode);
    await state(p, "rest");
    await scrollTo(p, 200);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await state(p, "rest");
    await scrollTo(p, 2400);
    await state(p, "bar");
    await scrollTo(p, 0);
    await state(p, "rest");
  }
});

test("a title in a Drawer does not drive the bar behind it", async ({ page: p }) => {
  await go(p, "shell-short");
  await state(p, "rest");
  await p.locator("[data-do=drawer]").click();
  await expect(p.getByRole("heading", { name: "Tiêu đề trong bảng" })).toBeVisible();
  await expect(copy(p)).toHaveText("Đơn hàng");
  await state(p, "rest");
});

// a page with a sticky row keeps no title above it on a phone (C-111): a frame's own bar stays without the copy,
// AppShell's header scrolls away with the page
for (const frame of ["doc", "shell"])
  test(`${frame}: with a sticky row, no title in the bar once the heading has gone`, async ({ page: p }) => {
    await p.setViewportSize(SIZES.phone);
    await go(p, `${frame}-sticky`);
    await scrollTo(p, 900);
    await expect(copy(p)).toBeHidden();
    if (frame === "doc") await expect(header(p)).toBeVisible();
    else await expect(header(p)).toBeHidden();
    await expect.poll(() => p.locator("[data-sticky-bar]").evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(0);
    await scrollTo(p, 0);
    await expect(header(p)).toBeVisible();
  });

test("the sticky bar: --semi-bar-top under a sticky header in the document, without it as before, not in a fixed Page", async ({ page: p }) => {
  const bar = p.locator("[data-sticky-bar]");
  for (const viewport of [SIZES.phone, SIZES.tablet, SIZES.wide]) {
    await p.setViewportSize(viewport);
    await go(p, "doc-sticky-top");
    await scrollTo(p, 900);
    if (isLarge(viewport)) await expect(copy(p)).toBeHidden(); // no title above a phone's stuck row
    else await state(p, null);
    expect(await bar.evaluate((e) => e.getBoundingClientRect().top)).toBe(viewport.width >= 1024 ? 60 : 56);
    expect((await header(p).boundingBox())!.height).toBe(viewport.width >= 1024 ? 60 : 56);
    await go(p, "doc-sticky");
    await expect(bar).toHaveCSS("top", "0px");
    await go(p, "doc-sticky-top-fixed");
    await expect(bar).toHaveCSS("top", "0px");
    const at = await bar.boundingBox();
    await go(p, "doc-sticky-fixed");
    expect(await bar.boundingBox()).toEqual(at);
    await go(p, "shell-sticky");
    await expect(bar).toHaveCSS("top", "0px");
    await scrollTo(p, 900);
    if (isLarge(viewport)) await expect(header(p)).toBeHidden(); // the header scrolled away with the page
    else await state(p, isWide(viewport) ? "bar" : null); // from md, a page with a parent: the header stays and has the title's copy (E9)
    await expect(bar).toBeInViewport();
  }
});

test("a route change, back with the scroll restored, a reload; the shell stays", async ({ page: p }) => {
  await go(p, "nav/a");
  await state(p, "rest");
  await scrollTo(p, 1e6);
  await state(p, "bar");
  await expect(copy(p)).toHaveText("Trang A");
  await p.getByRole("link", { name: "Sang B" }).click();
  await expect(h1(p)).toHaveText("Trang B");
  await scrollTo(p, 0);
  await state(p, "rest");
  await expect(copy(p)).toHaveText("Trang B");
  await expect(p.locator("[data-semi=RouteHeader] nav")).toHaveCount(1);
  expect(await tree(p)).toEqual(["Trang B"]);
  await scrollTo(p, 1e6);
  await p.getByRole("link", { name: "Sang thường" }).click();
  await expect(h1(p)).toHaveText("Trang thường");
  await state(p, null);
  await expect(copy(p)).toHaveCSS("opacity", "0");
  await expect(p.locator("[data-semi=RouteHeader] nav [aria-current=page]")).toHaveCSS("opacity", "1"); // a plain phone page: its crumb stays while its title is on screen (C-191)
  await scrollTo(p, 1e6);
  await state(p, null);
  await expect(p.locator("[data-semi=RouteHeader] nav [aria-current=page]")).toHaveCSS("opacity", "1");
  await p.goBack();
  await expect(h1(p)).toHaveText("Trang B");
  await scrollTo(p, 300);
  await state(p, "bar");
  await expect(copy(p)).toHaveText("Trang B");
  await p.goBack();
  await expect(h1(p)).toHaveText("Trang A");
  await scrollTo(p, 300);
  await state(p, "bar");
  await expect(copy(p)).toHaveText("Trang A");
  expect(await tree(p)).toEqual(["Trang A"]);
});

test("a crumb the title had replaced does not come back to fade out", async ({ page: p }) => {
  await go(p, "nav/a");
  await state(p, "rest");
  await p.evaluate(() => {
    const w = window as unknown as { seen: string[] };
    w.seen = [];
    new MutationObserver(() => {
      const out = document.querySelector("[data-semi=RouteHeader] [aria-hidden] [aria-current=page]");
      if (out) w.seen.push(getComputedStyle(out).opacity);
    }).observe(document.querySelector("[data-semi=RouteHeader]")!, { childList: true, subtree: true });
  });
  const link = p.locator("main").getByRole("link", { name: "Sang B" });
  await link.evaluate((e: HTMLElement) => e.click()); // unscrolled: the title is at rest
  await expect(h1(p)).toHaveText("Trang B");
  await state(p, "rest");
  const seen = await p.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.length).toBeGreaterThan(0);
  expect([...new Set(seen)]).toEqual(["0"]);
  // collapsed: no leaving trail at all
  await scrollTo(p, 300);
  await state(p, "bar");
  await p.evaluate(() => void ((window as unknown as { seen: string[] }).seen = []));
  await p.locator("main").getByRole("link", { name: "Sang thường" }).evaluate((e: HTMLElement) => e.click());
  await expect(h1(p)).toHaveText("Trang thường");
  await state(p, null);
  expect(await p.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
});

for (const mode of ["doc-long", "doc-huge", "doc-off-huge"])
  test(`${mode}, document scroller: a reload and a resize keep the scroll, measuring the title moves nothing`, async ({ page: p }) => {
    const want = mode.includes("off") ? null : "bar";
    await go(p, mode);
    await scrollTo(p, 700);
    await state(p, want);
    await p.reload();
    await ready(p);
    await state(p, want);
    await scrollTo(p, await p.evaluate(() => scrollY)); // what measures after hydration has run
    expect(await p.evaluate(() => scrollY)).toBe(700);
    // only a title that is not large is clamped (C-182)
    if (mode.endsWith("huge")) await expect(p.locator("[data-title-toggle]")).toHaveCount(mode.includes("off") ? 1 : 0);
    // a whole large title takes more lines at another width, and scroll anchoring keeps what is read in place
    if (mode === "doc-huge") return;
    await p.setViewportSize({ width: 380, height: 844 });
    await scrollTo(p, await p.evaluate(() => scrollY));
    expect(await p.evaluate(() => scrollY)).toBe(700);
  });

test("the server HTML has the whole title; nothing shifts when the page hydrates", async ({ page: p, request }) => {
  const html = await (await request.get(`${URL}/shell-long`)).text();
  expect(html.match(/<h1/g)).toHaveLength(1);
  expect(html).not.toContain("data-bar-title");
  for (const viewport of [...Object.values(SIZES), { width: 320, height: 568 }])
    for (const mode of ["shell-short", "doc-record-long", "shell-record-long", "shell-left-long"]) {
      await p.setViewportSize(viewport);
      await go(p, mode);
      await state(p, isLarge(viewport) || (isWide(viewport) && hasParent(mode)) ? "rest" : null);
      // Hydration, so from the end of parsing: a slow runner paints a half-parsed page, and a button without its text
      // yet moves when the text arrives (#398). Not the right slot's swap either: RouteHeader's SlotSkeleton (w-24) is
      // wider than one icon button, so the slot moves when its content replaces a painted skeleton (a product bug).
      const moved = await p.evaluate(() => {
        const parsed = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).domInteractive;
        const w = window as unknown as { shifts: { at: number; value: number; from: string[] }[]; skeletons: { from: number; to: number }[] };
        const swap = (s: { at: number; from: string[] }) =>
          s.from.length > 0 && s.from.every((f) => f === "DIV right") && w.skeletons.some((k) => s.at >= k.from && s.at <= k.to);
        return w.shifts.filter((s) => s.at >= parsed && !swap(s));
      });
      expect(moved, `${mode} ${viewport.width}`).toEqual([]);
    }
});

test("320px: nothing runs past the window, the copy has room", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 568 });
  for (const mode of ["shell-huge", "doc-huge", "shell-left-long", "shell-actions-long", "shell-record-banner", "shell-node"]) {
    await go(p, mode);
    await state(p, "rest"); // hydrated: the shell's scroller and the title's observer exist, so a scroll set now stays (#398)
    expect(await overflow(p)).toBe(0);
    // to the end, not to 500px: the huge title is 460px tall in the fonts of a Mac and taller in those of the CI's Linux, so 500px
    // left its last line under the header there and the bar never showed
    await scrollTo(p, 1e6);
    await state(p, "bar");
    expect(await overflow(p)).toBe(0);
    expect(await copy(p).evaluate((e) => e.getBoundingClientRect().right <= document.querySelector("[data-route-slot=right]")!.getBoundingClientRect().left + 0.5)).toBe(true);
  }
});

for (const theme of ["light", "dark"])
  test(`axe, ${theme}`, async ({ page: p }) => {
    test.slow(); // 6 page loads and 12 axe runs: 7s alone, past 30s beside a full suite (#398)
    for (const viewport of [SIZES.phone, SIZES.tablet])
      for (const mode of ["shell-long", "shell-record-banner", "doc-left"]) {
        await p.setViewportSize(viewport);
        await go(p, mode, { theme });
        for (const [y, want] of [[0, "rest"], [500, "bar"]] as const) {
          await scrollTo(p, y);
          await state(p, isLarge(viewport) || (isWide(viewport) && hasParent(mode)) ? want : null);
          const { violations } = await new AxeBuilder({ page: p }).include("[data-semi=RouteHeader]").include("h1").analyze();
          expect(violations.map((v) => `${v.id} ${v.nodes[0].html}`)).toEqual([]);
        }
      }
  });
