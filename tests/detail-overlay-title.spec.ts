// #246, 113u: a phone's record has its title large on top of the body and one line of it in the header once scrolled
// away (with or without `largeTitle`, which has no effect), in the server-rendered app
// (tests/prerender-app/app/large-title/overlay), over a page that has a large title of its own. The header's actions and
// the floating ‹ › are in phone-headers.spec.ts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/large-title/overlay`;
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, wide: { width: 1180, height: 820 } };
// phone widths
const LARGE = { narrow: { width: 360, height: 740 }, phone: SIZES.phone, edge: { width: 639, height: 900 } };
// nothing may be logged or thrown, in any test
const test = base.extend<{ quiet: void }>({
  quiet: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});
test.use({ viewport: SIZES.phone, hasTouch: true, isMobile: true });
const fine = { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false };

const dialog = (p: Page) => p.getByRole("dialog");
const head = (p: Page) => dialog(p).locator("[data-detail-header]").last();
const copy = (p: Page) => head(p).locator("[data-bar-title]");
const pill = (p: Page) => dialog(p).locator("[data-detail-pill]").last();
const h2 = (p: Page) => dialog(p).locator("[data-detail-large-title] h2").last();
const behind = (p: Page) => p.locator("[data-semi=RouteHeader]");
const act = (p: Page, what: string) => p.locator(`[data-do=${what}]`).evaluate((el: HTMLElement) => el.click());
const settled = (p: Page) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));
type Opt = { size?: string | null; theme?: string };
async function go(p: Page, mode: string, { size, theme }: Opt = {}) {
  await p.addInitScript(() => {
    const w = window as unknown as { shift: number };
    w.shift = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shift += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
  });
  await p.goto(`${URL}/${mode}`);
  await p.waitForFunction(() => { const el = document.querySelector("main"); return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$")); });
  if (size) await p.evaluate((s) => void (document.documentElement.dataset.textSize = s), size);
  if (theme) await p.evaluate((t) => { document.documentElement.classList.remove("light", "dark"); document.documentElement.classList.add(t); document.documentElement.dataset.theme = t; }, theme);
  await p.evaluate(() => document.fonts.ready);
  await settled(p);
}
async function open(p: Page, mode: string, opt?: Opt) {
  await go(p, mode, opt);
  await p.locator("[data-do=open]").click();
  await expect(head(p)).toBeVisible();
  await settled(p);
}
/** What scrolls the title: the dialog's content, its main column from 1024px. */
const scroller = (p: Page) => h2(p).evaluateHandle((el) => { let s = el.parentElement!; while (!(s.scrollHeight > s.clientHeight + 1 && getComputedStyle(s).overflowY === "auto")) s = s.parentElement!; return s; });
const scrollTo = async (p: Page, y: number) => (await scroller(p)).evaluate((s, top) => void (s.scrollTop = top), y);
async function state(p: Page, want: "rest" | "bar") {
  await expect(copy(p)).toHaveCSS("opacity", want === "bar" ? "1" : "0");
  await settled(p);
}
/** Past the heading. */
async function collapse(p: Page) {
  const [a, b] = [(await h2(p).boundingBox())!, (await head(p).boundingBox())!];
  await scrollTo(p, a.y - b.y - b.height + a.height + 4);
  await state(p, "bar");
}
const boxes = (p: Page) => head(p).evaluate((el) => [el, ...el.querySelectorAll("*")].map((e) => { const r = e.getBoundingClientRect(); return [e.tagName, r.x, r.y, r.width, r.height].join(" "); }));
const words = (s: string | null) => s!.replace(/\s+/g, " ").trim();
/** The open dialog's name and every heading of the window, as assistive technology has them. */
async function tree(p: Page) {
  const c = await p.context().newCDPSession(p);
  const { nodes } = (await c.send("Accessibility.getFullAXTree")) as { nodes: { ignored: boolean; role?: { value: string }; name?: { value: string }; properties?: { name: string; value: { value: unknown } }[] }[] };
  await c.detach();
  const seen = nodes.filter((n) => !n.ignored);
  const level = (n: (typeof nodes)[number]) => n.properties?.find((x) => x.name === "level")?.value.value;
  return { dialogs: seen.filter((n) => n.role?.value === "dialog").map((n) => words(n.name!.value)), h2: seen.filter((n) => n.role?.value === "heading" && level(n) === 2).map((n) => words(n.name!.value)) };
}
const sideways = async (p: Page) => (await scroller(p)).evaluate((s) => Math.max(s.scrollWidth - s.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth));
const shift = (p: Page) => p.evaluate(() => new Promise<number>((r) => requestAnimationFrame(() => setTimeout(() => r((window as unknown as { shift: number }).shift)))));

for (const [name, viewport] of Object.entries(LARGE))
  // null: nothing set (dense since #287); "legacy": the opt-out, as v1.4.0
  for (const size of [null, "legacy", "dense", "standard"])
    test(`${name}, ${size ?? "no text size"}: rest, half, bar, back`, async ({ page: p }) => {
      test.setTimeout(120_000);
      await p.setViewportSize(viewport);
      for (const mode of ["short", "long", "word", "huge", "node", "big", "alone", "nosub", "side", "tabs", "footer"]) {
        await open(p, mode, { size, theme: mode === "long" ? "dark" : "light" });
        await state(p, "rest");
        const row = (await head(p).boundingBox())!;
        expect(row.height, mode).toBe(56);
        // one row: every control in it has the row's middle
        for (const b of await head(p).locator("button:visible").all()) { const r = (await b.boundingBox())!; expect(Math.abs(r.y + r.height / 2 - row.y - row.height / 2)).toBeLessThan(1); }
        const title = words(await h2(p).textContent());
        const said = await tree(p);
        expect(said).toEqual({ dialogs: [said.h2[0]], h2: [said.h2[0]] });
        expect(said.h2[0].replace(/ /g, "")).toBe(title.replace(/ /g, ""));
        // whole, in the size of big tabs
        const at = await h2(p).evaluate((el) => ({ size: getComputedStyle(el).fontSize, weight: getComputedStyle(el).fontWeight, whole: el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth }));
        expect(at).toEqual({ size: size !== "legacy" ? "28px" : viewport.width < 640 ? "24px" : "28px", weight: "400", whole: true });
        expect(await dialog(p).locator("[data-title-toggle]").count()).toBe(0);
        const sub = dialog(p).locator("[data-detail-large-title]").getByText(/^Khách sỉ/).first();
        if (mode === "nosub" || mode === "alone") await expect(sub).toHaveCount(0);
        else expect(await sub.evaluate((el) => [el.parentElement!.hasAttribute("data-detail-large-title"), el.scrollWidth <= el.clientWidth, getComputedStyle(el).whiteSpace])).toEqual([true, true, "normal"]);
        expect(await sideways(p)).toBe(0);
        const rest = await boxes(p);
        const box = (await h2(p).boundingBox())!;
        const top = row.y + row.height;
        await p.evaluate(() => void ((window as unknown as { shift: number }).shift = 0));
        for (const [y, want] of [[box.y - top + box.height / 2, "rest"], [box.y - top + box.height - 4, "bar"], [0, "rest"]] as const) {
          await scrollTo(p, y);
          await state(p, want);
          expect(await boxes(p), `${mode} ${want}`).toEqual(rest);
          expect(await tree(p)).toEqual(said);
          if (want !== "bar") continue;
          const bar = await copy(p).evaluate((el) => {
            const t = el.getBoundingClientRect(), h = el.closest("[data-detail-header]")!.getBoundingClientRect();
            const close = document.querySelector("[data-detail-header] > button")!.getBoundingClientRect();
            return { text: el.textContent, hidden: el.closest("[aria-hidden]") !== null, weight: getComputedStyle(el).fontWeight, duration: getComputedStyle(el).transitionDuration, inside: t.left >= close.right && t.right <= h.right + 0.5 && t.top >= h.top && t.bottom <= h.bottom, one: t.height < 30, room: t.width };
          });
          expect(bar).toMatchObject({ hidden: true, weight: "600", duration: "0.15s", inside: true, one: true });
          expect(words(bar.text)).toBe(title);
          expect(bar.room).toBeGreaterThan(viewport.width < 390 ? 100 : 150);
        }
        expect(await shift(p), mode).toBe(0);
        // the page behind was never told
        await expect(behind(p)).toHaveAttribute("data-large-title", "rest");
      }
    });

for (const [name, viewport] of [["tablet", SIZES.tablet], ["wide", SIZES.wide]] as const)
  test(`${name}, touch from 640px: the dialog is the one without the prop`, async ({ page: p }) => {
    await p.setViewportSize(viewport);
    for (const mode of ["short", "long", "node", "side"]) {
      const shot = () => dialog(p).evaluate((el) => [...el.querySelectorAll("*")].map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName} ${r.x} ${r.y} ${r.width} ${r.height}`; }));
      await open(p, `off-${mode}`);
      // the title's paddings are measured after the first paint: wait for two equal reads
      let off: string[] = [];
      await expect.poll(async () => { const last = off; off = await shot(); return JSON.stringify(last) === JSON.stringify(off); }, { intervals: [200] }).toBe(true);
      await open(p, mode);
      await expect.poll(shot, { message: mode }).toEqual(off);
      await expect(dialog(p).locator("[data-detail-large-title]")).toHaveCount(0);
      await expect(dialog(p).locator("[data-detail-title] h2")).toHaveCount(1);
      await expect(dialog(p).locator("h2")).toHaveCount(1);
    }
  });

test("no layout shift when it opens, and nothing of it in the page's HTML", async ({ page: p }) => {
  await go(p, "long");
  expect(await p.locator("[data-detail-header], [data-detail-large-title]").count()).toBe(0);
  await p.evaluate(() => void ((window as unknown as { shift: number }).shift = 0));
  await act(p, "open"); // not a tap: a shift within 500ms of one would not count
  await state(p, "rest");
  expect(await shift(p)).toBe(0);
});

for (const mode of ["short", "long", "node", "side", "alone", "nested"])
  test.describe("with a mouse at 1280", () => {
    test.use(fine);
    test(`${mode}: the dialog is the one without the prop`, async ({ page: p }) => {
      const shot = () => dialog(p).evaluate((el) => {
        const ids = new Map<string, string>();
        const html = el.outerHTML.replace(/_[rR]_[0-9a-z]+_/g, (m) => ids.get(m) ?? (ids.set(m, `#${ids.size}`), ids.get(m)!));
        return { html, boxes: [...el.querySelectorAll("*")].map((e) => { const r = e.getBoundingClientRect(); return `${r.x} ${r.y} ${r.width} ${r.height}`; }) };
      });
      await open(p, `off-${mode}`);
      const off = await shot();
      await open(p, mode);
      expect(await shot()).toEqual(off);
      expect((await tree(p)).h2).toHaveLength(1);
      await expect(dialog(p).locator("[data-detail-large-title]")).toHaveCount(0);
    });
  });

test("‹ › by keyboard and by tap: each item starts at rest with its own title, focus stays", async ({ page: p }) => {
  for (const mode of ["mix", "mix-bar"]) {
    await open(p, mode);
    const names: string[] = [];
    for (let i = 0; i < 3; i++) {
      await state(p, "rest");
      const name = words(await h2(p).textContent());
      names.push(name);
      expect((await tree(p)).h2).toHaveLength(1);
      await collapse(p);
      expect(words(await copy(p).textContent())).toBe(mode === "mix-bar" ? "Tên gọn" : name);
      if (i === 0) { await pill(p).getByRole("button", { name: "Mục sau" }).focus(); await p.keyboard.press("Enter"); await expect(pill(p).getByRole("button", { name: "Mục sau" })).toBeFocused(); }
      if (i === 1) { await p.keyboard.press("ArrowRight"); await expect(pill(p).getByRole("button", { name: "Mục trước" })).toBeFocused(); } // the last item: › is disabled
      if (i < 2) await expect(h2(p)).not.toHaveText(name);
    }
    expect(new Set(names.map((n) => n.slice(0, 14))).size).toBe(3);
    await pill(p).getByRole("button", { name: "Mục trước" }).tap();
    await state(p, "rest");
    expect(words(await h2(p).textContent())).toBe(names[1]);
    expect(await (await scroller(p)).evaluate((s) => s.scrollTop)).toBe(0);
  }
});

test("the page behind and the overlay each drive their own bar, in either state", async ({ page: p }) => {
  await go(p, "short");
  await expect(behind(p)).toHaveAttribute("data-large-title", "rest");
  await p.evaluate(() => { const m = document.querySelector<HTMLElement>("main[data-shell-card]")!; m.scrollTop = m.scrollHeight; });
  await expect(behind(p)).toHaveAttribute("data-large-title", "bar");
  const was = await behind(p).evaluate((el) => el.textContent);
  await act(p, "open2");
  await state(p, "rest");
  await expect(behind(p)).toHaveAttribute("data-large-title", "bar");
  await collapse(p);
  await scrollTo(p, 0);
  await state(p, "rest");
  await expect(behind(p)).toHaveAttribute("data-large-title", "bar");
  await collapse(p);
  await p.keyboard.press("Escape");
  await expect(dialog(p)).toHaveCount(0);
  await expect(behind(p)).toHaveAttribute("data-large-title", "bar");
  expect(await behind(p).evaluate((el) => el.textContent)).toBe(was);
  // opened again: at rest, nothing left of the last time
  await act(p, "open2");
  await state(p, "rest");
  expect(await (await scroller(p)).evaluate((s) => s.scrollTop)).toBe(0);
});

test("a page with no large title behind: its header shows nothing", async ({ page: p }) => {
  await open(p, "short-plain");
  await collapse(p);
  await expect(behind(p)).not.toHaveAttribute("data-large-title");
  // its title is watched for the crumb only: the copy is never shown
  await expect(behind(p).locator("[data-bar-title]")).toHaveCSS("opacity", "0");
});

test("a Page with a large title inside the overlay drives neither bar", async ({ page: p }) => {
  await open(p, "nested");
  await state(p, "rest");
  await collapse(p);
  await expect(copy(p)).toHaveText("Đơn DH-1041");
  await scrollTo(p, 600);
  await state(p, "bar");
  await expect(copy(p)).toHaveText("Đơn DH-1041");
  await expect(behind(p)).toHaveAttribute("data-large-title", "rest");
});

test("Modal above, a second overlay above, and the one below closed first", async ({ page: p }) => {
  // what assistive technology has below another dialog is what it has without the option
  const above = async (mode: string) => {
    const seen: unknown[] = [];
    for (const what of ["modal", "inner"]) {
      await open(p, mode);
      await act(p, what);
      await expect(dialog(p)).toHaveCount(2);
      await settled(p);
      const { dialogs, h2 } = await tree(p);
      seen.push({ dialogs, h2: h2.sort() });
    }
    return seen;
  };
  expect(await above("short")).toEqual(await above("off-short"));
  await open(p, "short");
  await collapse(p);
  await act(p, "modal");
  await expect(dialog(p).filter({ hasText: "Hộp ở trên" }).first()).toBeVisible();
  await settled(p);
  await expect(p.locator("[data-detail-header] [data-bar-title]")).toHaveCSS("opacity", "1");
  await p.keyboard.press("Escape");
  await expect(p.getByText("Hộp ở trên")).toHaveCount(0);
  await state(p, "bar");
  await act(p, "inner");
  await expect(p.locator("[data-detail-header]")).toHaveCount(2);
  await state(p, "rest"); // the upper one
  await expect(p.locator("[data-detail-header] [data-bar-title]").first()).toHaveCSS("opacity", "1");
  await collapse(p);
  await act(p, "close-outer");
  await expect(p.locator("[data-detail-header]")).toHaveCount(1);
  await state(p, "bar");
  await scrollTo(p, 0);
  await state(p, "rest");
  await expect(copy(p)).toHaveText("Đơn khác");
  await p.keyboard.press("Escape");
  await expect(p.locator("[data-detail-header]")).toHaveCount(0);
});

test("StrictMode, the prop turned off and on, a new barTitle, a render of the app: the state is the title's own", async ({ page: p }) => {
  await open(p, "strict");
  await collapse(p);
  await act(p, "bar");
  await expect(copy(p)).toHaveText("Tên ngắn");
  await state(p, "bar");
  await head(p).evaluate((el) => {
    const w = window as unknown as { changes: number };
    w.changes = 0;
    new MutationObserver((l) => void (w.changes += l.length)).observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  await act(p, "tick");
  await expect(p.locator("[data-do=tick]")).toContainText("1");
  await shift(p); // two frames: the observer has answered
  await state(p, "bar");
  expect(await p.evaluate(() => (window as unknown as { changes: number }).changes)).toBe(0);
  // the prop has no effect on a phone: off and on again, the title stays where it is
  await act(p, "large");
  await expect(dialog(p).locator("h2")).toHaveCount(1);
  await expect(h2(p)).toHaveText("Đơn DH-1041");
  await act(p, "large");
  await expect(dialog(p).locator("h2")).toHaveCount(1);
  await state(p, "bar");
  await scrollTo(p, 0);
  await state(p, "rest");
  await collapse(p);
});

test("in a pane that is hidden and shown again (Activity) it is watched anew", async ({ page: p }) => {
  await open(p, "hide");
  await collapse(p);
  await act(p, "hide");
  await expect(head(p)).toBeHidden();
  await expect(behind(p)).toHaveAttribute("data-large-title", "rest");
  await act(p, "hide");
  await expect(head(p)).toBeVisible();
  const gone = (await h2(p).boundingBox())!;
  await state(p, gone.y + gone.height < (await head(p).boundingBox())!.height ? "bar" : "rest");
  await scrollTo(p, 0);
  await state(p, "rest");
  await collapse(p);
});

test("hidden with a class while collapsed, shown at the top: at rest", async ({ page: p }) => {
  await open(p, "short");
  await collapse(p);
  const root = p.locator("[data-semi=DetailOverlay]");
  await root.evaluate((el) => { el.style.display = "none"; });
  await expect(root.locator("[data-bar-title]")).toHaveCount(0); // by the heading's size: it did not intersect before either
  await root.evaluate((el) => { el.style.display = ""; });
  await expect(head(p)).toBeVisible();
  await scrollTo(p, 0);
  await state(p, "rest");
  await collapse(p);
});

test("a content that scrolls on its own, and one too short to scroll, keep the title at rest", async ({ page: p }) => {
  await open(p, "own");
  await p.locator("[data-own]").evaluate((el) => void (el.scrollTop = 800));
  await shift(p); // two frames: the observer has answered
  await state(p, "rest");
  await open(p, "few");
  await shift(p);
  await state(p, "rest");
  expect(await dialog(p).locator("[data-detail-scroll]").evaluate((el) => el.parentElement!.scrollHeight - el.parentElement!.clientHeight)).toBe(0);
});

test("label names the dialog, the title stays its heading", async ({ page: p }) => {
  await open(p, "label-node");
  expect(await tree(p)).toEqual({ dialogs: ["Đơn hàng có tên riêng"], h2: ["Đơn hàng 12 chờ duyệt"] });
});

test("keyboard: Tab goes through the header and the content and comes round, Escape gives focus back", async ({ page: p }) => {
  await go(p, "short");
  await p.locator("[data-do=open]").focus();
  await p.keyboard.press("Enter");
  const close = head(p).getByRole("button", { name: "Đóng" });
  await expect(close).toBeFocused();
  await p.keyboard.press("Tab");
  await expect(p.locator("[data-do=inner]")).toBeFocused();
  await p.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await p.keyboard.press("Shift+Tab"); // round to the end: the pill's › (‹ is disabled on the first item)
  await expect(dialog(p).locator("[data-detail-pill]").getByRole("button", { name: "Mục sau" })).toBeFocused();
  await p.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(p.locator("[data-do=open]")).toBeFocused();
});

test("n / N is in the floating pill, drawn and said, at every phone width", async ({ page: p }) => {
  for (const [width, mode] of [[320, "big"], [390, "off-short"]] as const) {
    await p.setViewportSize({ width, height: 844 });
    await open(p, mode);
    const n = dialog(p).locator("[data-detail-pill] [data-detail-nav] > span").first();
    expect((await n.boundingBox())!.width, `${width} ${mode}`).toBeGreaterThan(20);
    await expect(n.locator(".sr-only")).toHaveText(/^Mục /);
    expect(await n.evaluate((el) => !!el.closest("[aria-hidden]"))).toBe(false);
  }
});

test("a node title laid out as flex or grid with one long word stays in the column; other titles break where they did", async ({ page: p }) => {
  test.slow(); // 3 widths x 6 page loads: past 30s on a loaded runner (CI timed out on the first click)
  for (const width of [320, 390, 639]) {
    await p.setViewportSize({ width, height: 844 });
    for (const mode of ["flex", "grid"]) {
      await open(p, mode);
      expect.soft(await sideways(p), `${mode} ${width}`).toBe(0);
      await expect.soft(dialog(p).locator("[data-detail-large-title] h2").getByText("Gấp")).toBeInViewport({ ratio: 1 });
    }
    // Vietnamese title and subtitle, a plain title beside a Badge, one unbroken URL: every line as with break-words
    for (const mode of ["long", "huge", "node", "word"]) {
      await open(p, mode);
      const [now, breakWords] = await dialog(p).locator("[data-detail-large-title]").evaluate((el: HTMLElement) => {
        const lines = () => {
          const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out: string[] = [];
          for (let n; (n = texts.nextNode()); ) { const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) out.push([b.x, b.y, b.width, b.height].join(" ")); }
          return out;
        };
        const a = lines();
        el.style.overflowWrap = "break-word";
        return [a, lines()];
      });
      expect(now.length).toBeGreaterThan(1);
      expect(now, `${mode} ${width}`).toEqual(breakWords);
    }
  }
});

test("320px: one row, room for the title, nothing sideways", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 640 });
  for (const size of [null, "standard"])
    for (const mode of ["big", "word", "node"]) {
      await open(p, mode, { size });
      expect((await head(p).boundingBox())!.height).toBe(56);
      await collapse(p);
      expect(await sideways(p)).toBe(0);
      expect((await copy(p).boundingBox())!.width).toBeGreaterThan(130);
    }
});

test.describe("a window that crosses 768px with a mouse", () => {
  test.use(fine);
  test("large under it, on the header's row over it, one h2 that names the dialog on both sides", async ({ page: p }) => {
    await open(p, "long");
    await p.setViewportSize({ width: 600, height: 800 });
    await state(p, "rest");
    await expect(dialog(p).locator("h2")).toHaveCount(1);
    await expect(dialog(p)).toHaveAccessibleName(words(await h2(p).textContent()));
    await collapse(p);
    await p.setViewportSize({ width: 767, height: 800 });
    await state(p, "bar");
    await p.setViewportSize({ width: 768, height: 800 });
    await expect(dialog(p).locator("[data-detail-large-title]")).toHaveCount(0);
    const over = dialog(p).locator("[data-detail-title] h2");
    await expect(over).toHaveCount(1);
    await expect(dialog(p).locator("h2")).toHaveCount(1);
    await expect(dialog(p)).toHaveAccessibleName(words(await over.textContent()));
    await expect(behind(p)).not.toHaveAttribute("data-large-title");
  });
});

test("reduced motion: no fade", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await open(p, "short");
  await collapse(p);
  await expect(copy(p)).toHaveCSS("transition-duration", "0s");
});

for (const theme of ["light", "dark"])
  for (const viewport of [SIZES.phone, SIZES.tablet])
    test(`axe, ${theme}, ${viewport.width}`, async ({ page: p }) => {
      await p.setViewportSize(viewport);
      for (const size of [null, "legacy"]) {
        await open(p, "long-side", { size, theme });
        for (const at of viewport.width < 640 ? (["rest", "bar"] as const) : (["rest"] as const)) {
          if (at === "bar") await collapse(p);
          const { violations } = await new AxeBuilder({ page: p }).include("[role=dialog]").analyze();
          expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
        }
      }
    });
