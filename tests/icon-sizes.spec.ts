// Icon sizes by role (#248): the opt-out (data-text-size="legacy" on <html>) = every icon of the components as on
// v1.4.0; nothing set = dense (#287); dense / standard = the issue's
// table, on <html> and on a wrapper, in every density; a size or a stroke the app sets wins; icons stay in their button.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { classCss, VIEWPORTS } from "./text-sizes";

const FIXTURE = join(process.cwd(), "tests/fixtures/icon-sizes-1.4.0.json");
const ROOT = process.env.SEMI_TYPE_ROOT ?? process.cwd();
const DENSITIES = ["", "compact", "regular", "airy"];
/** Touch sizes are for widths below 40rem only (1.12.0): a touch screen from 640px draws the desktop sizes. */
const isTouch = ([, width]: (typeof VIEWPORTS)[number]) => width < 640;

async function at(browser: Browser, [, width, height, touch]: (typeof VIEWPORTS)[number], run: (page: Page) => Promise<void>, js = true) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch, javaScriptEnabled: js, reducedMotion: "reduce" });
  await run(await context.newPage());
  await context.close();
}
const html = (attrs: Record<string, string>) => Object.entries(attrs).map(([k, v]) => (v ? ` ${k}="${v}"` : "")).join("");

// ---------- The opt-out: every call site ----------

/** Every <Icon> and <Spinner> of src with the classes that size it: "AppShell chevron#2" → "icon-sm icon-unset-4" (a choice: "a | b"). */
function sites(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const file of readdirSync(join(root, "src")).filter((f) => f.endsWith(".tsx") && f !== "Icon.tsx")) {
    const src = readFileSync(join(root, "src", file), "utf8").replace(/^\s*(\*|\/\/).*$/gm, "");
    const seen: Record<string, number> = {};
    for (const [tag, kind] of src.matchAll(/<(Icon|Spinner)\s[^>]*?\/>/g)) {
      const name = kind === "Icon" ? tag.match(/name=(?:"([^"]+)"|\{(.+?)\}\s)/)?.slice(1).find(Boolean) : "Spinner";
      const role = [...(tag.match(/\bsize=(?:"[^"]+"|\{.+?\}\s)/)?.[0] ?? "").matchAll(/"([a-z-]+)"/g)].map((m) => m[1]).filter((r) => /^(xs|sm|md|md-control|lg|xl)$/.test(r) && !(/size === /.test(tag) && r === "sm"));
      const cls = [...tag.matchAll(/(?<![\w-])(?:w-[\d.]+ h-[\d.]+|w-\[\w+\] h-\[\w+\]|icon-(?!unset)[a-z-]+|(?:\[--semi-)?icon-unset[-\d.:px\]]+)/g)].map((m) => m[0]);
      if (!name || !(cls.length + role.length)) continue; // Button's, and a comment's
      const key = `${file.slice(0, -4)} ${name}`;
      const unsets = cls.filter((c) => c.includes("unset"));
      const boxes = cls.filter((c) => !c.includes("unset")).concat(role.map((r) => `icon-${r}`));
      const all = Array.from({ length: Math.max(boxes.length, unsets.length) }, (_, i) => [boxes[i] ?? boxes[0], unsets[i] ?? unsets[0]].filter(Boolean).join(" "));
      out[`${key}#${(seen[key] = (seen[key] ?? 0) + 1)}`] = all.join(" | ");
    }
  }
  return out;
}

// Measured on v1.4.0 (f89224f) by this same test (nothing set there; "legacy" is an unknown value that does nothing):
// SEMI_TYPE_ROOT=<checkout with node_modules> SEMI_TYPE_WRITE=1
test("icons · the opt-out on <html>: every icon of the components has its v1.4.0 box and stroke, in every density", async ({ browser }) => {
  const all = sites(ROOT);
  const css = await classCss(ROOT, Object.values(all));
  const now: Record<string, string> = {};
  for (const v of [VIEWPORTS[0], VIEWPORTS[3]])
    await at(browser, v, async (page) => {
      for (const density of DENSITIES) {
        const svg = ([key, choices]: [string, string], site: number) => choices.split(" | ").map((c) => `<svg data-site="${site}" data-key="${key}" class="shrink-0 ${c}" stroke-width="1.75" viewBox="0 0 24 24"></svg>`).join("");
        await page.setContent(`<!doctype html><html${html({ "data-density": density, "data-text-size": "legacy" })}><head><style>${css}</style></head><body><div>${Object.entries(all).map(svg).join("")}</div></body></html>`);
        const drawn = await page.evaluate(() => [...document.querySelectorAll<SVGElement>("svg")].map((e) => [e.dataset.site!, e.dataset.key!, `${+parseFloat(getComputedStyle(e).width).toFixed(2)}x${+parseFloat(getComputedStyle(e).height).toFixed(2)}/${getComputedStyle(e).strokeWidth}`]));
        // a call site that takes one of two roles and draws the same with either counts once
        for (const [i, [site, key, box]] of drawn.entries()) if (!drawn.slice(0, i).some(([s, , b]) => s === site && b === box)) now[key] = [now[key], box].filter(Boolean).join(" ");
      }
    });
  if (process.env.SEMI_TYPE_WRITE) writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + "\n");
  const was: Record<string, string> = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, "utf8")) : {};
  expect(Object.keys(now).length).toBeGreaterThan(150);
  // the error line moved to a file of its own after v1.4.0
  now["Field alert#1"] = now["fieldMessage alert#1"];
  // 1.12.0: Badge picks its glyph by tone (the call site was renamed); FilterChipRow's ‹ › are the shared bare chevron
  now["Badge icon#1"] = now["Badge iconName#1"];
  // and its compact option popovers draw an option's icon 14px (was 16)
  expect(now["FilterChipRow o.icon#1"]).toMatch(/^14x14/);
  delete now["FilterChipRow o.icon#1"];
  // 1.13.0: the shell's nav strip drew its own More / tool icons (AppShell more, tool.icon), the chat's disclosure chevron became a
  // minus / chevronUp toggle, and the HintTextarea's per-mode icon went; those call sites no longer exist
  const gone = ["AppShell more#1", "AppShell tool.icon ?? ", "Chat chevronDown#1", "FilterChipRow back#1", "FilterChipRow chevron#1", "FilterChipRow o.icon#1", "HintTextarea m.icon#1"];
  expect(Object.keys(was).filter((k) => !now[k]).sort()).toEqual(gone);
  expect(Object.fromEntries(Object.entries(now).filter(([k]) => was[k]))).toEqual(Object.fromEntries(Object.entries(was).filter(([k]) => now[k])));
});

test("icons · nothing set: every icon of the components draws as under an explicit dense, in every density (#287)", async ({ browser }) => {
  const all = sites(ROOT);
  const css = await classCss(ROOT, Object.values(all));
  for (const v of [VIEWPORTS[0], VIEWPORTS[2], VIEWPORTS[3]])
    await at(browser, v, async (page) => {
      for (const density of DENSITIES) {
        const read = async (size: string) => {
          const svg = ([key, choices]: [string, string]) => choices.split(" | ").map((c) => `<svg data-key="${key}" class="shrink-0 ${c}" stroke-width="1.75" viewBox="0 0 24 24"></svg>`).join("");
          await page.setContent(`<!doctype html><html${html({ "data-density": density, "data-text-size": size })}><head><style>${css}</style></head><body><div>${Object.entries(all).map(svg).join("")}</div></body></html>`);
          return page.evaluate(() => [...document.querySelectorAll<SVGElement>("svg")].map((e) => `${e.dataset.key} ${getComputedStyle(e).width}x${getComputedStyle(e).height}/${getComputedStyle(e).strokeWidth}`));
        };
        const dense = await read("dense");
        expect(await read(""), `${v[0]} ${density}`).toEqual(dense);
        expect(await read("legacy"), `${v[0]} ${density}`).not.toEqual(dense);
      }
    });
});

// ---------- Under a text size: the table ----------

const TABLE: Record<string, { desktop: number; dense: number; standard: number; stroke: number; unset: number }> = {
  "icon-xs": { unset: 12, desktop: 12, dense: 12, standard: 12, stroke: 2.4 },
  "icon-sm": { unset: 14, desktop: 15, dense: 16, standard: 16, stroke: 2.1 },
  "icon-md": { unset: 16, desktop: 16, dense: 20, standard: 22, stroke: 2 },
  "icon-md-control": { unset: 16, desktop: 16, dense: 20, standard: 20, stroke: 2 },
  "icon-lg": { unset: 20, desktop: 20, dense: 24, standard: 28, stroke: 1.8 },
  "icon-xl": { unset: 24, desktop: 24, dense: 28, standard: 28, stroke: 1.75 },
};
const measure = (page: Page): Promise<Record<string, number[]>> =>
  page.evaluate(() => Object.fromEntries([...document.querySelectorAll<SVGElement>("svg")].map((e) => [e.dataset.k!, [getComputedStyle(e).width, getComputedStyle(e).height, getComputedStyle(e).strokeWidth].map((n) => Math.round(parseFloat(n.replace(/^calc\((.*)\)$/, "$1")) * 100) / 100)])));

for (const entry of ["base", "scoped"] as const)
  test(`icons · dense and standard match the table on <html> and on a wrapper, in every density; nothing set is dense (${entry}.css)`, async ({ browser }) => {
    const css = await classCss(process.cwd(), [...Object.keys(TABLE), "icon-unset-5"], entry);
    const body = Object.keys(TABLE).map((k) => `<svg data-k="${k}" class="${k} icon-unset-5" stroke-width="1.75"></svg>`).join("");
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        for (const id of ["dense", "standard"] as const)
          for (const on of ["html", "wrapper"])
            for (const density of DENSITIES) {
              const a = html({ "data-text-size": id, "data-density": density });
              await page.setContent(`<!doctype html><html${on === "html" ? a : ""}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body><div${on === "wrapper" ? a : ""}>${body}</div></body></html>`);
              expect(await measure(page), `${v[0]} ${id} ${on} ${density}`).toEqual(Object.fromEntries(Object.entries(TABLE).map(([k, t]) => [k, [t[isTouch(v) ? id : "desktop"], t[isTouch(v) ? id : "desktop"], t.stroke]])));
            }
        for (const density of DENSITIES) {
          await page.setContent(`<!doctype html><html${html({ "data-density": density })}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body><div>${body}</div></body></html>`);
          expect(await measure(page), `${v[0]} unset ${density}`).toEqual(Object.fromEntries(Object.entries(TABLE).map(([k, t]) => [k, [t[isTouch(v) ? "dense" : "desktop"], t[isTouch(v) ? "dense" : "desktop"], t.stroke]])));
        }
      });
  });

for (const entry of ["base", "scoped"] as const)
  test(`icons · a size, a stroke or a rule the app sets wins over the role, under the opt-out, nothing set and under a text size; under the opt-out the stroke attribute counts (${entry}.css)`, async ({ browser }) => {
    const css = (await classCss(process.cwd(), ["icon-md", "icon-lg", "icon-unset-5", "w-6", "h-6", "size-7", "w-[18px]", "h-[18px]", "stroke-2", "[stroke-width:1]", "[&_svg]:size-9", "sm:size-8"], entry)) + ".app svg{width:31px;height:31px}";
    const one = (k: string, cls: string, more = "", wrap = "") => `<div class="${wrap}"><svg data-k="${k}" class="${cls}" ${/stroke-width=/.test(more) ? "" : 'stroke-width="1.75"'} ${more}></svg></div>`;
    const body =
      one("role", "shrink-0 icon-md") + one("w h", "icon-md w-6 h-6") + one("size", "icon-md size-7") + one("px", "icon-lg w-[18px] h-[18px]") + one("sm", "icon-md sm:size-8") + one("default", "w-6 h-6") + one("stroke", "icon-md stroke-2") +
      one("stroke px", "icon-md [stroke-width:1]") + one("prop", "icon-md", 'style="--semi-icon-stroke:2.5" stroke-width="2.5"') + one("parent", "icon-md", "", "[&_svg]:size-9") + one("css", "icon-md", "", "app") + one("inline", "icon-md", 'style="width:33px;height:33px"');
    for (const v of [VIEWPORTS[0], VIEWPORTS[1]]) await at(browser, v, async (page) => {
      for (const id of ["legacy", "", "dense"]) {
        await page.setContent(`<!doctype html><html${html({ "data-text-size": id })}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${body}</body></html>`);
        const sized = id !== "legacy";
        const [box, s] = [sized && isTouch(v) ? 20 : 16, sized ? 2 : 1.75];
        const sm = v[1] >= 640 ? 32 : box; // sm:size-8 applies from 640px
        expect(await measure(page), id).toEqual({ role: [box, box, s], "w h": [24, 24, s], size: [28, 28, s], px: [18, 18, sized ? 1.8 : 1.75], sm: [sm, sm, s], default: [24, 24, 1.75], stroke: [box, box, 2], "stroke px": [box, box, 1], prop: [box, box, 2.5], parent: [36, 36, s], css: [31, 31, s], inline: [33, 33, s] });
      }
    });
  });

// ---------- The docs build ----------

const textSize = (page: Page, id: string, density = "") =>
  page.evaluate(([id, d]) => { if (id) document.documentElement.setAttribute("data-text-size", id); else document.documentElement.removeAttribute("data-text-size"); if (d) document.documentElement.setAttribute("data-density", d); }, [id, density]); // prettier-ignore
/** Icons drawn outside the pressable element, or the 24px box, they are in. */
const outside = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main button svg[data-semi="Icon"], main a svg[data-semi="Icon"], nav[data-semi="MobileTabBar"] svg')].flatMap((svg) => {
      const [i, b] = [svg.getBoundingClientRect(), (svg.closest('nav[data-semi="MobileTabBar"]') ? svg.parentElement! : svg.closest("button, a")!).getBoundingClientRect()];
      const gone = !i.width || !svg.checkVisibility() || getComputedStyle(svg.closest("button, a")!).display === "inline";
      return !gone && (i.left < b.left - 0.5 || i.right > b.right + 0.5 || i.top < b.top - 0.5 || i.bottom > b.bottom + 0.5) ? [`${svg.closest("button, a")!.textContent} ${i.width} in ${b.width}x${b.height}`] : [];
    }),
  );

for (const id of ["dense", "standard"])
  test(`icons · ${id}: no icon is drawn outside its button, its tab's pill or its 24px button, on every device and in both densities`, async ({ browser }) => {
    for (const v of VIEWPORTS.slice(0, 4))
      await at(browser, v, async (page) => {
        for (const path of ["/components/button/", "/components/side-panel/", "/components/chip/", "/demo/workspace/"]) {
          await page.goto(path);
          for (const density of ["regular", "compact"]) {
            await textSize(page, id, density);
            expect(await outside(page), `${v[0]} ${path} ${density}`).toEqual([]);
          }
        }
        await page.goto("/components/button/");
        await textSize(page, id);
        const xs = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main [data-semi=Button]")].filter((b) => b.className.includes("!h-[24px]") && b.querySelector("svg")).map((b) => b.querySelector("svg")!.getBoundingClientRect().width));
        expect(xs.length).toBeGreaterThan(0);
        expect(new Set(xs), `${v[0]} 24px buttons`).toEqual(new Set([isTouch(v) ? 16 : 15]));
      });
  });

test("icons · the text of a field starts as far from its icon as before", async ({ browser }) => {
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      for (const path of ["/components/field/", "/components/search-input/"]) {
        await page.goto(path);
        const gaps = () =>
          page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>("main [data-semi] > svg.absolute")].flatMap((svg) => {
              const input = svg.parentElement!.querySelector("input")!;
              const [i, f] = [svg.getBoundingClientRect(), input.getBoundingClientRect()];
              return i.width ? [Math.round((f.left + parseFloat(getComputedStyle(input).paddingLeft) - i.right) * 10) / 10] : [];
            }),
          );
        const before = await gaps();
        expect(before.length).toBeGreaterThan(0);
        for (const id of ["dense", "standard"]) {
          await textSize(page, id);
          expect(await gaps(), `${v[0]} ${path} ${id}`).toEqual(before);
        }
      }
    });
});

test("icons · the served HTML has the final sizes (no JavaScript), and a portaled menu follows <html>", async ({ browser }) => {
  const v = VIEWPORTS[2];
  const nav = (page: Page) => page.locator("aside nav a svg, aside nav button svg").evaluateAll((all) => all.map((e) => getComputedStyle(e).width));
  let served: string[] = [];
  await at(browser, v, async (page) => {
    await page.goto("/demo/app-shell/");
    await textSize(page, "standard");
    served = await nav(page);
    expect(served.length).toBeGreaterThan(3);
    expect(served).toContain("16px"); // a touch screen from 640px: desktop sizes
    expect(served).not.toContain("20px");
  }, false); // prettier-ignore
  await at(browser, v, async (page) => {
    await page.goto("/demo/app-shell/");
    await textSize(page, "standard");
    expect(await nav(page)).toEqual(served);
    await page.goto("/components/menu/");
    await textSize(page, "standard");
    await page.locator("main [aria-haspopup=menu]").first().click();
    expect(await page.locator("[role=menu] svg").first().evaluate((e) => getComputedStyle(e).width)).toBe("16px");
  });
  await at(browser, VIEWPORTS[0], async (page) => {
    await page.goto("/components/menu/");
    await textSize(page, "standard");
    await page.locator("main [aria-haspopup=menu]").first().click();
    expect(await page.locator("[role=menu] svg").first().evaluate((e) => getComputedStyle(e).width)).toBe("22px");
  });
});

// ---------- Centred, with room around it ----------

// "legacy": the opt-out (v1.4.0); "": nothing set (dense since #287)
const SIZES = ["legacy", "", "dense", "standard"];
type Off = { name: string; x: number; y: number };
/** Every icon-only control and icon tile under `root`: how far its icon's centre is from its own. */
const centres = (page: Page, root: string): Promise<Off[]> =>
  page.evaluate((root) =>
    [...document.querySelectorAll<SVGElement>(`${root} svg[data-semi="Icon"]`)].flatMap((svg) => {
      const i = svg.getBoundingClientRect();
      let box: HTMLElement | null = svg.parentElement;
      for (; box && box !== document.body; box = box.parentElement) {
        const q = box.getBoundingClientRect();
        if (box.matches("button, a, label") || (Math.abs(q.width - q.height) < 1 && q.width > i.width) || getComputedStyle(box).backgroundColor !== "rgba(0, 0, 0, 0)") break;
      }
      const q = box?.getBoundingClientRect();
      if (!box || !q || !i.width || !svg.checkVisibility() || q.width > 60 || q.height > 60 || box.querySelectorAll("svg").length > 1) return [];
      const text = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let n = text.nextNode(); n; n = text.nextNode()) {
        let el = n.parentElement!;
        while (el !== box && getComputedStyle(el).position !== "absolute") el = el.parentElement!;
        if (n.textContent!.trim() && el === box) return []; // a label beside it
      }
      return [{ name: `${box.tagName} ${box.getAttribute("aria-label") ?? box.textContent} ${svg.getAttribute("class")}`, x: (i.left + i.right - q.left - q.right) / 2, y: (i.top + i.bottom - q.top - q.bottom) / 2 }];
    }), root); // prettier-ignore
const off = (all: Off[]) => all.filter((o) => Math.abs(o.x) > 0.5 || Math.abs(o.y) > 0.5).map((o) => `${o.name} ${o.x.toFixed(1)}, ${o.y.toFixed(1)}`);

for (const id of SIZES)
  test(`icons · ${id || "nothing set"}: in the nav rail every icon, the logo and "+" are on one centre line, regular and compact`, async ({ browser }) => {
    for (const v of VIEWPORTS.slice(1, 4))
      await at(browser, v, async (page) => {
        await page.goto("/demo/app-shell/");
        if (v[1] >= 1280) {
          await page.waitForFunction(() => Object.keys(document.querySelector("aside") ?? {}).some((k) => k.startsWith("__reactFiber$")));
          await page.locator("aside button[aria-expanded=true][aria-controls]").first().click();
        }
        await expect.poll(() => page.evaluate(() => document.querySelector("aside")!.getBoundingClientRect().width)).toBe(72);
        for (const density of ["regular", "compact"]) {
          await textSize(page, id, density);
          const at = `${v[0]} ${density}`;
          const rail = await page.evaluate(() => {
            const aside = document.querySelector("aside")!;
            const mid = (e: Element) => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2; }; // prettier-ignore
            const svgs = [...aside.querySelectorAll('svg[data-semi="Icon"]')].filter((e) => e.getBoundingClientRect().width && e.checkVisibility());
            const logo = aside.querySelector("[data-semi=BrandIcon], a[aria-label], button[aria-label]")!.firstElementChild!;
            const line = [logo, ...svgs].map(mid);
            return { width: aside.clientWidth, nav: aside.querySelectorAll("nav svg").length, right: aside.querySelectorAll("nav div > button svg").length, line, centre: (aside.getBoundingClientRect().left * 2 + aside.clientWidth) / 2 };
          });
          expect(rail.nav, at).toBeGreaterThan(3);
          expect(rail.right, `${at}: a row with a trailing control`).toBeGreaterThan(0);
          const from = rail.line.map((x) => Math.round((x - rail.centre) * 10) / 10);
          if (id === "legacy" && density === "compact") {
            // the opt-out keeps its left-aligned rows; compact's rail column is the small tier (#383: 28px), so those icons sit 0.4px off
            expect([...new Set(from)].map((n) => n + 0).sort((a, b) => a - b), `${at} ${rail.line}`).toEqual([0, 0.4]);
            continue;
          }
          if (id === "legacy") {
            // 1.13 (#357): the rail column is the 34px control token, not the 32px of v1.4.0. The opt-out keeps its left-aligned
            // rows (px-2 + 16px icon = 32px), so those icons sit 1px left of the column centre; the icon buttons and the logo are centred.
            expect([...new Set(from)].map((n) => n + 0).sort((a, b) => a - b), `${at} ${rail.line}`).toEqual([-1, 0]);
            continue;
          }
          expect(Math.max(...from.map(Math.abs)), `${at} ${rail.line}`).toBeLessThanOrEqual(0.5);
          expect(off(await centres(page, "aside")), at).toEqual([]);
        }
      });
  });

for (const [id, views] of ["dense", "standard"].flatMap((id) => [[id, VIEWPORTS.slice(0, 2)], [id, VIEWPORTS.slice(2, 4)]] as const))
  test(`icons · ${id}: the icon of an icon-only button and of a tile is in its centre, regular and compact (${views.map((v) => v[0]).join(", ")})`, async ({ browser }) => {
    for (const v of views)
      await at(browser, v, async (page) => {
        let n = 0;
        for (const path of ["/components/button/", "/components/side-panel/", "/components/toggle/", "/components/ai-chat/", "/components/view-switch/", "/components/search-input/", "/components/workspace-layout/"]) {
          await page.goto(path);
          for (const density of ["regular", "compact"]) {
            await textSize(page, id, density);
            const all = await centres(page, "main");
            n += all.length;
            expect(off(all), `${v[0]} ${path} ${density}`).toEqual([]);
          }
        }
        expect(n).toBeGreaterThan(30);
      });
  });

test("icons · the tab bar's pill keeps its height in every density and 2px or more around the icon", async ({ browser }) => {
  await at(browser, VIEWPORTS[0], async (page) => {
    await page.goto("/demo/workspace/");
    for (const id of ["dense", "standard"])
      for (const density of ["regular", "compact", "airy"]) {
        await textSize(page, id, density);
        const tabs = await page.locator('nav[data-semi="MobileTabBar"] svg').evaluateAll((all) => all.map((svg) => { const [i, p] = [svg.getBoundingClientRect(), svg.parentElement!.getBoundingClientRect()]; return { h: p.height, room: Math.min(i.top - p.top, p.bottom - i.bottom) }; })); // prettier-ignore
        expect(tabs.length).toBeGreaterThan(2);
        for (const t of tabs) {
          expect(t.h, `${id} ${density}`).toBe(32);
          expect(t.room, `${id} ${density}`).toBeGreaterThanOrEqual(2);
        }
      }
  });
});

// ---------- Open overlays ----------

/** [doc page, opener, the open surface] */
const OVERLAYS: [string, string, string][] = [
  ["menu", "main [aria-haspopup=menu]", "[role=menu]"],
  ["modal", "main [data-density-view] button", "[role=dialog]"],
  ["drawer", "main [data-density-view] button", "[role=dialog]"],
  ["date-picker", "main [data-semi=DatePicker] button, main button[aria-haspopup=dialog]", "[role=dialog]"],
  ["filter-panel", "main button[aria-haspopup=dialog]", "[role=dialog]"],
  ["detail-overlay", "main [data-density-view] button", "[role=dialog]"],
  ["number-input", "main [data-example='number-input/basic'] input", "[role=dialog]"],
];
for (const id of ["dense", "standard"])
  for (const v of [VIEWPORTS[0], VIEWPORTS[1], VIEWPORTS[3]])
    test(`icons · ${id}: open overlays keep each icon in its button, centred, and 44px targets on a phone, 24px elsewhere (${v[0]}, regular and compact)`, async ({ browser }) => {
      await at(browser, v, async (page) => {
        for (const [doc, opener, surface] of OVERLAYS) {
          if (doc === "number-input" && !v[3]) continue; // the pad opens on touch
          await page.goto(`/components/${doc}/`);
          for (const density of ["regular", "compact"]) {
            await textSize(page, id, density);
            const where = `${v[0]} ${doc} ${density}`;
            const box = page.locator(surface).last();
            await expect(async () => {
              if (!(await box.isVisible())) await page.locator(`${opener} >> visible=true`).first().click({ timeout: 500 });
              await expect(box).toBeVisible({ timeout: 500 });
            }).toPass();
            await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));
            const seen = await box.evaluate((root) =>
              [...root.querySelectorAll<HTMLElement>("button, a, [role=menuitem]")].flatMap((b) => {
                const [q, before] = [b.getBoundingClientRect(), getComputedStyle(b, "::before")];
                const svgs = [...b.querySelectorAll('svg[data-semi="Icon"]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
                if (!svgs.length || !q.width || !b.checkVisibility()) return [];
                const area = before.content !== "none" && before.position === "absolute" ? [parseFloat(before.width), parseFloat(before.height)] : [0, 0];
                return [{ name: b.getAttribute("aria-label") ?? b.textContent, out: svgs.filter((i) => i.left < q.left - 0.5 || i.right > q.right + 0.5 || i.top < q.top - 0.5 || i.bottom > q.bottom + 0.5).length, w: Math.max(q.width, area[0]), h: Math.max(q.height, area[1]) }];
              }),
            );
            expect(seen.length, where).toBeGreaterThan(0);
            expect(seen.filter((s) => s.out), where).toEqual([]);
            expect(seen.filter((s) => Math.min(s.w, s.h) < (isTouch(v) ? 43.9 : 23.9)), where).toEqual([]);
            expect(off(await centres(page, surface)), where).toEqual([]);
            await page.keyboard.press("Escape");
            await expect(box).toBeHidden();
          }
        }
        // a count over the corner of an icon button stays on the corner
        await page.goto("/components/button/");
        for (const density of ["regular", "compact"]) {
          await textSize(page, id, density);
          const badges = await page.evaluate(() => [...document.querySelectorAll("main button > [data-semi=CountBadge].absolute")].map((b) => { const [c, q] = [b.getBoundingClientRect(), b.parentElement!.getBoundingClientRect()]; return { over: c.left < q.right && c.right > q.right && c.top < q.top && c.bottom > q.top, inside: c.width < q.width }; })); // prettier-ignore
          expect(badges.length).toBeGreaterThan(0);
          for (const b of badges) expect(b, `${v[0]} ${density}`).toEqual({ over: true, inside: true });
        }
      });
    });

/** [doc page, selector of the icon, unset px, role]: an icon-only button of a bar is icon-lg, one in the content icon-md. */
const ALONE: [string, string, number, string][] = [
  ["side-panel", "[data-semi=SidePanelToggle] svg", 14, "icon-lg"],
  ["workspace-layout", "main [data-semi=Stepper] svg", 16, "icon-lg"],
  ["menu", "main button[data-semi=Menu].w-control svg", 16, "icon-lg"],
  ["../demo/sticky-list/?search=bar", "[data-semi=BarActions] button svg", 24, "icon-lg"],
  ["toggle", "main [data-semi=Toggle]:not(:has(svg ~ *)) svg, main [data-semi=ToggleGroup] button svg:only-child", 16, "icon-lg"],
  ["card-actions", "main [data-semi=CardActions] button svg", 16, "icon-md"],
  ["code-block", "main [data-semi=CodeBlock] button svg", 14, "icon-md-control"],
];
test("icons · an icon-only button of a bar takes icon-lg, one in the content icon-md (also with nothing set); under the opt-out both keep their size", async ({ browser }) => {
  for (const v of [VIEWPORTS[1], VIEWPORTS[3]])
    await at(browser, v, async (page) => {
      let found = 0;
      for (const [doc, selector, unset, role] of ALONE) {
        await page.goto(`/components/${doc}${doc.includes("?") ? "" : "/"}`); // the bar holds the actions only with the search in it (?search=bar, 114c)
        // the page is hydrated and shows its icon-only button before anything is measured (CI saw one page not yet there)
        await expect.poll(() => page.locator(selector).evaluateAll((all) => all.filter((e) => e.checkVisibility() && !e.nextSibling && !e.previousSibling).length), `${v[0]} ${doc} shows one`).toBeGreaterThan(0);
        for (const id of SIZES) {
          await textSize(page, id);
          const widths = await page.locator(selector).evaluateAll((all) => all.filter((e) => e.checkVisibility() && !e.nextSibling && !e.previousSibling).map((e) => Math.round(parseFloat(getComputedStyle(e).width) * 10) / 10));
          if (id === "legacy" && widths.length) found++;
          expect([...new Set(widths)], `${v[0]} ${doc} ${id}`).toEqual(widths.length ? [id === "legacy" ? unset : TABLE[role][isTouch(v) ? ((id || "dense") as "dense") : "desktop"]] : []);
        }
      }
      expect(found, "pages that show one").toBe(ALONE.length);
    });
});

test("icons · the sort icon of a table header takes the same width on a touch screen from 640px as with a mouse, so no column folds for it", async ({ browser }) => {
  const measured: Record<string, number[]> = {};
  for (const touch of [true, false])
    await at(browser, ["820", 820, 1180, touch], async (page) => {
      await page.goto("/components/data-table/");
      // the server HTML shows every column; the tables fold only once React has hydrated them (late on a slow machine)
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("main table")].every((t) => Object.keys(t).some((k) => k.startsWith("__reactFiber$"))))).toBe(true);
      for (const id of ["dense", "standard"])
        for (const density of ["regular", "compact"]) {
          await textSize(page, id, density);
          // found and measured in one call: a locator does it in two, and a table that folds in between takes a header out
          // of the page, with no styles left to read. A new text size refolds after a ResizeObserver callback and a React
          // render: measured until two frames in a row agree.
          const heads = await page.evaluate(async () => {
            const read = () =>
              [...document.querySelectorAll("main th button:has(> svg)")]
                .filter((b) => b.checkVisibility({ visibilityProperty: true }))
                .map((b) => Math.round((parseFloat(getComputedStyle(b).columnGap) + b.querySelector("svg")!.getBoundingClientRect().width) * 10) / 10);
            const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
            await document.fonts.ready;
            let [prev, next] = [read(), [] as number[]];
            for (let i = 0; i < 50; i++, prev = next) {
              await frame();
              if ((next = read()).join() === prev.join()) break;
            }
            return next;
          });
          expect(heads.length).toBeGreaterThan(2);
          const key = `${id} ${density}`;
          if (touch) measured[key] = heads;
          else expect(measured[key], key).toEqual(heads);
        }
    });
});
