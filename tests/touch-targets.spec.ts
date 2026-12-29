// 1.12.0: touch sizes and the 44px targets apply below 640px only; from 640px a touch screen is drawn as with a mouse.
// #186: on a touch phone (pointer: coarse, below sm) every icon-only button and every small dismiss / remove / clear
// control has a hit area of at least 44 × 44px: the element itself (BTN_HIT, dense rows) or its ::before (HIT_AREA,
// isolated controls). With a mouse the drawn size stays (owner direction C-014).
import { expect, test } from "@playwright/test";
import type { Browser, Locator, Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { gotoQuiet } from "./quiet";

/** The hit box of a control: its own box, or its absolutely positioned ::before when that is larger (sized from the
 *  pseudo-element's computed size around the control's centre). It is then proven with elementFromPoint 2px inside each
 *  edge: a tap there must land on the control itself (a pseudo-element hit reports its host), not on a neighbour. */
async function hitBox(el: Locator) {
  await el.evaluate((node) => node.scrollIntoView({ block: "center", inline: "center" }));
  return el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const b = getComputedStyle(node, "::before");
    const pseudo = b.content !== "none" && b.position === "absolute";
    const w = Math.max(r.width, pseudo ? parseFloat(b.width) || 0 : 0);
    const h = Math.max(r.height, pseudo ? parseFloat(b.height) || 0 : 0);
    const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
    const edges = [[cx - w / 2 + 2, cy], [cx + w / 2 - 2, cy], [cx, cy - h / 2 + 2], [cx, cy + h / 2 - 2]];
    const lands = edges.every(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return !!hit && (hit === node || node.contains(hit));
    });
    return { x: cx - w / 2, y: cy - h / 2, w, h, lands, drawn: [Math.round(r.width), Math.round(r.height)] };
  });
}

/** Waits until React has adopted the page, so a hydration pass does not swap the nodes under the test. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}

/** A touch device shows no check column until a 500ms long press on a row starts the selection (C-171). */
async function startSelection(page: Page, table: string) {
  const row = page.locator(`main ${table} tbody tr`).first();
  await row.scrollIntoViewIfNeeded();
  const b = (await row.locator("td").nth(1).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(row.getByRole("checkbox")).toBeChecked();
}

// [doc page, locator inside main, name, drawn size with a mouse]
const CONTROLS: [string, string, string, [number, number]][] = [
  ["subpage-toolbar", '[data-example="subpage-toolbar/refresh"] button[aria-label="Làm mới"]', "icon-only Button (BTN_ICON)", [34, 34]],
  ["subpage-toolbar", '[data-example="subpage-toolbar/list-page"] button[aria-label="Thêm máy in"]', "SubpageToolbar add CTA", [34, 34]],
  ["menu", 'button[aria-label="Thao tác máy in"]', "Menu trigger", [34, 34]],
  ["app-header", 'button[aria-label="Trợ lý AI"]', "AppHeader icon button", [34, 34]],
  ["ai-chat", '[data-example="ai-chat/workspace"] button[aria-label="Đóng"]', "AiChat close (MODAL_CLOSE)", [34, 34]],
  ["card-actions", '[data-example="card-actions/grid"] button[aria-label^="Thao tác với"] >> visible=true', "CardActions trigger", [34, 34]],
  ["view-switch", 'button[aria-label="Lưới"]', "ViewSwitch item", [34, 34]],
  ["pagination", 'button[aria-label="Trang sau"]', "Pagination button", [34, 34]],
  ["calendar", '[data-example="calendar/single"] button[aria-label="Tháng sau"]', "Calendar month nav", [34, 34]],
  ["guided-empty-state", 'button[aria-label="Bước sau"]', "GuidedEmptyState step nav", [34, 34]],
  ["alert", 'button[aria-label="Bỏ qua"]', "Alert dismiss", [24, 24]],
  ["multi-combobox", '[data-example="multi-combobox/basic"] button[aria-label^="Bỏ chọn"]', "MultiCombobox chip remove", [24, 24]],
  ["combobox", '[data-example="combobox/basic"] button[aria-hidden="true"]', "CustomCombobox chevron", [22, 22]],
  ["side-panel", 'button[aria-label="Thu gọn bảng cài đặt"]', "SidePanel collapse", [28, 28]],
];

test("touch phone 390x844: icon-only buttons and small dismiss / remove controls have a 44 × 44 hit area (#186)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let at = "";
  for (const [doc, sel, name] of CONTROLS) {
    if (doc !== at) {
      await page.goto(`/components/${doc}/`);
      await hydrated(page);
      at = doc;
    }
    const box = await hitBox(page.locator("main").locator(sel).first());
    expect.soft(Math.min(box.w, box.h), name).toBeGreaterThanOrEqual(44);
    expect.soft(box.lands, `${name}: a tap near each edge of the 44px box lands on it`).toBe(true);
  }
  // Carousel dots: the dot stays 6px high, its hit area is 44
  await page.goto("/components/carousel/");
  await hydrated(page);
  const dot = await hitBox(page.locator("main").getByRole("button", { name: /2$/ }).filter({ hasNotText: /./ }).last());
  expect(await page.locator("main").getByRole("button", { name: /2$/ }).filter({ hasNotText: /./ }).last().locator("span").evaluate((s) => s.getBoundingClientRect().height)).toBe(6);
  expect(Math.min(dot.w, dot.h)).toBeGreaterThanOrEqual(44);
  expect(dot.lands).toBe(true);
  await page.close();
});

/** Drawn size, hit box and whether edge taps land, of every visible match. */
async function boxes(all: Locator) {
  const out: { drawn: number[]; w: number; h: number; lands: boolean }[] = [];
  for (let i = 0; i < (await all.count()); i++) {
    if (!(await all.nth(i).isVisible())) continue;
    const { drawn, w, h, lands } = await hitBox(all.nth(i));
    out.push({ drawn, w, h, lands });
  }
  return out;
}

for (const size of ["dense", "standard"]) {
  test(`text size ${size}: at 390 touch the same controls have a 44 × 44 hit area (#249)`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    let at = "";
    for (const [doc, sel, name] of CONTROLS) {
      if (doc !== at) {
        await page.goto(`/components/${(at = doc)}/`);
        await hydrated(page);
        await page.evaluate((s) => document.documentElement.setAttribute("data-text-size", s), size);
      }
      const el = page.locator("main").locator(sel).first();
      if (!(await el.isVisible())) continue; // not a phone control
      const box = await hitBox(el);
      expect.soft(Math.min(box.w, box.h), name).toBeGreaterThanOrEqual(43.5);
      expect.soft(box.lands, `${name}: a tap near each edge lands on it`).toBe(true);
    }
    await page.close();
  });

  for (const [width, height] of [[820, 1180], [1180, 820]])
    test(`text size ${size}: at ${width} touch the same controls, the shell's nav and crumbs are those of a mouse (#249, 1.12.0)`, async ({ browser }) => {
      const read = async (touch: boolean) => {
        const page = await browser.newPage({ viewport: { width, height }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
        const out: Record<string, Awaited<ReturnType<typeof boxes>>> = {};
        let at = "";
        const open = async (path: string) => {
          // hydrated and fonts loaded, not networkidle: that waits 500ms of quiet on each of 13 pages, twice, which on a
          // CI runner took the test to its 30s limit
          await page.goto(path);
          await hydrated(page);
          await page.evaluate((s) => document.fonts.ready.then(() => document.documentElement.setAttribute("data-text-size", s)), size);
        };
        for (const [doc, sel, name] of CONTROLS) {
          if (doc !== at) await open(`/components/${(at = doc)}/`);
          out[name] = await boxes(page.locator("main").locator(sel).first());
        }
        // the shell: the brand, every nav row, tool and crumb (the rail at 820, the full nav at 1180)
        await open("/demo/app-shell/");
        const rows = page.locator("[data-semi-nav-panel], nav:has(ol), header").locator("a:visible, button:visible");
        await expect(rows.nth(5)).toBeVisible();
        out.shell = await boxes(rows);
        await page.close();
        return out;
      };
      const [touch, mouse] = [await read(true), await read(false)];
      for (const [name, got] of Object.entries(touch)) {
        expect.soft(got, `${width} ${name}`).toEqual(mouse[name]);
        for (const [i, b] of got.entries()) expect.soft(b.lands, `${width} ${name} ${i}: a tap near each edge lands on it`).toBe(true);
        // (the CustomCombobox chevron is an aria-hidden duplicate of its input, 22px with a mouse too)
        if (name !== "shell") for (const b of got) expect.soft(Math.min(b.w, b.h), `${width} ${name}`).toBeGreaterThanOrEqual(name === "CustomCombobox chevron" ? 22 : 23.9);
      }
    });
}

/** tests/prerender-app/app/text-size under a text size and a density, on touch. */
async function textSizePage(page: Page, size: string, density = "") {
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/text-size`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(([s, d]) => {
    document.documentElement.setAttribute("data-text-size", s);
    if (d) document.documentElement.setAttribute("data-density", d);
  }, [size, density]);
}

for (const size of ["dense", "standard"]) {
  test(`text size ${size}: at 1180 touch a control in a nav row's right slot keeps its own taps, the row keeps the rest (#249)`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true });
    await textSizePage(page, size);
    await page.getByRole("button", { name: "Mở rộng menu" }).tap(); // a rail by default at this width
    await page.waitForTimeout(400); // the width transition
    for (const [i, name] of ["Pin link", "Pin button"].entries()) {
      const pin = page.getByRole("button", { name, exact: true });
      const b = (await pin.boundingBox())!;
      for (const [x, y] of [[b.x + b.width / 2, b.y + b.height / 2], [b.x + 2, b.y + 2], [b.x + b.width - 2, b.y + b.height - 2]]) await page.touchscreen.tap(x, y);
      await expect(page.getByTestId("pins")).toHaveText(String((i + 1) * 3));
    }
    expect(new URL(page.url()).search, "no tap on a control navigated").toBe("");
    // the row itself: a tap near its top and bottom edge, left of the control
    const row = page.getByRole("link", { name: /Link row/ });
    const r = (await row.boundingBox())!;
    expect(r.height).toBeGreaterThanOrEqual(23.9); // a desktop row from 640px (1.12.0)
    for (const y of [r.y + 2, r.y + r.height - 2])
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)!.closest("a")?.getAttribute("href"), [r.x + r.width / 2, y])).toBe("/text-size?to=link");
    await page.touchscreen.tap(r.x + 20, r.y + 2);
    await expect(page).toHaveURL(/to=link/);
    await page.close();
  });

  test(`text size ${size}: the open shell drawer and phone site menu have 44px rows, the mega menu on a tablet the rows of a mouse, also in compact (#249)`, async ({ browser }) => {
    for (const density of ["", "compact"]) {
      const all = async (rows: Locator, name: string, min: number) => {
        await expect(rows.first()).toBeVisible();
        await rows.page().waitForTimeout(350); // the panel's own entrance
        const n = await rows.count();
        expect(n, name).toBeGreaterThanOrEqual(min);
        for (let i = 0; i < n; i++) {
          const b = (await rows.nth(i).boundingBox())!;
          const what = `${name} ${density || "regular"}: ${(await rows.nth(i).getAttribute("aria-label")) ?? (await rows.nth(i).innerText())}`;
          expect.soft(Math.min(b.width, b.height), what).toBeGreaterThanOrEqual(43.9);
        }
      };
      for (const [width, height] of [[820, 1180], [1180, 820]]) {
        const heights = async (touch: boolean) => {
          const page = await browser.newPage({ viewport: { width, height }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
          await textSizePage(page, size, density);
          await page.locator("[data-semi-nav-panel]").getByRole("button", { name: "Catalog" }).click();
          const rows = page.getByRole("dialog", { name: "Catalog" }).getByRole("link");
          await expect(rows.first()).toBeVisible();
          await page.waitForTimeout(350);
          const out = await rows.evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
          await page.close();
          return out;
        };
        const touch = await heights(true);
        expect(touch.length, `mega menu ${width}`).toBeGreaterThanOrEqual(4);
        expect.soft(touch, `mega menu ${width} ${density || "regular"}`).toEqual(await heights(false));
        for (const h of touch) expect.soft(h, `mega menu ${width}`).toBeGreaterThanOrEqual(24);
      }
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await textSizePage(page, size, density);
      await page.getByRole("main").getByRole("button", { name: "Site" }).tap();
      await all(page.getByRole("dialog", { name: "Site" }).getByRole("link"), "site menu", 2);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await all(page.getByRole("button", { name: "Mở menu" }), "menu button", 1);
      await page.getByRole("button", { name: "Mở menu" }).tap();
      await all(page.getByRole("dialog").locator("a:visible, button:visible"), "drawer", 8); // with the collapsible "More"
      await page.getByRole("dialog").getByRole("button", { name: /Catalog/ }).tap();
      await all(page.getByRole("dialog").locator("a:visible, button:visible"), "drawer level", 5);
      await page.close();
    }
  });
}

for (const [width, height] of [[390, 844], [1180, 820]])
  test(`text size dense: at ${width} an open toast and detail overlay, and the carousel dots, are 44px on a phone and 24px or more from 640px, also in compact (#249)`, async ({ browser }) => {
    for (const density of ["", "compact"]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
      const open = async (doc: string) => {
        await page.goto(`/components/${doc}/`);
        await hydrated(page);
        await page.waitForLoadState("networkidle");
        await page.evaluate((d) => {
          document.documentElement.setAttribute("data-text-size", "dense");
          if (d) document.documentElement.setAttribute("data-density", d);
        }, density);
      };
      const check = async (rows: Locator, name: string, min: number) => {
        await expect(rows.first()).toBeVisible();
        await page.waitForTimeout(350);
        expect(await rows.count(), name).toBeGreaterThanOrEqual(min);
        for (let i = 0; i < (await rows.count()); i++) {
          const b = (await rows.nth(i).boundingBox())!;
          expect.soft(Math.min(b.width, b.height), `${width} ${density || "regular"} ${name} ${i}`).toBeGreaterThanOrEqual(width < 640 ? 43.9 : density ? 21.5 : 23.9); // compact: 24px x 0.9
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
      };
      await open("toast");
      await page.locator('[data-example="toast/tones"] [data-density-view] button').first().tap();
      const toast = page.locator('[data-semi="ToastHost.Toast"]').last();
      await check(toast.locator("button"), "toast", 2);
      await open("detail-overlay");
      await page.locator("[data-example] [data-density-view] [data-semi] button, [data-example] [data-density-view] button").first().tap();
      await check(page.getByRole("dialog").locator("[data-detail-header] button:visible"), "detail overlay", 3);
      await open("carousel");
      await check(page.locator("main").getByRole("button", { name: /2$/ }).filter({ hasNotText: /./ }), "carousel dots", 1);
      await page.close();
    }
  });

for (const [width, height] of [[390, 844], [820, 1180], [1180, 820]])
  test(`text size dense: at ${width} the number pad's keys and close, SearchPill's clear and the chat's jump button are 44px on a phone, desktop sized from 640px, also in compact and with nothing set; under the opt-out as on v1.4.0 (#249, #287)`, async ({ browser }) => {
    // "": nothing set, dense since #287; "legacy": the opt-out, as on v1.4.0
    for (const [size, density] of [["dense", ""], ["dense", "compact"], ["", ""], ["legacy", ""]]) {
      const sized = size !== "legacy";
      const big = sized && width < 640; // 44px; from 640px the desktop sizes (1.12.0)
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
      const where = `${width} ${size || "unset"} ${density}`;
      const open = async (doc: string) => {
        await page.goto(`/components/${doc}/`);
        await hydrated(page);
        await page.waitForLoadState("networkidle");
        await page.evaluate(([s, d]) => {
          if (s) document.documentElement.setAttribute("data-text-size", s);
          if (d) document.documentElement.setAttribute("data-density", d);
        }, [size, density]);
      };
      await open("number-input");
      const pad = page.getByRole("dialog");
      await expect(async () => {
        await page.locator('[data-example="number-input/basic"] input').first().tap();
        await expect(pad).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 10_000 });
      const sizes = await pad.locator("button").evaluateAll((els) => els.map((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]));
      expect(sizes).toHaveLength(22); // close, 4 + 16 keys, confirm
      await expect(pad.getByRole("button", { name: "Xoá", exact: true })).toBeVisible(); // the ⌫ key has a name
      if (sized) for (const [i, [w, h]] of sizes.entries()) expect.soft(Math.min(w, h), `${where} pad ${i}`).toBeGreaterThanOrEqual(big ? 44 : density ? 28.7 : 32);
      else expect.soft([sizes[0], sizes[1][1]], where).toEqual([[34, 34], width < 640 ? 48 : 56]);

      await open("search-pill");
      const pill = page.locator('[data-semi="SearchPill"]').first();
      await pill.locator("input").fill("abc");
      const clear = pill.locator("button").first();
      const box = await hitBox(clear);
      const drawn = density ? 28 : 34; // w-control h-control: the control size tier (#383), compact is small
      expect.soft(box.drawn, where).toEqual(big ? [44, 44] : [drawn, drawn]);
      expect.soft(Math.min(box.w, box.h), `${where} clear`).toBeGreaterThanOrEqual(big ? 43.9 : density ? 28 : 32);
      expect.soft(box.lands, `${where} clear`).toBe(true);

      await open("chat-messages");
      const log = page.getByRole("log").first();
      await log.evaluate((el) => {
        el.style.maxHeight = "60px"; // whatever the example shows, it scrolls
        el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(100);
      await log.evaluate((el) => (el.scrollTop = 0));
      const jump = page.getByRole("button", { name: "Xuống tin nhắn mới nhất" }).first();
      await expect(jump).toBeVisible();
      const j = await jump.evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
      if (big) expect.soft(Math.min(...j), `${where} jump`).toBeGreaterThanOrEqual(44);
      else expect.soft(j, where).toEqual(density ? [28, 28] : [34, 34]);
      await page.close();
    }
  });

{
  const open = async (browser: Browser, width: number, height: number, path: string, size: string) => {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await gotoQuiet(page, path); // one of these pages has an iframe
    await hydrated(page);
    await page.evaluate((s) => s && document.documentElement.setAttribute("data-text-size", s), size);
    await page.waitForTimeout(200);
    return page;
  };
  const cut = async (l: Locator) => {
    expect(await l.count()).toBeGreaterThan(0);
    return l.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3).map((el) => el.textContent));
  };
  for (const size of ["dense", "standard"])
    test(`text size ${size}: labels are not cut on touch, the filter row stays inside the page (#249)`, async ({ browser }) => {
      let page = await open(browser, 390, 844, "/components/kpi-card/", size);
      expect(await cut(page.locator('main [data-semi="KpiCard"] .break-words'))).toEqual([]);
      await page.close();
      page = await open(browser, 390, 844, "/components/workspace-layout/", size);
      expect(await cut(page.locator('main [data-semi="WorkspaceHeader"] .break-words'))).toEqual([]);
      await page.close();
      page = await open(browser, 1180, 820, "/components/button/", size);
      expect(await cut(page.locator("[data-semi-nav-panel] .truncate"))).toEqual([]);
      await page.close();
      // the filter row of a list page: nothing leaves the page on the right (element rects)
      page = await open(browser, 820, 1180, "/components/list-page/", size);
      const spill = await page.locator('main [data-semi="FilterChipRow"]').first().evaluate((row) => Math.max(...[...row.children].map((c) => c.getBoundingClientRect().right)) - row.getBoundingClientRect().right);
      expect(spill).toBeLessThanOrEqual(0.5);
      await page.close();
    });
  for (const size of ["legacy", "", "dense", "standard"])
    test(`text size ${size || "unset"}: the detail header with a long counter stays one row at 820 (#249)`, async ({ browser }) => {
      const page = await open(browser, 820, 1180, "/components/detail-overlay/", size);
      await page.locator("[data-example] [data-density-view] button").first().tap();
      const header = page.getByRole("dialog").locator("[data-detail-header]");
      await expect(header).toBeVisible();
      // copy link, ‹ ›, and the counter of a long result set
      expect(await header.locator("[data-detail-nav] button").count()).toBe(3);
      await header.locator("[data-detail-nav] span[aria-hidden]").first().evaluate((el) => (el.textContent = "100 / 1280"));
      expect(await header.evaluate((el) => (el as HTMLElement).offsetHeight), size || "unset").toBe(56);
      await page.close();
    });
}

/** tests/prerender-app/app/text-fit under a text size (or none) and a density. */
async function textFitPage(page: Page, size: string, density = "") {
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/text-fit`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(([s, d]) => {
    if (s) document.documentElement.setAttribute("data-text-size", s);
    if (d) document.documentElement.setAttribute("data-density", d);
  }, [size, density]);
}

// component: its wrapping labels, the row that holds each, and how many of them wrap here. 1.12.0: all but FileTree and
// PhoneFilterBar wrap in full at every width; those two take a second line below 640px only.
const SECOND_LINES: [string, string, string, number, boolean?][] = [
  ["FileTree", '[role="treeitem"]:nth-child(2) .semi-marks', '[role="treeitem"]', 1, true],
  ["PhoneFilterBar", "button .semi-marks", "[data-semi=PhoneFilterBar]", 1, true],
  ["Item", ".break-words", "[data-semi=Item]", 2],
  ["MediaCard", ".break-words", "[data-semi=MediaCard]", 2],
  ["FileDrop", "li .break-all", "li", 1],
  ["ToolCall", "button .break-words", "button", 1],
  ["TaskList", "h3", "section", 1],
  ["KpiCard", ".break-words", "[data-semi=KpiCard]", 2],
  ["WorkspaceHeader", ".break-words", "[data-semi=WorkspaceHeader]", 2],
];
test("text size: the second line of a label is not cut and fits its row, which covers no neighbour (#249)", async ({ browser }) => {
  for (const [width, height] of [[390, 844], [820, 1180], [1180, 820]])
    for (const size of ["dense", "standard"])
      for (const density of ["", "compact"]) {
        const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
        await textFitPage(page, size, density);
        for (const [name, label, row, n, phoneOnly] of SECOND_LINES) {
          if (phoneOnly && width >= 640) continue;
          const got = await page.locator(`[data-fit="${name}"]`).evaluate(
            (root, [label, row]) =>
              [...root.querySelectorAll<HTMLElement>(label)].map((el) => {
                const s = getComputedStyle(el);
                const box = el.getBoundingClientRect();
                const r = el.closest(row)!.getBoundingClientRect();
                const before = el.closest(row)!.previousElementSibling?.getBoundingClientRect();
                return { text: el.textContent, lines: Math.round((box.height - parseFloat(s.paddingTop)) / parseFloat(s.lineHeight)), over: el.scrollHeight - el.clientHeight, top: box.top - r.top, bottom: r.bottom - box.bottom, gap: before ? r.top - before.bottom : 0 };
              }),
            [label, row],
          );
          const where = `${width} ${size} ${density} ${name}`;
          expect.soft(got.filter((g) => g.lines >= 2).length, `${where} two lines: ${JSON.stringify(got)}`).toBeGreaterThanOrEqual(name === "KpiCard" && density && width >= 640 ? n - 1 : n); // compact desktop type: its sub line fits
          for (const g of got) {
            expect.soft(g.over, `${where} cut: ${JSON.stringify(g)}`).toBeLessThanOrEqual(1);
            // the box with the room for its marks; WorkspaceHeader's title is the row's own first line, its marks hang 0.12em above
            expect.soft(Math.min(name === "WorkspaceHeader" ? 0 : g.top, g.bottom, g.gap), `${where} in its row: ${JSON.stringify(g)}`).toBeGreaterThanOrEqual(-0.5);
          }
        }
        await page.close();
      }
});

test("text size: the phone filter bar holds two lines with a stacked capital, also with nothing set; under the opt-out it is 44px, and a file row 28px (#249)", async ({ browser }) => {
  for (const size of ["legacy", "", "dense", "standard"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await textFitPage(page, size);
    const bar = page.locator('[data-fit="PhoneFilterBar"] [data-semi=PhoneFilterBar]');
    const h = await bar.evaluate((el) => el.getBoundingClientRect().height);
    const rows = await page.locator("[data-semi=FileTree] li").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    if (size === "legacy") {
      expect(h).toBe(44);
      expect(rows).toEqual([28, 28, 28]);
    } else {
      expect(h).toBeGreaterThanOrEqual(44);
      // the first line's marks, 0.12em above the text, are inside the clipping bar
      const room = await bar.locator("button .semi-marks").first().evaluate((el) => el.getBoundingClientRect().top - el.closest("[data-semi]")!.getBoundingClientRect().top);
      expect(room).toBeGreaterThanOrEqual(0);
      expect(rows[0]).toBe(44);
      expect(rows[1]).toBeGreaterThan(44);
    }
    await page.close();
  }
});

test("text size: the count of a phone selection bar takes a second line instead of being cut, in the same 44px (#249)", async ({ browser }) => {
  for (const size of ["legacy", "", "dense", "standard"])
    for (const density of ["", "compact"]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await textFitPage(page, size, density);
      const bar = page.locator('[data-fit="Selection"] [data-semi=PhoneFilterBar]');
      const got = await bar.locator("[role=status]").evaluate((el) => {
        const s = getComputedStyle(el);
        return { text: el.textContent, cut: Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight), lines: Math.round((el.getBoundingClientRect().height - parseFloat(s.paddingTop)) / parseFloat(s.lineHeight)), row: el.parentElement!.getBoundingClientRect().height };
      });
      const where = `${size || "unset"} ${density} ${JSON.stringify(got)}`;
      expect(got.text, where).toContain("2");
      const sized = size !== "legacy";
      expect(got.lines, where).toBe(sized ? 2 : 1);
      if (sized) expect(got.cut, where).toBeLessThanOrEqual(1);
      if (sized || !density) expect(got.row, where).toBe(44);
      await page.close();
    }
});

test("text size: the filter row keeps its divider while the right group is beside the chips and drops it, without an indent, when the group wraps (#249)", async ({ browser }) => {
  for (const size of ["legacy", "", "dense", "standard"]) {
    for (const [viewport, width, wraps] of [[390, 300, size !== "legacy"], [1180, 900, false]] as const) {
      // the right group wraps below 640px only (1.12.0)
      const page = await browser.newPage({ viewport: { width: viewport, height: 820 }, isMobile: true, hasTouch: true });
      await textFitPage(page, size);
      const row = page.locator(`[data-row="${width}"] [data-semi=FilterChipRow]`);
      const group = row.locator("> :last-child");
      await expect(group).toHaveCount(1);
      if (wraps) await expect(group).toHaveAttribute("data-wrapped", "");
      else await expect(group).not.toHaveAttribute("data-wrapped");
      const got = await group.evaluate((el) => {
        const s = getComputedStyle(el);
        return { line: s.borderLeftColor !== "rgba(0, 0, 0, 0)" && parseFloat(s.borderLeftWidth) === 1, pad: s.paddingLeft, start: el.firstElementChild!.getBoundingClientRect().left - el.parentElement!.getBoundingClientRect().left };
      });
      expect(got.line, `${size} ${width}`).toBe(!wraps);
      if (wraps) expect(Math.abs(got.start), `${size} ${width}`).toBeLessThanOrEqual(1);
      else expect(got.pad).toBe("8px");
      await page.close();
    }
  }
});

test("text size: in the rail the labels stay hidden and the main action has no padding (#249)", async ({ browser }) => {
  for (const size of ["legacy", "", "dense", "standard"]) {
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true });
    await textSizePage(page, size);
    const nav = page.locator("[data-semi-nav-panel]");
    expect(await nav.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(120);
    const labels = await nav.locator("span.truncate:visible").evaluateAll((els) => els.filter((el) => getComputedStyle(el).position === "absolute").map((el) => [el.textContent, getComputedStyle(el).whiteSpace, getComputedStyle(el).display, (el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]));
    expect(labels.length).toBeGreaterThanOrEqual(4);
    for (const l of labels) expect.soft(l.slice(1), `${size} ${l[0]}`).toEqual(["nowrap", "block", 1, 1]);
    const main = nav.getByRole("button", { name: "Create" });
    expect(await main.evaluate((el) => [getComputedStyle(el).paddingLeft, getComputedStyle(el).paddingRight]), size).toEqual(["0px", "0px"]);
    await page.close();
  }
});

test("text size dense: the dots of a 12-slide carousel stay inside it and keep 44px at 390 and 320 touch (#249)", async ({ browser }) => {
  for (const width of [390, 320])
    for (const density of ["", "compact"]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      await textSizePage(page, "dense", density);
      const res = await page.locator('[data-semi="Carousel"]').evaluate((el) => {
        const box = el.getBoundingClientRect();
        const dots = [...el.querySelectorAll("button")].filter((b) => b.className.includes("group/dot")).map((b) => b.getBoundingClientRect());
        return { box: [box.left, box.right], left: Math.min(...dots.map((d) => d.left)), right: Math.max(...dots.map((d) => d.right)), min: Math.min(...dots.map((d) => Math.min(d.width, d.height))), n: dots.length };
      });
      const where = `${width} ${density || "regular"}`;
      expect(res.n, where).toBe(12);
      expect(res.box[0], where).toBeGreaterThanOrEqual(0);
      expect(res.box[1], where).toBeLessThanOrEqual(width);
      expect(res.left, where).toBeGreaterThanOrEqual(res.box[0] - 0.5);
      expect(res.right, where).toBeLessThanOrEqual(res.box[1] + 0.5);
      expect(res.min, where).toBeGreaterThanOrEqual(43.9);
      await page.close();
    }
});

test("the opt-out: the same surfaces keep their v1.4.0 heights on touch (#249, #287)", async ({ browser }) => {
  const heights = async (rows: Locator) => {
    await expect(rows.first()).toBeVisible();
    await rows.page().waitForTimeout(350);
    return rows.evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
  };
  const at = async (width: number, height: number) => {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/text-size`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "legacy"));
    return page;
  };
  const tablet = await at(1180, 820);
  await tablet.locator("[data-semi-nav-panel]").getByRole("button", { name: "Catalog" }).tap();
  expect(await heights(tablet.getByRole("dialog", { name: "Catalog" }).getByRole("link"))).toEqual([38, 56, 38, 30]);
  await tablet.close();
  const phone = await at(390, 844);
  await phone.getByRole("main").getByRole("button", { name: "Site" }).tap();
  expect(await heights(phone.getByRole("dialog", { name: "Site" }).getByRole("link"))).toEqual([38, 38]);
  await phone.keyboard.press("Escape");
  await phone.getByRole("button", { name: "Mở menu" }).tap();
  expect(await heights(phone.getByRole("dialog").getByRole("button", { name: "More" }))).toEqual([34]);
  await phone.close();
});

test("touch phone: Pagination and ViewSwitch grow instead, on one row, and adjacent hit areas do not overlap (#186)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  for (const [doc, group] of [["pagination", "main nav[aria-label]"], ["view-switch", 'main [role="group"]']]) {
    await page.goto(`/components/${doc}/`);
    await hydrated(page);
    const buttons = page.locator(group).first().locator("button >> visible=true");
    const boxes = [];
    for (let i = 0; i < (await buttons.count()); i++) boxes.push(await hitBox(buttons.nth(i)));
    expect(boxes.length).toBeGreaterThan(2);
    expect(new Set(boxes.map((b) => Math.round(b.y))).size, `${doc}: one row`).toBe(1);
    for (const [i, b] of boxes.entries()) {
      expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
      if (i) expect(b.x, `${doc}: no overlap`).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].w - 0.5);
    }
  }
  await page.close();
});

test("touch phone: Pagination renders one list (first · current · last), steps by keyboard and fits 320px (#186)", async ({ browser, request }) => {
  // server HTML: one list, the full window (the phone window is chosen after mount)
  const doc = await (await request.get("/components/pagination/")).text();
  const html = doc.split('data-example="').find((part) => part.startsWith("pagination/basic"))!; // the first example only
  expect(html.split('aria-label="Trang 1"').length - 1).toBe(1);
  const page = await browser.newPage({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true });
  await page.goto("/components/pagination/");
  await hydrated(page);
  const nav = page.locator('[data-example="pagination/basic"] nav');
  await expect(nav.getByRole("button")).toHaveText(["", "1", "3", "12", ""]);
  expect(await nav.locator('button[aria-label="Trang 1"]').count()).toBe(1); // no hidden duplicate
  // one row, inside the padded example card
  const fit = await nav.evaluate((n) => {
    const card = n.closest("[data-example]")!.querySelector(":scope > div:last-child") ?? n.parentElement!;
    const [nr, cr] = [n.getBoundingClientRect(), card.getBoundingClientRect()];
    const rows = new Set([...n.querySelectorAll("button")].map((b) => Math.round(b.getBoundingClientRect().y))).size;
    return { rows, inside: nr.left >= cr.left - 0.5 && nr.right <= cr.right + 0.5, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  expect(fit).toEqual({ rows: 1, inside: true, overflow: 0 });
  // keyboard: Enter on "Trang sau" steps the page; focus stays on it; Tab walks the condensed list
  const next = nav.getByRole("button", { name: "Trang sau" });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(nav.locator('[aria-current="page"]')).toHaveText("4");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(nav.locator('[aria-current="page"]')).toHaveText("5");
  await expect(nav.getByRole("button")).toHaveText(["", "1", "5", "12", ""]);
  await nav.getByRole("button", { name: "Trang 1", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("button", { name: "Trang 5", exact: true })).toBeFocused();
  await page.keyboard.press("Enter"); // the current page: nothing changes
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(nav.locator('[aria-current="page"]')).toHaveText("1");
  await page.close();
});

test("touch phone: adjacent Citation chips [2][3] get their own taps, 44px tall, at least 24px wide, no overlap (#186)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto("/components/sources/");
  await hydrated(page);
  const ex = page.locator('[data-example="sources/answer"]');
  const [two, three] = [ex.locator('a[aria-label^="Nguồn 2"]').last(), ex.locator('a[aria-label^="Nguồn 3"]').last()];
  await two.scrollIntoViewIfNeeded();
  const res = await two.evaluate((a, b) => {
    const [r2, r3] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
    const at = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      return hit === a || a.contains(hit) ? 2 : hit === b || b.contains(hit) ? 3 : 0;
    };
    const cy = r2.y + r2.height / 2;
    const gap = r3.left - r2.right;
    return {
      gap: Math.round(gap),
      rightOf2: at(r2.right + gap / 4, cy), // the left half of the gap belongs to [2]
      leftOf3: at(r3.left - gap / 4, cy), // the right half to [3]
      middle: at(r2.right + gap / 2, cy) !== 0, // no dead strip between them
      twoNear3: at(r2.right - 1, cy), // the right edge of [2] opens [2], never [3]
      tall: [at(r2.x + r2.width / 2, cy - 20), at(r2.x + r2.width / 2, cy + 20)], // 44px tall on a touch phone
      notTaller: at(r2.x + r2.width / 2, cy - 24),
      wide: Math.round(r2.width + gap) >= 24, // its area reaches half the gap on each side
    };
  }, await three.elementHandle());
  expect(res).toEqual({ gap: 8, rightOf2: 2, leftOf3: 3, middle: true, twoNear3: 2, tall: [2, 2], notTaller: 0, wide: true });
  await page.close();
});

test("touch phone: the CustomCombobox chevron is its own 44px column; a tap just left of it lands on the input (#186)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto("/components/combobox/");
  await hydrated(page);
  const ex = page.locator('[data-example="combobox/basic"]');
  const chevron = ex.locator('button[aria-hidden="true"]').first();
  await chevron.scrollIntoViewIfNeeded();
  const res = await chevron.evaluate((btn) => {
    const input = btn.parentElement!.querySelector("input")!;
    const [b, i] = [btn.getBoundingClientRect(), input.getBoundingClientRect()];
    const cy = b.y + b.height / 2;
    const left = document.elementFromPoint(b.left - 2, cy);
    return {
      size: [Math.round(b.width), Math.round(b.height)],
      flushRight: Math.round(i.right - b.right),
      textClear: Math.round(i.right - parseFloat(getComputedStyle(input).paddingRight) - b.left) <= 0, // the text area ends where the column starts
      leftOfColumn: left === input,
    };
  });
  expect(res).toEqual({ size: [44, 44], flushRight: 0, textClear: true, leftOfColumn: true });
  await page.close();
});

// Carousel dots: real boxes, no pseudo-element, so a tap on a dot never opens its neighbour, on a tablet or with a mouse.
for (const [label, opts, min] of [
  ["touch phone 390x844", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 44],
  ["touch tablet 820x1180", { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, 24],
  ["mouse 1440", { viewport: { width: 1440, height: 900 } }, 24],
] as const) {
  test(`${label}: Carousel dots are ${min}px boxes side by side, and a tap near a dot's edge opens that dot (#186)`, async ({ browser }) => {
    const page = await browser.newPage(opts);
    await page.goto("/components/carousel/");
    await hydrated(page);
    const dots = page.locator("main").getByRole("button", { name: /\d$/ }).filter({ hasNotText: /./ });
    await expect(dots.first()).toBeVisible();
    await dots.first().scrollIntoViewIfNeeded();
    const res = await dots.first().evaluate((first) => {
      const all = [...first.parentElement!.querySelectorAll("button")];
      return all.map((d, i) => {
        const r = d.getBoundingClientRect();
        const cy = r.y + r.height / 2;
        const at = (x: number, y: number) => all.indexOf(document.elementFromPoint(x, y)?.closest("button") as HTMLButtonElement);
        const pseudo = getComputedStyle(d, "::before").content !== "none";
        return { size: Math.min(r.width, r.height), left: at(r.left + 1, cy), right: at(r.right - 1, cy), top: at(r.x + r.width / 2, r.top + 1), bottom: at(r.x + r.width / 2, r.bottom - 1), i, pseudo };
      });
    });
    expect(res.length).toBeGreaterThan(1);
    for (const d of res) {
      expect(d.size).toBeGreaterThanOrEqual(min);
      expect([d.left, d.right, d.top, d.bottom, d.pseudo]).toEqual([d.i, d.i, d.i, d.i, false]);
    }
    await page.close();
  });
}

/**
 * The opt-out (data-text-size="legacy") on <html> of every page `page` opens, before it paints: the hit areas of #186 / #187
 * are what an app gets outside a text size, as on v1.4.0 (#287). TT_SIZE (debug only) measures another value.
 */
const optOut = (page: Page, size = "legacy") =>
  page.addInitScript((s) => {
    const set = () => s && document.documentElement?.setAttribute("data-text-size", s);
    new MutationObserver(set).observe(document, { childList: true });
    set();
  }, process.env.TT_SIZE ?? size);

test("mouse 1440: the drawn size of every control stays (#186)", async ({ page }) => {
  await optOut(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  let at = "";
  for (const [doc, sel, name, drawn] of CONTROLS) {
    if (doc !== at) {
      await page.goto(`/components/${doc}/`);
      await hydrated(page);
      at = doc;
    }
    expect.soft((await hitBox(page.locator("main").locator(sel).first())).drawn, name).toEqual(drawn);
  }
  for (const [doc, sel, name, drawn] of [["sources", 'a[aria-label^="Nguồn 1"]', "Sources citation chip", [17, 16]]] as const) {
    await page.goto(`/components/${doc}/`);
    expect.soft((await hitBox(page.locator("main").locator(sel).first())).drawn, name).toEqual(drawn);
  }
  // the wide pager window comes back
  await page.goto("/components/pagination/");
  await expect(page.locator("main nav[aria-label]").first().getByRole("button", { name: "Trang 2", exact: true })).toBeVisible();
});


// #187: selection controls (tabs, segmented, chips, checkbox / radio / switch rows, breadcrumb, table header, stepper).
// Dense rows grow their items to 44px on a touch phone (BTN_HIT, real size); a labelled Checkbox / Radio / Switch row is
// the target (12px padding there); a box without a label keeps HIT_AREA. [doc page, locator inside main, name, drawn
// size with a mouse at 1440]
const SELECTION: [string, string, string, [number, number]][] = [
  ["segmented-control", '[data-example="segmented-control/counts"] [data-density-view] [role="radio"]', "SegmentedControl item", [75, 28]],
  ["subpage-toolbar", '[data-example="subpage-toolbar/list-page"] [data-density-view] [role="radio"]', "SubpageToolbar status segments", [62, 28]],
  ["workspace-layout", '[data-example="workspace-layout/request"] [data-density-view] [role="radio"]', "WorkspaceHeader tabs", [80, 28]],
  ["chat-model-picker", 'button[aria-label^="Model AI"]', "ChatModelPicker chip", [68, 24]],
  ["pill-tabs", '[data-example="pill-tabs/sections"] [data-density-view] [role="tab"]', "PillTabs tab", [92, 28]],
  ["text-tabs", '[data-example="text-tabs/heading"] [data-density-view] [role="tab"]', "TextTabs tab", [133, 34]],
  ["tabs", '[data-example="tabs/underline"] [data-density-view] [role="tab"]', "Tabs tab", [89, 34]],
  ["filter-chip-row", '[data-example="filter-chip-row/many"] [data-density-view] [role="group"] button >> nth=1', "FilterChipRow chip", [130, 34]],
  ["filter-chip-row", '[data-example="filter-chip-row/many"] [data-density-view] button:text-is("Xoá lọc")', "FilterChipRow clear", [57, 34]],
  ["menubar", '[role="menubar"] [role="menuitem"]', "Menubar menu", [41, 28]],
  ["theme", '[data-example="theme/switchers"] [data-density-view] [role="radio"][aria-label="Tối"] >> nth=1', "ThemeSwitcher option (icon)", [34, 26]],
  ["toggle", '[data-example="toggle/toggle"] [data-density-view] button[aria-pressed]', "Toggle", [76, 34]],
  ["toggle", '[data-example="toggle/group"] [data-density-view] [role="radio"]', "ToggleGroup option", [36, 26]],
  ["checkbox", '[data-example="checkbox/states"] [data-density-view] label', "Checkbox label row", [1094, 22]],
  ["checkbox", '[data-example="checkbox/row-select"] [data-density-view] input >> xpath=..', "Checkbox without label (HIT_AREA)", [16, 16]],
  ["radio-group", '[data-example="radio-group/basic"] [data-density-view] label', "RadioGroup label row", [1094, 46]],
  ["switch", '[data-example="switch/basic"] [data-density-view] label', "Switch label row", [172, 22]],
  ["switch", '[data-example="switch/card-header"] [data-density-view] [role="switch"]', "Switch without label (HIT_AREA)", [36, 20]],
  ["breadcrumb", '[data-example="breadcrumb/collapsed"] [data-density-view] nav a', "Breadcrumb link", [35, 24]],
  ["breadcrumb", '[data-example="breadcrumb/collapsed"] [data-density-view] button[aria-label="Hiện các mục ẩn"]', "Breadcrumb …", [24, 24]],
  ["data-table", '[data-example="data-table/orders"] [data-density-view] th[aria-sort] button', "DataTable sort header", [60, 18]],
  ["data-table", '[data-example="data-table/orders"] [data-density-view] th[data-check] input >> xpath=..', "DataTable select-all", [16, 16]],
  ["stepper", '[data-example="stepper/basic"] [data-density-view] button[aria-label^="Tăng"]', "Stepper +", [34, 34]],
  ["chip", '[data-example="chip/toggle"] [data-density-view] button[aria-pressed="false"]', "Chip (off)", [63, 34]],
];

for (const size of ["legacy", "", "standard"])
  test(`touch phone 390x844, ${size || "nothing set"}: selection controls have a 44 × 44 hit area and a tap near each edge lands on them (#187${size === "legacy" ? "" : ", #294"})`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await optOut(page, size);
    let at = "";
    for (const [doc, sel, name] of SELECTION) {
      if (doc !== at) {
        await page.goto(`/components/${doc}/`);
        await hydrated(page);
        at = doc;
      }
      // DataTable's check column is hidden on a touch device until a long press starts the selection (C-087, C-171)
      if (name === "DataTable select-all") await startSelection(page, '[data-example="data-table/orders"]');
      const box = await hitBox(page.locator("main").locator(sel).first());
      expect.soft(Math.min(box.w, box.h), name).toBeGreaterThanOrEqual(44);
      expect.soft(box.lands, `${name}: a tap near each edge of the 44px box lands on it`).toBe(true);
    }
    await page.close();
  });

for (const size of ["legacy", "", "standard"])
  test(`touch phone, ${size || "nothing set"}: dense selection rows grow on one row, never overlap, and scroll sideways inside the page (#187${size === "legacy" ? "" : ", #294"})`, async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await optOut(page, size);
  for (const [doc, ex, item, scrolls] of [
    ["segmented-control", "overflow", '[role="radio"]', true],
    ["pill-tabs", "sections", '[role="tab"]', true],
    ["filter-chip-row", "many", '[role="group"] button', true],
    ["breadcrumb", "collapsed", "nav :is(a, button)", false],
    ["chip", "toggle", "button[aria-pressed]", false],
  ] as const) {
    await page.goto(`/components/${doc}/`);
    await hydrated(page);
    const preview = page.locator(`[data-example="${doc}/${ex}"] [data-density-view]`);
    await preview.scrollIntoViewIfNeeded();
    const res = await preview.evaluate((root, sel) => {
      const items = [...root.querySelectorAll<HTMLElement>(sel)].filter((n) => n.getClientRects().length);
      const boxes = items.map((n) => n.getBoundingClientRect());
      const scroller = items[0].parentElement!.closest<HTMLElement>(".overflow-x-auto, [role=group]") ?? items[0].parentElement!;
      return {
        count: items.length,
        rows: new Set(boxes.map((b) => Math.round(b.y))).size,
        minH: Math.round(Math.min(...boxes.map((b) => b.height))),
        overlap: boxes.some((b, i) => i > 0 && b.left < boxes[i - 1].right - 0.5 && Math.round(b.y) === Math.round(boxes[i - 1].y)),
        scrolls: scroller.scrollWidth > scroller.clientWidth,
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
      };
    }, item);
    expect(res.count, doc).toBeGreaterThan(2);
    expect({ ...res, count: 0 }, doc).toEqual({ count: 0, rows: 1, minH: 44, overlap: false, scrolls, pageOverflow: 0 });
  }
  await page.close();
});

// #294, 1.12.0: on a tablet and a touch laptop the select boxes and the breadcrumb items are desktop sized (44px on a
// phone, the selection tests above), 24px or more (WCAG 2.5.8), and the breadcrumb sits on one row with its "…".
for (const size of ["", "standard"])
  for (const [w, h] of [[820, 1180], [1180, 820]])
    test(`touch ${w}x${h}, ${size || "nothing set"}: a select box without a label and the breadcrumb items take an edge tap, on one row (#294)`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true });
      await optOut(page, size);
      for (const [doc, sel, name] of SELECTION.filter(([, , n]) => /^(Checkbox without label|Breadcrumb)/.test(n))) {
        await page.goto(`/components/${doc}/`);
        await hydrated(page);
        for (const el of await page.locator("main").locator(sel).all()) {
          const box = await hitBox(el);
          expect.soft(Math.min(box.w, box.h), name).toBeGreaterThanOrEqual(24);
          expect.soft(box.lands, `${name}: a tap near each edge of its box lands on it`).toBe(true);
        }
      }
      // one row: every item's centre is within half an item of the others (rounding into buckets split 0.8px apart)
      const spread = await page.locator('[data-example="breadcrumb/collapsed"] [data-density-view] nav').evaluate((nav) => {
        const mids = [...nav.querySelectorAll(":is(a, button)")].map((n) => { const r = n.getBoundingClientRect(); return r.y + r.height / 2; });
        return Math.max(...mids) - Math.min(...mids);
      });
      expect(spread, "breadcrumb rows: px between item centres").toBeLessThan(12);
      await page.close();
    });

// #302: on a phone, a tablet and a touch laptop, under every text size (the opt-out too), a tap near each edge of
// DataTable's select-all box lands on it: 44px on a phone, where the header check cell is as tall as the area; 24px from
// 640px (1.12.0), where the header stays h-9.
const SELECT_ALL = SELECTION.find(([, , n]) => n === "DataTable select-all")!;
for (const size of ["legacy", "", "dense", "standard"])
  for (const [w, h] of [[390, 844], [820, 1180], [1180, 820]])
    test(`touch ${w}x${h}, ${size || "nothing set"}: a tap near each edge of DataTable's select-all lands on it (#302)`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true });
      await optOut(page, size);
      await page.goto(`/components/${SELECT_ALL[0]}/`);
      await hydrated(page);
      await startSelection(page, '[data-example="data-table/orders"]'); // the check column shows once a long press starts the selection (C-171)
      const box = await hitBox(page.locator("main").locator(SELECT_ALL[1]).first());
      expect.soft(Math.min(box.w, box.h), SELECT_ALL[2]).toBeGreaterThanOrEqual(w < 640 ? 44 : 24);
      expect.soft(box.lands, `${SELECT_ALL[2]}: a tap near each edge of its box lands on it`).toBe(true);
      await page.close();
    });

test("mouse 1440: DataTable's header and rows keep their heights under every text size (#302)", async ({ browser }) => {
  for (const size of ["legacy", "", "dense", "standard"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await optOut(page, size);
    await page.goto(`/components/${SELECT_ALL[0]}/`);
    await hydrated(page);
    const heights = await page.locator('main [data-example="data-table/orders"] [data-density-view] table').first().evaluate((t) => ({
      check: Math.round(t.querySelector("thead th[data-check]")!.getBoundingClientRect().height),
      head: Math.round(t.querySelector("thead th[aria-sort]")!.getBoundingClientRect().height),
      row: Math.round(t.querySelector("tbody tr")!.getBoundingClientRect().height),
    }));
    expect.soft(heights, size || "nothing set").toEqual({ check: 36, head: 36, row: 44 });
    await page.close();
  }
});

test("touch phone: a tap on a Checkbox / Radio / Switch label row toggles it once; Space on the switch too (#187)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // tap the far right of the row (text or the empty end of the row), away from the box itself
  const tapRowEnd = async (row: import("@playwright/test").Locator) => {
    await row.scrollIntoViewIfNeeded();
    const b = (await row.boundingBox())!;
    await page.touchscreen.tap(b.x + b.width - 60, b.y + 4);
  };
  await page.goto("/components/switch/");
  await hydrated(page);
  const row = page.locator('[data-example="switch/basic"] [data-density-view] label').nth(1);
  const sw = row.getByRole("switch");
  const before = await sw.getAttribute("aria-checked");
  await tapRowEnd(row.locator("span").first());
  await expect(sw).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
  await sw.tap(); // the switch itself: one toggle, not two (the row is its label)
  await expect(sw).toHaveAttribute("aria-checked", before!);
  await sw.focus();
  await page.keyboard.press("Space");
  await expect(sw).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");

  await page.goto("/components/radio-group/");
  await hydrated(page);
  const radios = page.locator('[data-example="radio-group/basic"] [data-density-view] label');
  const second = radios.nth(1);
  await second.locator("span").first().tap({ position: { x: 4, y: 4 } });
  await expect(second.locator("input")).toBeChecked();
  await second.locator("input").focus();
  await page.keyboard.press("ArrowUp"); // the native radio group still moves by arrows (the third option is disabled)
  await expect(radios.nth(0).locator("input")).toBeChecked();

  await page.goto("/components/checkbox/");
  await hydrated(page);
  const box = page.locator('[data-example="checkbox/basic"] [data-density-view] label').first();
  const input = box.locator("input");
  const was = await input.isChecked();
  await tapRowEnd(box.locator("span").last());
  expect(await input.isChecked()).toBe(!was);
  await input.focus();
  await page.keyboard.press("Space");
  expect(await input.isChecked()).toBe(was);
  await page.close();
});

test("mouse 1440: the drawn size of every selection control stays (#187)", async ({ page }) => {
  await optOut(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  let at = "";
  for (const [doc, sel, name, drawn] of SELECTION) {
    if (name === "Switch label row") continue; // the row became the <label>; its switch is checked below
    if (doc !== at) {
      await page.goto(`/components/${doc}/`);
      await hydrated(page);
      at = doc;
    }
    expect.soft((await hitBox(page.locator("main").locator(sel).first())).drawn, name).toEqual(drawn);
  }
  await page.goto("/components/switch/");
  await hydrated(page);
  expect((await hitBox(page.locator('[data-example="switch/basic"] [role="switch"]').first())).drawn).toEqual([36, 20]);
});

test("touch phone 320: ToggleGroup is never wider than its container, scrolls inside its own track, keeps the focused option visible (#187)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true });
  for (const [path, group, overflows] of [
    ["/components/toggle/", '[data-example="toggle/group"] [data-density-view] [role="toolbar"]', false],
    ["/components/toggle/", '[data-example="toggle/group"] [data-density-view] [role="radiogroup"]', false],
  ] as const) {
    await page.goto(path);
    await hydrated(page);
    const g = page.locator(group).first();
    await g.scrollIntoViewIfNeeded();
    const res = await g.evaluate((el) => {
      const items = [...el.querySelectorAll("button")].map((b) => b.getBoundingClientRect());
      const r = el.getBoundingClientRect();
      const parent = el.parentElement!.getBoundingClientRect();
      return {
        rows: new Set(items.map((b) => Math.round(b.y))).size,
        minH: Math.round(Math.min(...items.map((b) => b.height))),
        inside: r.left >= parent.left - 0.5 && r.right <= parent.right + 0.5,
        scrolls: el.scrollWidth > el.clientWidth,
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(res, path + " " + group).toEqual({ rows: 1, minH: 44, inside: true, scrolls: overflows, pageOverflow: 0 });
    // ArrowRight to the last option: each focused option is in view inside the track
    const buttons = g.locator("button");
    const n = await buttons.count();
    await buttons.first().focus();
    for (let i = 1; i < n; i++) {
      await page.keyboard.press("ArrowRight");
      await expect(buttons.nth(i)).toBeFocused();
      const seen = await buttons.nth(i).evaluate((b) => {
        const [r, t] = [b.getBoundingClientRect(), b.parentElement!.getBoundingClientRect()];
        return r.left >= t.left - 1 && r.right <= t.right + 1 && r.right <= innerWidth + 1;
      });
      expect(seen, `${path} option ${i + 1} of ${n} in view`).toBe(true);
    }
  }
  await page.close();
});


// #190: Chip, TAG and Badge have no border; an unselected Chip has the subtle button fill (hover one step up), a
// selected one keeps its tint and shows a leading check; Space / Enter toggle it; Badge tone="overlay" blurs the media.
for (const theme of ["dark", "light"] as const) {
  test(`Chip and Badge without a border, Chip check and keyboard, Badge overlay · ${theme} (#190)`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/components/chip/");
    await hydrated(page);
    await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
    const style = (el: Locator) =>
      el.evaluate((n) => {
        const s = getComputedStyle(n);
        const probe = document.createElement("span");
        probe.className = "bg-subtle-button";
        n.parentElement!.append(probe);
        const subtle = getComputedStyle(probe).backgroundColor;
        probe.className = "bg-tint-hover";
        const hover = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return { border: s.borderTopWidth, bg: s.backgroundColor, subtle, hover, checks: n.querySelectorAll("svg").length, h: Math.round(n.getBoundingClientRect().height) };
      });
    const offChip = page.locator('[data-example="chip/toggle"] [data-density-view] button[aria-pressed]').filter({ hasText: "PETG" });
    await expect(offChip).toHaveAttribute("aria-pressed", "false");
    const s0 = await style(offChip);
    expect(s0.border).toBe("0px");
    expect(s0.bg).toBe(s0.subtle);
    expect(s0.checks).toBe(0);
    expect(s0.h).toBe(34);
    await offChip.hover();
    const sh = await style(offChip);
    expect(sh.bg).toBe(sh.hover);
    // keyboard: Tab-reachable, Space turns it on (check appears, still no border), Enter turns it off again
    await offChip.focus();
    await page.keyboard.press("Space");
    await expect(offChip).toHaveAttribute("aria-pressed", "true");
    const s1 = await style(offChip);
    expect(s1.border).toBe("0px");
    expect(s1.checks).toBe(1);
    expect(s1.bg).not.toBe(s1.subtle);
    expect(s1.h).toBe(34);
    await page.keyboard.press("Enter");
    await expect(offChip).toHaveAttribute("aria-pressed", "false");
    expect((await style(offChip)).checks).toBe(0);

    await page.goto("/components/badge/");
    await hydrated(page);
    const badges = page.locator('[data-example="badge/tones"] [data-density-view] [data-semi="Badge"]');
    expect(await badges.count()).toBeGreaterThan(3);
    for (const w of await badges.evaluateAll((ns) => ns.map((n) => getComputedStyle(n).borderTopWidth))) expect(w).toBe("0px");
    const overlay = page.locator('[data-example="badge/overlay"] [data-density-view] [data-semi="Badge"]').first();
    const o = await overlay.evaluate((n) => {
      const s = getComputedStyle(n);
      return { border: s.borderTopWidth, blur: s.backdropFilter, fs: s.fontSize };
    });
    expect(o).toEqual({ border: "0px", blur: "blur(12px)", fs: "12px" });
  });
}

// #250, 1.12.0: from 640px a touch screen has no touch spacing and no 44px floor: rows of icon-only controls are those
// of a mouse, taps their own, none under 24px. Page: tests/prerender-app/app/touch-spacing.
const SPACING = [
  { name: "shell tools", sel: "[data-semi-nav-tools] > button" },
  // the header's actions: in the nav's strip from md (B1), in the header bar of a drawer phone below it
  { name: "header actions", sel: "[data-semi-nav-tools] .semi-touch-row > button, [data-route-slot=right] .semi-touch-row > button" },
  { name: "page title", sel: "[data-row=page-title] .semi-icon-btn" },
  { name: "section pager", sel: "[data-row=section-header] .semi-icon-btn" },
  { name: "toolbar", sel: "[data-row=toolbar] .semi-icon-btn" },
  { name: "guide steps", sel: "[data-row=guide] .semi-icon-btn" },
  { name: "item actions", sel: "[data-row=item] .semi-icon-btn" },
  { name: "reader actions", sel: "[data-row=reader] [data-reader-actions] .semi-icon-btn" },
  { name: "app header", sel: "[data-row=app-header] .semi-icon-btn" },
  { name: "app row", sel: "[data-row=app-md] .semi-icon-btn" },
  { name: "app row, ICON_BTN", sel: "[data-row=app-sm] .semi-icon-btn" },
  { name: "app row, xs", sel: "[data-row=app-xs] .semi-icon-btn" },
  { name: "chat panel", sel: "[data-row=chat] .semi-icon-btn" },
  { name: "subnav actions", sel: "[data-row=subnav] .semi-touch-actions > button" },
];

/**
 * The touch spacing page. Touch spacing (#250) is what an app gets outside a text size, so these pages are under the opt-out
 * (data-text-size="legacy", #287) unless `attrs` says otherwise; "data-text-size": "" is nothing set (dense).
 */
async function spacingPage(browser: Browser, width: number, height: number, attrs: Record<string, string> = {}, touch = true, path = "") {
  const page = await browser.newPage({ viewport: { width, height }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/touch-spacing${path}`);
  await page.waitForLoadState("networkidle");
  await page.evaluate((a) => Object.entries(a).forEach(([k, v]) => (v ? document.documentElement.setAttribute(k, v) : document.documentElement.removeAttribute(k))), { "data-text-size": "legacy", ...attrs });
  await page.waitForTimeout(300);
  return page;
}
/** The visible controls of a row: drawn box and hit box (hitBox), in order. */
async function controls(page: Page, sel: string) {
  const all = page.locator(sel);
  const out: { drawn: number[]; x: number; y: number; w: number; h: number; lands: boolean; cx: number; cy: number }[] = [];
  for (let i = 0; i < (await all.count()); i++) {
    const el = all.nth(i);
    if (!(await el.isVisible())) continue;
    const b = await hitBox(el);
    const c = await el.evaluate((n) => {
      const r = n.getBoundingClientRect();
      // in page coordinates: hitBox scrolls each into view
      let [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      for (let p: Element | null = n.parentElement; p; p = p.parentElement) [x, y] = [x + p.scrollLeft, y + p.scrollTop];
      return [x, y];
    });
    out.push({ ...b, cx: c[0], cy: c[1] });
  }
  return out;
}
/** A tap 2px inside the left and right edge of a control lands on it. */
const edgesOwn = async (el: Locator) => {
  await el.scrollIntoViewIfNeeded();
  return el.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return [r.left + 2, r.right - 2].map((x) => n.contains(document.elementFromPoint(x, r.top + r.height / 2)));
  });
};
const apart = (a: { cx: number; cy: number }, b: { cx: number; cy: number }) => Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));

/** Drawn size, hit box and the distance to the one before, of every control of a row. */
const shape = (all: Awaited<ReturnType<typeof controls>>) =>
  all.map((b, i) => ({ drawn: b.drawn, w: b.w, h: b.h, apart: i ? Math.round(apart(all[i - 1], b) * 10) / 10 : 0 }));

for (const [width, height] of [[640, 900], [820, 1180], [1180, 820]])
  for (const density of ["", "compact", "airy"])
    test(`touch ${width} ${density || "regular"}: icon-only neighbours and the shell's nav are those of a mouse, their taps are their own, none under 24px (#250, 1.12.0)`, async ({ browser }) => {
      const attrs: Record<string, string> = density ? { "data-density": density } : {};
      const page = await spacingPage(browser, width, height, attrs);
      const mouse = await spacingPage(browser, width, height, attrs, false);
      for (const row of SPACING) {
        if (row.name === "shell tools" && width < 768) continue; // no nav panel there
        const boxes = await controls(page, row.sel);
        expect(boxes.length, row.name).toBeGreaterThanOrEqual(2);
        expect.soft(shape(boxes), row.name).toEqual(shape(await controls(mouse, row.sel)));
        for (const [i, b] of boxes.entries()) {
          expect.soft(b.lands, `${row.name} ${i}: a tap near each edge of its box lands on it`).toBe(true);
          expect.soft(Math.min(b.w, b.h), `${row.name} ${i} hit`).toBeGreaterThanOrEqual(density === "compact" ? 21.5 : 23.9); // compact: 24px x 0.9
        }
      }
      if (width >= 768) {
        const rail = "[data-semi-nav-panel] nav a, [data-semi-nav-panel] nav button";
        expect.soft(shape(await controls(page, rail)), "nav").toEqual(shape(await controls(mouse, rail)));
      }
      // no hit area is added around an icon button
      expect(await page.locator("[data-row=toolbar] .semi-icon-btn").first().evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.close();
      await mouse.close();
    });

for (const [width, height] of [[390, 844], [820, 1180], [1180, 820]])
  for (const size of ["legacy", "", "dense", "standard"])
    test(`touch ${width}, text size ${size || "unset"}: SubNav group actions never share a tap (#250)`, async ({ browser }) => {
      const page = await spacingPage(browser, width, height, { "data-text-size": size });
      const boxes = await controls(page, "[data-row=subnav] .semi-touch-actions > button");
      expect(boxes).toHaveLength(3);
      for (const [i, b] of boxes.entries()) {
        expect(b.drawn).toEqual([20, 20]);
        expect.soft(b.lands, `action ${i}`).toBe(true);
        if (i) expect.soft(b.x - boxes[i - 1].x, `action ${i}`).toBeGreaterThanOrEqual(width < 640 ? 43.9 : 23.9);
      }
      await page.close();
    });

test("a text size, a touch phone and a mouse: the rows keep their gaps (#250)", async ({ browser }) => {
  const gaps = async (page: Page) => {
    const out: Record<string, number[]> = {};
    for (const row of SPACING.slice(2, -1))
      out[row.name] = await page.locator(row.sel).evaluateAll((els) =>
        els.filter((el) => el.checkVisibility()).slice(1).map((el, i) => Math.round(el.getBoundingClientRect().left - els.filter((e) => e.checkVisibility())[i].getBoundingClientRect().right)),
      );
    return out;
  };
  // chat panel: its head is the Drawer's (gap-3 = 12, owner feedback 429, 443fa539), it was 10 in 1.12
  const drawn = (row: (typeof SPACING)[number]) => ({ "page title": 8, "section pager": 8, toolbar: 8, "guide steps": 8, "item actions": 8, "reader actions": 8, "app header": 8, "app row": 8, "app row, ICON_BTN": 4, "app row, xs": 4, "chat panel": 12 })[row.name]!;
  const want = Object.fromEntries(SPACING.slice(2, -1).map((r) => [r.name, Array(r.name === "toolbar" ? 2 : 1).fill(drawn(r))]));
  for (const [width, height, touch, size] of [[390, 844, true, "legacy"], [390, 844, true, ""], [639, 900, true, "legacy"], [820, 1180, true, "dense"], [1180, 820, true, "standard"], [820, 1180, false, "legacy"], [1440, 900, false, ""], [1440, 900, false, "legacy"]] as const) {
    const page = await spacingPage(browser, width, height, { "data-text-size": size }, touch);
    expect.soft(await gaps(page), `${width} ${touch ? "touch" : "mouse"} ${size}`).toEqual(want);
    expect(await page.locator("[data-row=toolbar] .semi-icon-btn").first().evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
    if (!touch) expect(await page.locator("[data-row=subnav] .semi-touch-actions").evaluate((el) => getComputedStyle(el).columnGap)).toBe("4px");
    await page.close();
  }
});

test("touch 820: ‹ › of DetailOverlay are those of a mouse, their taps their own, also in compact (#250, 1.12.0)", async ({ browser }) => {
  for (const density of ["", "compact"]) {
    const read = async (touch: boolean) => {
      const page = await spacingPage(browser, 820, 1180, density ? { "data-density": density } : {}, touch);
      await page.getByRole("button", { name: "Open detail" }).dispatchEvent("click"); // the fixture's open chat panel covers it
      await expect(page.locator("[data-detail-nav]")).toBeVisible();
      await page.waitForTimeout(350);
      const out = await controls(page, "[data-detail-nav] button");
      await page.close();
      return out;
    };
    const boxes = await read(true);
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    expect(shape(boxes), density).toEqual(shape(await read(false)));
    for (const b of boxes) expect.soft([Math.min(b.w, b.h) >= (density ? 21.5 : 23.9), b.lands], density).toEqual([true, true]);
  }
});

test("touch 820: the same keyboard order, focus and activation as with a mouse (#250)", async ({ browser }) => {
  const walk = async (touch: boolean) => {
    const page = await spacingPage(browser, 820, 1180, {}, touch);
    const names: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      names.push(await page.evaluate(() => document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent!.trim()));
    }
    await page.close();
    return names;
  };
  expect(await walk(true)).toEqual(await walk(false));
});

test("touch 820: every gap of the app's rows is that of a mouse (#250, 1.12.0)", async ({ browser }) => {
  const gaps = async (page: Page) => Object.fromEntries(await page.locator("[data-row]").evaluateAll((rows) =>
    rows.flatMap((row) => {
      const els = [...(row.querySelector(".semi-touch-row")?.children ?? [])].filter((el) => (el as HTMLElement).checkVisibility() && !["absolute", "fixed"].includes(getComputedStyle(el).position));
      if (els.length < 2) return [];
      return [[row.getAttribute("data-row"), els.slice(1).map((el, i) => Math.round(el.getBoundingClientRect().left - els[i].getBoundingClientRect().right))]];
    })));
  const page = await spacingPage(browser, 820, 1180, {}, true, "/app");
  const got = await gaps(page);
  await page.close();
  expect(Object.keys(got).length).toBeGreaterThan(9);
  const mouse = await spacingPage(browser, 820, 1180, {}, false, "/app");
  expect(got).toEqual(await gaps(mouse));
  await mouse.close();
});

test("touch 820: a position, a child and a pseudo-element the app put on an icon button stay as with a mouse (#250)", async ({ browser }) => {
  const look = async (touch: boolean) => {
    const page = await spacingPage(browser, 820, 1180, {}, touch, "/app");
    const out = await page.evaluate(() => {
      const at = (row: string, sel: string) => [...document.querySelectorAll(`[data-row=${row}] ${sel}`)];
      const before = (el: Element) => { const s = getComputedStyle(el, "::before"); return [s.content, s.position, s.width, s.height, s.top, s.right]; };
      return {
        position: at("positioned", "button").map((el) => getComputedStyle(el).position),
        corners: at("positioned", "button:nth-child(4)").map((el) => [Math.round(el.getBoundingClientRect().right), Math.round(el.getBoundingClientRect().bottom)]),
        badges: at("badge", "[data-badge]").map((el) => [Math.round(el.getBoundingClientRect().x), Math.round(el.getBoundingClientRect().width)]),
        baseline: at("baseline", "button").map((el) => Math.round((el.getBoundingClientRect().y - el.parentElement!.getBoundingClientRect().y) * 10)),
        placed: at("positioned", "button:nth-child(4)").map((el) => getComputedStyle(el, "::before").content),
        dots: [...at("dot", "button:nth-child(n + 2)"), ...at("css-dot", "button:nth-child(2n)")].map(before),
      };
    });
    await page.close();
    return out;
  };
  const touch = await look(true);
  expect(touch).toEqual(await look(false));
  expect(touch.position).toEqual(["relative", "static", "relative", "absolute", "relative", "sticky", "relative", "absolute"]);
  expect(touch.dots[0].slice(2, 4)).toEqual(["8px", "8px"]);
});

test("touch 820: rows of icon buttons make nothing scroll (#250)", async ({ browser }) => {
  const page = await spacingPage(browser, 820, 1180, {}, true, "/app");
  for (const row of ["scroll-title", "scroll-row", "scroll-sm"])
    expect.soft(await page.locator(`[data-row=${row}]`).evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight, getComputedStyle(el.querySelector("button")!, "::before").content]), row).toEqual([0, 0, "none"]);
  await page.close();
});

test("touch 820: the Alt number of a rail item with a trailing control sits on its corner, as with a mouse (#250)", async ({ browser }) => {
  const at = async (touch: boolean) => {
    const page = await spacingPage(browser, 820, 1180, {}, touch);
    await page.keyboard.down("Alt");
    await expect(page.locator("[data-nav-num='2']")).toBeVisible();
    const x = await page.locator("[data-nav-num]").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
    await page.close();
    return x;
  };
  const touch = await at(true);
  expect(touch).toEqual(await at(false));
  expect(new Set(touch).size).toBe(1);
});
