// Work titles (PageTitle, Page, SubpageToolbar, #242): two lines, then the clamp toggle. tests/prerender-app/app/page-title.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/page-title`;
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const LONGS = ["title-long", "actions-long", "toolbar-long", "page-long"];

async function open(page: Page, size = "") {
  if (size)
    await page.addInitScript((s) => {
      const set = () => document.documentElement?.setAttribute("data-text-size", s);
      new MutationObserver(set).observe(document, { childList: true });
      set();
    }, size);
  await page.goto(URL);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const section = (page: Page, id: string) => page.locator(`[data-t="${id}"]`);
/** What of the heading is cut: its scrollable overflow less the 0.14em room each word's mask keeps for marks (113x, titleWords.tsx), which holds no text. */
const bleed = (el: HTMLElement) => el.scrollHeight - el.clientHeight - Math.ceil(0.14 * parseFloat(getComputedStyle(el).fontSize));
const toggleOf = (s: Locator) => s.getByRole("button", { name: "Xem đủ tiêu đề" });
/** Lines of text the heading shows (whatever its first line's room for marks). */
const lines = (h1: Locator) =>
  h1.evaluate((el) => {
    const s = getComputedStyle(el);
    return Math.round((el.clientHeight - parseFloat(s.paddingTop)) / parseFloat(s.lineHeight));
  });

// "legacy": the opt-out on <html> (v1.4.0); "": nothing set (dense since #287)
for (const size of ["legacy", "", "dense", "standard"])
  test(`phone: a title takes two lines, a longer one is clamped with a toggle, a short one is one line · ${size || "unset"} (#242)`, async ({ browser }) => {
    const page = await browser.newPage(PHONE);
    await open(page, size);
    for (const id of LONGS) {
      const s = section(page, id);
      await expect(toggleOf(s), id).toHaveCount(1);
      expect(await lines(s.locator("h1")), id).toBe(2);
    }
    for (const [id, n] of [
      ["title-short", 1],
      ["actions-short", 1],
      ["toolbar-short", 1],
      ["title-two", 2],
      ["toolbar-two", 2],
    ] as const) {
      expect(await lines(section(page, id).locator("h1")), id).toBe(n);
      await expect(toggleOf(section(page, id)), id).toHaveCount(0);
    }
    // one unbroken word breaks inside the row; at 22px it needs more than two lines (1.12.0)
    expect(await lines(section(page, "title-unbroken").locator("h1"))).toBe(2);
    await expect(toggleOf(section(page, "title-unbroken"))).toHaveCount(1);
    // the page never gets wider, a word longer than the row breaks
    expect(await page.evaluate(() => [...document.querySelectorAll("h1, [data-title-toggle]")].filter((e) => e.getBoundingClientRect().right > innerWidth).length)).toBe(0);
    await page.close();
  });

for (const id of LONGS)
  test(`the toggle by keyboard and its 44px touch area · ${id} (#242)`, async ({ browser }) => {
    const page = await browser.newPage(PHONE);
    await open(page);
    const s = section(page, id);
    const h1 = s.locator("h1");
    const toggle = toggleOf(s);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveAttribute("aria-controls", (await h1.getAttribute("id"))!);
    // the heading's name is its whole text, without the toggle's
    await expect(s.getByRole("heading", { level: 1 })).toHaveAccessibleName(/^ẪỔ hợp đồng.*chậm trễ$/);
    const area = await toggle.evaluate((el) => {
      const b = getComputedStyle(el, "::before");
      return [parseFloat(b.width), parseFloat(b.height)];
    });
    expect(Math.min(...area)).toBeGreaterThanOrEqual(44);
    // no other control under the area: it grows over the heading
    const missed = await toggle.evaluate((el) => {
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return [
        [r.right - 1, r.top - 9],
        [r.right - 43, r.top + 12],
        [r.right - 1, r.bottom + 9],
      ].filter(([x, y]) => document.elementFromPoint(x, y) !== el && !el.contains(document.elementFromPoint(x, y)));
    });
    expect(missed).toEqual([]);
    const clamped = (await h1.boundingBox())!.height;
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toBeFocused();
    expect((await h1.boundingBox())!.height).toBeGreaterThan(clamped * 1.9);
    expect(await h1.evaluate(bleed)).toBeLessThanOrEqual(1);
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect((await h1.boundingBox())!.height).toBeCloseTo(clamped, 1);
    await page.close();
  });

/** Where the headings, the rows and what follows them are. */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-t] h1, [data-t] button:not([data-title-toggle]), [data-t] p")].map((e) => {
      const r = e.getBoundingClientRect();
      return `${e.tagName} ${Math.round(r.y * 10)} ${Math.round(r.height * 10)}`;
    }),
  );
async function hydration(browser: Browser, opt: object) {
  // reduced motion: the page enter (on by default) rises 4px, and a rect read mid-rise is not where the layout is
  const off = await browser.newPage({ ...opt, javaScriptEnabled: false, reducedMotion: "reduce" });
  await off.goto(URL);
  await expect(off.locator("[data-title-toggle]")).toHaveCount(0); // none in the server HTML
  const before = await places(off);
  await off.close();
  const page = await browser.newPage({ ...opt, reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const w = window as unknown as { seen: Set<string> };
    w.seen = new Set();
    new MutationObserver(() => {
      for (const b of document.querySelectorAll("[data-title-toggle]")) w.seen.add(b.closest<HTMLElement>("[data-t]")!.dataset.t!);
    }).observe(document, { childList: true, subtree: true });
  });
  await open(page);
  await expect(toggleOf(section(page, "title-long"))).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  expect(await places(page)).toEqual(before);
  // no toggle that came and went
  const now = await page.evaluate(() => [...document.querySelectorAll("[data-title-toggle]")].map((b) => b.closest<HTMLElement>("[data-t]")!.dataset.t!));
  expect([...(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]))].sort()).toEqual(now.sort());
  await page.close();
}
test("hydration moves nothing and flashes no toggle · 390 (#242)", async ({ browser }) => hydration(browser, PHONE));
test("hydration moves nothing and flashes no toggle · 820 (#242)", async ({ browser }) => hydration(browser, { viewport: { width: 820, height: 1180 } }));

test("a node title is measured again when its content changes, a re-render keeps it open, a new string closes it (#242)", async ({ browser }) => {
  const page = await browser.newPage(PHONE);
  await open(page);
  const s = section(page, "changing");
  await expect(toggleOf(s)).toHaveCount(0);
  await s.getByRole("button", { name: "Đổi tiêu đề" }).click(); // two lines before and after: the box does not resize
  await expect(toggleOf(s)).toHaveCount(1);
  await toggleOf(s).click();
  await s.getByRole("button", { name: /Vẽ lại/ }).click();
  await expect(toggleOf(s)).toHaveAttribute("aria-expanded", "true");
  const r = section(page, "renamed");
  await toggleOf(r).click();
  await expect(toggleOf(r)).toHaveAttribute("aria-expanded", "true");
  await r.getByRole("button", { name: "Đổi tên" }).click();
  await expect(toggleOf(r)).toHaveAttribute("aria-expanded", "false");
  await page.close();
});

const OTHERS = ["short", "long", "stack", "stack-span", "stack-deep", "row", "rowtext", "inlinestyle", "block", "logo", "img", "breaks", "button", "inline", "nowrap", "wraps", "styled"];
const PLAIN = ["fragment", "short", "span", "nested", "time", "number"];

/** A title row's elements and lines of text: markup, where each is, whether it is cut, every computed style of the h1. */
const drawing = (section: Locator, noSizeClasses = false) =>
  section.evaluate((el, noSizeClasses) => {
    const row = el.firstElementChild!;
    const top = row.getBoundingClientRect();
    const place = (r: DOMRect) => [r.x - top.x, r.y - top.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(" ");
    const out: string[] = [`next ${place(el.querySelector(":scope > p")!.getBoundingClientRect())}`];
    const walk = (node: Node) => {
      if (node instanceof Text) {
        const range = document.createRange();
        range.selectNodeContents(node);
        out.push(`"${node.data}" ${[...range.getClientRects()].map(place).join(" | ")}`);
        return;
      }
      if (!(node instanceof Element)) return; // a comment of React
      const e = node as HTMLElement;
      // the one piece a title that is not a string is wrapped in (113x, C-187): a mask for the page enter, not v1.4.0's markup
      if (e.hasAttribute("data-title-piece") || e.parentElement?.hasAttribute("data-title-piece")) return e.childNodes.forEach(walk);
      if (e.hasAttribute("data-form-header")) return; // an empty slot for a form's actions on a phone (113u): not drawn
      const s = getComputedStyle(e);
      const layout = [s.display, s.whiteSpace, s.overflow, s.textOverflow, s.webkitLineClamp, s.paddingTop, s.marginTop].join(" ");
      // class names in any order; data-semi, ids and the mark of a touch row (#250: its gap is in `place`) are not drawn
      out.push(`${e.tagName} .${[...e.classList].filter((c) => !c.startsWith("semi-touch-row") && (!noSizeClasses || !c.startsWith("semi-"))).sort().join(".")} ${place(e.getBoundingClientRect())} client ${e.clientWidth} ${e.clientHeight} scroll ${e.tagName === "H1" ? `${e.clientWidth} ${e.clientHeight}` : `${e.scrollWidth} ${e.scrollHeight}`} ${layout}`); // the h1 itself: the piece (a mask with room for marks and its own clip) takes its overflow, what is inside it is compared below
      if (e.tagName === "H1") out.push([...s].map((p) => `${p}: ${s.getPropertyValue(p)}`).join("; "));
      e.childNodes.forEach(walk);
    };
    walk(row);
    return out;
  }, noSizeClasses);

for (const [w, h, touch] of [
  [390, 844, true],
  [820, 1180, true],
  [1180, 820, true],
  [1440, 900, false],
] as const)
  for (const size of ["legacy", "", "dense", "standard"]) {
    test(`a title that is not plain text is drawn as on 73475fb, v1.4.0 under the opt-out: no toggle · ${w} · ${size || "unset"} (#242)`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, size);
      await page.evaluate(() => document.fonts.ready);
      for (const id of OTHERS.flatMap((o) => [`node-${o}`, `node-${o}-actions`])) {
        const now = section(page, id);
        const was = page.locator(`[data-was="${id}"]`);
        // 1.12.0: the work title is 22 / 500; every other class of the old h1 stays
        // the title's line takes the control height (page-title-line), in its flow-root row when it has no actions
        await was.locator("h1").evaluate((h1) => {
          h1.classList.replace("text-figure", "text-page-title");
          h1.classList.replace("font-normal", "font-medium");
          h1.classList.add("page-title-line");
          const row = h1.parentElement!;
          if (!row.classList.contains("flex")) row.classList.add("flow-root");
        });
        expect(await drawing(now), id).toEqual(await drawing(was));
        if (size === "legacy") {
          // without the text-size classes of #262: v1.4.0's own
          await was.locator("h1").evaluate((h1) => h1.classList.remove(...[...h1.classList].filter((c) => c.startsWith("semi-"))));
          expect(await drawing(now, true), id).toEqual(await drawing(was, true));
        }
        await expect(now.locator("[data-title-toggle], [data-work-title]"), id).toHaveCount(0);
      }
      // a long one is cut on its line, with an ellipsis; two lines on touch (below 640px) under a text size
      if (size === "legacy" || w >= 640) {
        const cut = await section(page, "node-nowrap").locator("h1").evaluate((el) => [getComputedStyle(el).textOverflow, getComputedStyle(el).whiteSpace]);
        expect(cut).toEqual(["ellipsis", "nowrap"]);
        const one = (await section(page, "title-short").locator("h1").boundingBox())!.height;
        for (const id of ["long", "row", "rowtext", "inlinestyle", "block", "inline", "nowrap"])
          expect((await section(page, `node-${id}`).locator("h1").boundingBox())!.height, id).toBeLessThan(one * 1.3);
      } else expect(await lines(section(page, "node-block").locator("h1"))).toBe(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.close();
    });

    test(`plain text in React is drawn as the same string: two lines, then the toggle · ${w} · ${size || "unset"} (#242)`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
      await open(page, size);
      await page.evaluate(() => document.fonts.ready);
      for (const id of PLAIN) {
        const now = section(page, `plain-${id}`);
        const same = section(page, `same-${id}`);
        await expect(toggleOf(now), id).toHaveCount(await toggleOf(same).count());
        const [a, b] = [(await now.locator("h1").boundingBox())!, (await same.locator("h1").boundingBox())!];
        // an inline element is not kerned with the text beside it
        expect([a.x, a.width, a.height], id).toEqual([b.x, b.width, b.height]);
        expect(await lines(now.locator("h1")), id).toBe(["short", "time", "number"].includes(id) ? 1 : 2);
        if (w === 390) await expect(toggleOf(now), id).toHaveCount(["short", "time", "number"].includes(id) ? 0 : 1);
      }
      await page.close();
    });
  }

test("plain text in React: the toggle by keyboard shows every line (#242)", async ({ browser }) => {
  const page = await browser.newPage(PHONE);
  await open(page);
  for (const id of ["plain-fragment", "plain-nested", "toolbar-plain"]) {
    const s = section(page, id);
    const h1 = s.locator("h1");
    expect(await lines(h1), id).toBe(2);
    await toggleOf(s).focus();
    await page.keyboard.press("Enter");
    await expect(toggleOf(s)).toHaveAttribute("aria-expanded", "true");
    expect((await h1.boundingBox())!.height).toBeGreaterThan(90);
    expect(await h1.evaluate(bleed)).toBeLessThanOrEqual(1);
    await page.keyboard.press("Enter");
    expect(await lines(h1), id).toBe(2);
  }
  await page.close();
});

test("SubpageToolbar: a title that is not plain text is drawn as passed, in v1.4.0's box (#242)", async ({ browser }) => {
  const page = await browser.newPage(PHONE);
  await open(page);
  for (const [id, html] of [
    ["toolbar-node", /^<h1>Tự viết<\/h1>$/],
    ["toolbar-title", /^<span class="text-strong">ẪỔ hợp đồng.*chậm trễ<\/span>$/],
  ] as const) {
    const box = section(page, id).locator("[data-semi=SubpageToolbar] > :first-child");
    expect(await box.getAttribute("class")).toBe("min-w-0 max-w-full shrink *:!mb-0");
    expect(await box.innerHTML()).toMatch(html);
    await expect(toggleOf(section(page, id))).toHaveCount(0);
  }
  await page.close();
});

test("SubpageToolbar: an expanded title never takes more than 40% of the screen, and scrolls by keyboard (#242)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 420 }, isMobile: true, hasTouch: true });
  await open(page);
  const s = section(page, "toolbar-long");
  const h1 = s.locator("h1");
  await expect(h1).not.toHaveAttribute("tabindex");
  await toggleOf(s).click();
  expect((await h1.boundingBox())!.height).toBeLessThanOrEqual(0.4 * 420 + 1);
  await h1.focus();
  await page.keyboard.press("End");
  await expect.poll(() => h1.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.close();
});

test("the toggle depends on the width only: the same going down and up (#242)", async ({ page }) => {
  test.setTimeout(90_000); // about 100 resizes: close to the default 30s
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const widths = [1440, ...Array.from({ length: 48 }, (_, i) => 780 - i * 8)];
  const at = async (w: number) => {
    await page.setViewportSize({ width: w, height: 900 });
    return page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return [...document.querySelectorAll("[data-title-toggle]")].map((b) => b.closest<HTMLElement>("[data-t]")!.dataset.t!).join();
    });
  };
  const seen: string[] = [];
  for (const w of widths) seen.push(await at(w));
  expect(seen[0]).not.toContain("title-long");
  expect(seen.at(-1)).toContain("title-long");
  const up: string[] = [];
  for (const w of [...widths].reverse()) up.unshift(await at(w));
  expect(widths.filter((_, i) => seen[i] !== up[i])).toEqual([]);
  // measuring again keeps the toggle's focus, and settles: nothing is measured while nothing changes
  await page.setViewportSize({ width: 500, height: 900 });
  const toggle = toggleOf(section(page, "title-long"));
  await toggle.focus();
  await page.setViewportSize({ width: 490, height: 900 });
  const changes = await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    let n = 0;
    new MutationObserver((m) => (n += m.length)).observe(document.querySelector("main")!, { subtree: true, childList: true, attributes: true });
    for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
    return n;
  });
  expect(changes).toBe(0);
  await expect(toggle).toBeFocused();
});

for (const [kind, opener] of [
  ["drawer", "Mở ngăn"],
  ["detail", "Mở chi tiết"],
] as const)
  test(`${kind}: a long title has the toggle, expands by keyboard, a short one has none, a new one closes it (#242)`, async ({ browser }) => {
    // a phone's record has its title large and whole, no toggle (113u): the overlay's is from md
    const page = await browser.newPage(kind === "detail" ? { ...PHONE, viewport: { width: 820, height: 1180 } } : PHONE);
    await page.goto(`${URL}/overlays`);
    const dialog = page.getByRole("dialog");
    await expect(async () => {
      await page.getByRole("button", { name: opener }).click({ timeout: 500 });
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    const h2 = dialog.locator("h2").first();
    const set = (k: string) => dialog.getByRole("button", { name: `title ${k}`, exact: true }).click();
    const toggle = toggleOf(dialog);
    await expect(toggle).toHaveCount(0);
    const one = (await h2.boundingBox())!.height;
    if (kind === "detail") {
      // a record's title is whole at rest, however long, with no toggle (C-180, the panel's header; detail-title.spec.ts)
      for (const k of ["long", "node"]) {
        await set(k);
        await expect(toggle).toHaveCount(0);
        expect(await h2.evaluate((el) => [getComputedStyle(el).webkitLineClamp, el.scrollHeight - el.clientHeight <= 1])).toEqual(["none", true]);
        expect((await h2.boundingBox())!.height).toBeGreaterThan(one + 1);
      }
      await set("short");
      expect((await h2.boundingBox())!.height).toBeCloseTo(one, 0);
      await page.close();
      return;
    }
    for (const k of ["long", "node"]) {
      await set(k);
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      const cut = (await h2.boundingBox())!.height;
      expect(cut).toBeLessThanOrEqual(3 * one + 1);
      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(toggle).toBeFocused();
      expect((await h2.boundingBox())!.height).toBeGreaterThan(cut + 1);
      await page.keyboard.press("Space");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect((await h2.boundingBox())!.height).toBeCloseTo(cut, 0);
    }
    await set("node-short");
    await expect(toggle).toHaveCount(0);
    await set("long");
    await toggle.click();
    await set("short");
    await expect(toggle).toHaveCount(0);
    expect((await h2.boundingBox())!.height).toBeCloseTo(one, 0);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.close();
  });

test("a resize adds and removes the toggle; a reading title has none and shows every line (#242)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const s = section(page, "title-long");
  await expect(toggleOf(s)).toHaveCount(0);
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(toggleOf(s)).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(toggleOf(s)).toHaveCount(0);
  await expect(toggleOf(section(page, "reading-long"))).toHaveCount(0);
});

for (const size of ["legacy", ""])
  test(`axe with clamped and expanded titles · ${size || "unset"} (#242)`, async ({ browser }) => {
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    await open(page, size);
    for (const id of LONGS.slice(0, 3)) await toggleOf(section(page, id)).click();
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await context.close();
  });
