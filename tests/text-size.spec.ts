// The product's text size (data-text-size, #249): nothing set on <html> = dense (#287), data-text-size="legacy" on <html>
// = the sizes of v1.4.0; dense / standard = the issue's table at phone, tablet, touch laptop width and desktop; density,
// type scale, wrappers, overlays.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { allSizes, classCss, constants, constantSizes, ENTRIES, render, renderConstants, sizes, TYPE_CLASSES, typeCss, VIEWPORTS, type Entry, type Sizes } from "./text-sizes";

const BASELINE = join(process.cwd(), "tests/fixtures/type-sizes-1.4.0.json");
const DENSITIES = ["", "compact", "regular", "airy"];
const SCALES = ["", "even", "contrast"];
const ROOT = process.env.SEMI_TYPE_ROOT ?? process.cwd();
let css = "";
test.beforeAll(async () => {
  css = await typeCss(ROOT);
});

async function at(browser: Browser, [, width, height, touch]: (typeof VIEWPORTS)[number], run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  await run(page);
  await context.close();
}
const set = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

const row = (got: Sizes) =>
  Object.entries(got)
    .filter(([c]) => c !== "text-control") // new: not in v1.4.0
    .map(([c, [f, l]]) => `${c} ${f}/${l}`)
    .join(" · ");
const baseline = (): Record<string, unknown> => (existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {});
/** Compare with what v1.4.0 (f89224f) measured, or record it (SEMI_TYPE_WRITE, with SEMI_TYPE_ROOT on its sources). */
function same(key: string, now: unknown) {
  if (process.env.SEMI_TYPE_WRITE) writeFileSync(BASELINE, JSON.stringify({ ...baseline(), [key]: now }, null, 1) + "\n");
  expect(now).toEqual(baseline()[key]);
}

// ---------- 1.12.0 against v1.5.1: the intended differences, nothing else ----------
/** Touch sizes apply below 640px only: (pointer: coarse) and the widths up to 64rem no longer count from 640px. */
const isTouch = ([, width]: (typeof VIEWPORTS)[number]) => width < 640;
const device = (name: string) => VIEWPORTS.find(([n]) => n === name)!;
/** From 640px a v1.5.1 row is its desktop (1440) one; below, its own. */
const from151 = (name: string) => (isTouch(device(name)) ? name : "1440");
/** text-lead is 16/22 (15/20 compact) from 640px, was 16/25.6 and 15/24; a text-ui field on a coarse pointer there stays 16px (text-field-floor). */
function since112(name: string, key: string, row: string): string {
  if (isTouch(device(name))) return row;
  const out = row.replace("text-lead 16/25.6", "text-lead 16/22").replace("text-lead 15/24", "text-lead 15/20");
  return device(name)[3] && !key.startsWith("tokens ") ? out.replace(/\(field\) [\d.]+\/[\d.]+/, `(field) 16/${key.includes(" compact") ? "25.1" : "23.5"}`) : out;
}

const LEGACY = { "data-text-size": "legacy" };
/** Every density × type scale, on <html> and (tokens only) on a wrapper, under the opt-out on <html> (v1.4.0). */
async function optOut(browser: Browser, entry: Entry) {
  const sheet = await typeCss(ROOT, entry);
  const out: Record<string, Record<string, string>> = {};
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const density of DENSITIES)
        for (const scale of SCALES)
          for (const on of entry === "tokens" ? ["html", "wrapper"] : ["html"]) {
            const a = set({ "data-density": density, "data-type-scale": scale });
            await render(page, sheet, on === "html" ? { ...LEGACY, ...a } : LEGACY, on === "html" ? [] : [a]);
            (out[v[0]] ??= {})[`${on} ${density || "-"} ${scale || "-"}`] = row(entry === "tokens" ? await sizes(page) : await allSizes(page));
          }
    });
  return out;
}

// The fixture was measured on v1.4.0 (f89224f), before the text size existed, with nothing set. From a checkout of it
// (with node_modules), where the opt-out is an unknown value that does nothing:
//   SEMI_TYPE_ROOT=<checkout> SEMI_TYPE_WRITE=1 npx playwright test tests/text-size.spec.ts -g v1.4.0 --workers=1
for (const entry of ENTRIES)
  test(`text size · the opt-out on <html> (${entry}.css): every type utility, bare field and text computes to its v1.4.0 size, in every density and type scale, below sm too`, async ({ browser }) => {
    const now = await optOut(browser, entry);
    expect(Object.values(now).map((v) => Object.keys(v).length)).toEqual(VIEWPORTS.map(() => DENSITIES.length * SCALES.length * (entry === "tokens" ? 2 : 1)));
    same(entry, now);
  });

// ---------- v1.5.1: dense and standard, as they measured before dense became the default (#287) ----------

const V151 = join(process.cwd(), "tests/fixtures/type-sizes-1.5.1.json");
const CONTROL_V151 = join(process.cwd(), "tests/fixtures/control-sizes-1.5.1.json");
/** Where a text size and a density / scale sit: both on <html>, both on a wrapper, or the size on <html> and the rest on a wrapper. */
const PLACES = ["html", "wrapper", "inherit"] as const;
type Place = (typeof PLACES)[number];
type Layout = (place: Place, rest: Record<string, string>) => [Record<string, string>, Record<string, string>[]] | null;
/** The v1.5.1 layout of a text size `id`. */
const placed =
  (id: string): Layout =>
  (place, rest) => {
    const a = { "data-text-size": id };
    return place === "html" ? [{ ...a, ...rest }, []] : place === "wrapper" ? [{}, [{ ...a, ...rest }]] : [a, [rest]];
  };
const fixture = (file: string): Record<string, unknown> => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {});
const full = (got: Sizes) =>
  Object.entries(got)
    .map(([c, [f, l]]) => `${c} ${f}/${l}`)
    .join(" · ");
/** Every density × type scale at every width, through `entry`, in the places `layout` returns; keyed as in the fixture. */
async function measure(browser: Browser, entry: Entry, layout: Layout) {
  test.slow(); // every density × scale × width × place, three entries
  const sheet = await typeCss(ROOT, entry);
  const out: Record<string, Record<string, string>> = {};
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const density of DENSITIES)
        for (const scale of SCALES)
          for (const place of PLACES) {
            const where = layout(place, set({ "data-density": density, "data-type-scale": scale }));
            if (!where) continue;
            await render(page, sheet, ...where);
            (out[v[0]] ??= {})[`${place} ${density || "-"} ${scale || "-"}`] = full(await allSizes(page));
          }
    });
  return out;
}
/** `now` against the v1.5.1 fixture's `key` (only the rows `now` has), or record it (SEMI_TYPE_WRITE on v1.5.1's code). */
function same151(key: string, now: Record<string, Record<string, string>>) {
  if (process.env.SEMI_TYPE_WRITE_151) writeFileSync(V151, JSON.stringify({ ...fixture(V151), [key]: now }, null, 1) + "\n");
  const then = fixture(V151)[key] as typeof now;
  expect(then, `no ${key} in ${V151}`).toBeTruthy();
  for (const [v, rows] of Object.entries(now)) for (const [k, got] of Object.entries(rows)) expect.soft(got, `${key} ${v} ${k}`).toBe(since112(v, `${key} ${k}`, then[from151(v)][k]));
}

// The fixture was measured on v1.5.1 (7f41ec9; main at 45ff5be has the same sources), before #287 made dense the default:
//   SEMI_TYPE_WRITE_151=1 npx playwright test tests/text-size.spec.ts -g "as on v1.5.1" --workers=1
for (const entry of ENTRIES)
  for (const id of ["dense", "standard"])
    test(`text size · ${id} (${entry}.css) on <html>, on a wrapper and around one: every size as on v1.5.1, in every density and type scale`, async ({ browser }) => {
      const now = await measure(browser, entry, placed(id));
      expect(Object.values(now).map((v) => Object.keys(v).length)).toEqual(VIEWPORTS.map(() => DENSITIES.length * SCALES.length * PLACES.length));
      same151(`${entry} ${id}`, now);
    });

const CONTROL_DENSITIES = ["", "compact"];
/** A class constant's v1.5.1 value at "width place density" under 1.12.0: the desktop one from 640px, with the 16px field floor on a coarse pointer. */
/** 1.13: --semi-spacing-field is 34 (was 36): the stored v1.5.1 / v1.4.0 rows of FIELD_INPUT hold the old 36. The new value itself is pinned in tests/apple-shape.spec.ts (34 pointer, 44 touch), not derived here. */
const field34 = (name: string, v: string) => (name === "FIELD_INPUT" ? v.replace(/ h 36(?=$| )/, " h 34") : v);
/**
 * 1.13 (#357): MODAL_CLOSE takes h-control / w-control: 34 with a mouse in every density (--semi-spacing-control is a shape token,
 * like the field's: density does not scale it), 44 on touch under a text size as before.
 * POLICY (one release unit, owner decision): the opt-out (`data-text-size="legacy"`) follows the 34px control token, so the
 * v1.4.0 legacy rows of FIELD_INPUT and MODAL_CLOSE are rewritten here ON PURPOSE (36 / 32 / 28.8 -> 34): the legacy opt-out is
 * no longer exact for control heights. It stays exact for text. tests/apple-shape.spec.ts pins that compact and legacy are 34.
 */
const control34 = (name: string, v: string, k: string) =>
  name === "MODAL_CLOSE"
    ? v.replace(/ h (28\.8|32\.4|32|36)$/, " h 34")
    : name === "VIEWPORT_TOOLBAR" && +/^\d+/.exec(k)![0] >= 640 // 1.13 (#357): its padding is p-1 from 640px (was sm:p-1.5, a sm: step): 4px less there; below 640px it was p-1 already
      ? v.replace(/ h 38$/, " h 34").replace(/ h 36\.8$/, " h 33.2")
      : v;
/**
 * 1.13 (#383): control size tiers. Compact density defaults to the small tier (34 -> 28), and BTN_SM / BTN_LG are plain px
 * that density no longer scales (compact 25.2 -> 28, 36 / 39.6 -> 40). `k` ends with the density.
 */
function tier383(name: string, v: string, k: string): string {
  if (!k.endsWith(" compact") || !/^(BTN_(?!XS|PILL)|MODAL_BTN_|MODAL_CLOSE|FIELD_INPUT|HEADER_ICON_BTN|HEADER_PILL|buttonClass)/.test(name)) return v;
  if (/^(BTN_LG$|buttonClass lg)/.test(name)) return v.replace(/ h (36|39\.6)(?=$| )/, " h 40");
  return v.replace(/ h (25\.2|34)(?=$| )/, " h 28");
}
/** 1.13 (#406): the 24px button sizes and the table head are plain px, no density fraction (compact drew 21.6 / 32.4, airy 27.6 / 41.4). */
function fixed406(name: string, v: string) {
  if (/^(BTN_(XS|PILL)$|buttonClass (xs|pill))/.test(name)) return v.replace(/ h (21\.6|27\.6)(?=$| )/, " h 24");
  return name === "TABLE_HEAD_CELL" ? v.replace(/ h (32\.4|41\.4)(?=$| )/, " h 36") : v;
}
function control112(name: string, rows: Record<string, string>, k: string): string {
  return fixed406(name, tier383(name, control34(name, field34(name, control112Was(name, rows, k)), k), k));
}
function control112Was(name: string, rows: Record<string, string>, k: string): string {
  const [, v, rest] = /^(1180 touch|\d+ mouse|\d+) (.*)$/.exec(k)!;
  // the shell and the overlays size by their own viewport and set no text size: their own rows stand
  if (/^(MODAL_BACKDROP$|OVERLAY$|SHELL_)/.test(name)) return rows[k];
  const own = rows[`${from151(v)} ${rest}`];
  // text-lead's line height from 640px, as in since112
  const was = isTouch(device(v)) ? own : own.replace(/^16\/25\.6(.*) h 25\.6/, "16/22$1 h 22").replace(/^15\/24(.*) h 24/, "15/20$1 h 20");
  if (isTouch(device(v)) || !device(v)[3] || !/^FIELD_(INPUT|TEXTAREA|TEXT)\b/.test(name)) return was;
  const out = was.replace(/^[\d.]+\/[\d.]+/, `16/${k.includes(" compact") ? "25.1" : "23.5"}`);
  return name === "FIELD_TEXTAREA" ? out.replace(/ h [\d.]+/, " h 41.5") : out; // its height follows the taller line
}
/** Every class constant at every width, with `layout` of the text size; keyed by constant, then "width place density". */
async function measureConstants(browser: Browser, entry: "base" | "scoped", layout: Layout) {
  test.setTimeout(Math.max(test.info().timeout, 300_000)); // up to three of these in one test, the scoped entry is slow
  const all = await constants(ROOT);
  const sheet = await classCss(ROOT, Object.values(all), entry);
  const now: Record<string, Record<string, string>> = {};
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const density of CONTROL_DENSITIES)
        for (const place of PLACES) {
          const where = layout(place, set({ "data-density": density }));
          if (!where) continue;
          await renderConstants(page, sheet, all, ...where);
          for (const [name, value] of Object.entries(await constantSizes(page))) (now[name] ??= {})[`${v[0]} ${place} ${density || "-"}`] = value;
        }
    });
  return now;
}
/** Class constants added since v1.5.1 (nothing to compare with). */
// 1.13: BTN_BRAND / MODAL_BTN_BRAND (brand by opt-in, C-113v R6), CARD_ROW, the press tokens PRESS_ICON / PRESS_ROW (C-173), and the
// phone's PANEL_COLUMN, ROW_MENU_TRIGGER, ROW_PANEL.
const NEW_CONSTANTS = /^(BADGE_ICON\.|BADGE_SURFACE\.|STICKY_TABS$|BTN_BRAND$|MODAL_BTN_BRAND$|CARD_ROW$|PRESS_ICON$|PRESS_ROW$|PANEL_COLUMN$|ROW_MENU_TRIGGER$|ROW_PANEL$)/;
function sameControls151(key: string, now: Record<string, Record<string, string>>) {
  if (process.env.SEMI_TYPE_WRITE_151) writeFileSync(CONTROL_V151, JSON.stringify({ ...fixture(CONTROL_V151), [key]: now }, null, 1) + "\n");
  const then = fixture(CONTROL_V151)[key] as typeof now;
  expect(then, `no ${key} in ${CONTROL_V151}`).toBeTruthy();
  expect(Object.keys(then).length).toBeGreaterThan(100);
  expect(Object.keys(now).filter((n) => !NEW_CONSTANTS.test(n)).sort()).toEqual(Object.keys(then).sort());
  for (const [name, rows] of Object.entries(now).filter(([n]) => !NEW_CONSTANTS.test(n))) for (const [k, got] of Object.entries(rows)) expect.soft(got, `${key} ${name} ${k}`).toBe(control112(name, then[name], k));
}
for (const entry of ["base", "scoped"] as const)
  for (const id of ["dense", "standard"])
    test(`text size · ${id} (${entry}.css): every class constant (buttons, fields, hit areas) as on v1.5.1, on <html>, on a wrapper and around one`, async ({ browser }) => {
      sameControls151(`${entry} ${id}`, await measureConstants(browser, entry, placed(id)));
    });

// ---------- Dense by default (#287): nothing set is v1.5.1's dense, the opt-out v1.4.0's ----------

/** <html> that sets no text size, with density / scale where v1.5.1's `dense` layout had them. */
const unsetHtml =
  (value?: string): Layout =>
  (place, rest) => {
    const a = value === undefined ? {} : { "data-text-size": value };
    return place === "html" ? [{ ...a, ...rest }, []] : place === "wrapper" ? [a, [{ "data-text-size": "dense", ...rest }]] : [a, [rest]];
  };
for (const entry of ENTRIES)
  test(`text size · nothing set (${entry}.css): every size as dense on v1.5.1, on <html>, around a wrapper and with a dense wrapper, in every density and type scale`, async ({ browser }) => {
    same151(`${entry} dense`, await measure(browser, entry, unsetHtml()));
  });
for (const entry of ENTRIES)
  test(`text size · an unknown, empty or wrongly cased value on <html> (${entry}.css) is dense as on v1.5.1`, async ({ browser }) => {
    for (const value of ["today", "", "Dense", "undefined"]) same151(`${entry} dense`, await measure(browser, entry, (place, rest) => (place === "wrapper" ? null : unsetHtml(value)(place, rest))));
  });
for (const entry of ENTRIES)
  for (const id of ["dense", "standard"])
    test(`text size · a ${id} wrapper (${entry}.css) inside an unset <html> and inside the opt-out switches its subtree as on v1.5.1`, async ({ browser }) => {
      for (const html of [{}, LEGACY, { "data-text-size": "Legacy" }])
        same151(`${entry} ${id}`, await measure(browser, entry, (place, rest) => (place === "wrapper" ? [html, [{ "data-text-size": id, ...rest }]] : null)));
    });
for (const entry of ENTRIES)
  test(`text size · under the opt-out (${entry}.css), a wrapper with the opt-out, an unknown value or density alone keeps v1.4.0; under an unset <html> a wrapper opt-out does nothing`, async ({ browser }) => {
    const sheet = await typeCss(ROOT, entry);
    const pick = entry === "tokens" ? sizes : allSizes;
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        await render(page, sheet, LEGACY);
        const legacy = await pick(page);
        await render(page, sheet, {});
        const dense = await pick(page);
        expect(legacy, v[0]).not.toEqual(dense);
        for (const wrapper of [LEGACY, { "data-text-size": "today" }, { "data-text-size": "" }]) {
          await render(page, sheet, LEGACY, [wrapper]);
          expect(await pick(page), `${v[0]} legacy > ${JSON.stringify(wrapper)}`).toEqual(legacy);
          await render(page, sheet, {}, [wrapper]);
          expect(await pick(page), `${v[0]} unset > ${JSON.stringify(wrapper)}`).toEqual(dense);
        }
      });
  });
for (const entry of ENTRIES)
  test(`text size · an app's own later :root and [data-theme] rules of a --text-* or icon variable still win over the default (${entry}.css)`, async ({ browser }) => {
    for (const [app, sel] of [
      [":root { --text-ui: 19px; --text-ui--line-height: 1.5; --text-hero: 41px; --semi-icon-md: 30px; }", ""],
      ['[data-theme] { --text-ui: 19px; --text-ui--line-height: 1.5; --text-hero: 41px; --semi-icon-md: 30px; }', "theme"],
    ]) {
      const sheet = (await typeCss(ROOT, entry, "", "icon-md")) + app;
      for (const v of VIEWPORTS)
        await at(browser, v, async (page) => {
          const theme = sel ? { "data-theme": "dark" } : {};
          const read = async (html: Record<string, string>) => {
            await render(page, sheet, { ...theme, ...html });
            await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<svg class="icon-md" id="i"></svg>'));
            return [await sizes(page), await page.locator("#i").evaluate((el) => el.getBoundingClientRect().width)] as const;
          };
          const [got, icon] = await read({});
          expect([got["text-ui"], got["text-hero"][0], icon], `${v[0]} ${sel}`).toEqual([[19, 28.5], 41, 30]);
          // with a density or a type scale: what the app's rule did under an explicit dense on v1.5.1
          for (const html of [{}, { "data-type-scale": "contrast" }, { "data-density": "compact" }])
            expect(await read(html), `${v[0]} ${sel} ${JSON.stringify(html)}`).toEqual(await read({ ...html, "data-text-size": "dense" }));
        });
    }
  });
for (const entry of ["base", "scoped"] as const)
  test(`text size · nothing set (${entry}.css): every class constant (buttons, fields, hit areas) as dense on v1.5.1; under the opt-out a dense or standard wrapper as on v1.5.1`, async ({ browser }) => {
    sameControls151(`${entry} dense`, await measureConstants(browser, entry, unsetHtml()));
    for (const id of ["dense", "standard"]) {
      const now = await measureConstants(browser, entry, (place, rest) => (place === "wrapper" ? [LEGACY, [{ "data-text-size": id, ...rest }]] : null));
      const then = fixture(CONTROL_V151)[`${entry} ${id}`] as Record<string, Record<string, string>>;
      for (const [name, rows] of Object.entries(now).filter(([n]) => !NEW_CONSTANTS.test(n))) for (const [k, got] of Object.entries(rows)) expect.soft(got, `${entry} ${id} ${name} ${k}`).toBe(control112(name, then[name], k));
    }
  });

// text-label is not a Semi size (removed in 1.0): whatever an app does with the name stays the app's.
const APP_LABEL: [string, string][] = [
  ["theme size", "@theme { --text-label: 13px; --text-label--line-height: 1.2; }"],
  ["theme colour", "@theme { --color-label: rgb(1, 2, 3); }"],
  ["utility", "@utility text-label { font-size: 17px; line-height: 19px; }"],
  ["class", ".text-label { font-size: 19px; line-height: 21px; }"],
  ["leftover class, defined nowhere", ""],
];
for (const entry of ["base", "scoped"] as const)
  test(`text size · an app's own text-label is as on v1.4.0 (${entry}.css), under the opt-out, with nothing set and under a text size`, async ({ browser }) => {
    const out: Record<string, Record<string, string>> = {};
    for (const [name, app] of APP_LABEL) {
      const sheet = await typeCss(ROOT, entry, app, "text-label");
      for (const v of VIEWPORTS.slice(0, 4))
        await at(browser, v, async (page) => {
          // the fixture's "-" (nothing set on v1.4.0) is the opt-out now; nothing set is dense (#287)
          for (const size of ["legacy", "dense", "standard", ""]) {
            await render(page, sheet, set({ "data-text-size": size }));
            const label = await page.locator('[data-cls="text-label"]').evaluate((el) => {
              const s = getComputedStyle(el);
              return `${s.fontSize}/${s.lineHeight} ${s.color}`;
            });
            if (size) (out[name] ??= {})[`${v[0]} ${size === "legacy" ? "-" : size}`] = label;
            else expect(label, `${name} ${v[0]} unset`).toBe(out[name][`${v[0]} dense`]);
          }
        });
    }
    // a definition does something: the cases are not all one value by accident
    expect(new Set(APP_LABEL.map(([n]) => out[n]["1440 -"])).size).toBeGreaterThan(3);
    same(`text-label ${entry}`, out);
  });

test("text size · under the opt-out text-control is text-chrome; nothing set, an unknown value and an empty one on <html> are dense", async ({ browser }) => {
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      await render(page, css, LEGACY);
      const plain = await sizes(page);
      expect(plain["text-control"]).toEqual([12, 18]);
      expect(plain["text-control"]).toEqual(plain["text-chrome"]);
      await render(page, css, { "data-text-size": "dense" });
      const dense = await sizes(page);
      expect(dense, v[0]).toEqual(want("dense", isTouch(v)));
      for (const value of [undefined, "today", "", "Dense", "LEGACY", "legacy "]) {
        await render(page, css, value === undefined ? {} : { "data-text-size": value });
        expect(await sizes(page), `${v[0]} ${value}`).toEqual(dense);
      }
    });
});

// The issue's table: [size, line height]; a line height it leaves out is the token's own.
const DESKTOP: Sizes = { "text-hero": [36, 39.6], "text-title-xl": [44, 52.8], "text-tab-xl": [28, 33.6], "text-section": [20, 26], "text-figure": [18, 22.5], "text-lead": [16, 22], "text-input": [15, 22], "text-ui": [15, 22], "text-control": [13, 18], "text-chrome": [12, 16], "text-tag": [11, 15.4], "text-badge": [11, 11], "text-overline": [11, 16.5], "text-nav-label": [11, 15.4] };
const DENSE: Sizes = { "text-hero": [34, 41], "text-title-xl": [34, 41], "text-tab-xl": [28, 34], "text-section": [20, 25], "text-figure": [20, 25], "text-lead": [17, 22], "text-input": [17, 22], "text-ui": [15, 20], "text-control": [15, 20], "text-chrome": [13, 18], "text-tag": [12, 16], "text-badge": [11, 11], "text-overline": [12, 16], "text-nav-label": [12, 16] };
const STANDARD: Sizes = { ...DENSE, "text-ui": [17, 22], "text-section": [22, 28] };
const TABLE = { dense: DENSE, standard: STANDARD };
const want = (id: "dense" | "standard", touch: boolean) => (touch ? TABLE[id] : DESKTOP);
/** data-density="compact" under a text size: 14 / 15 on desktop, the table on touch. */
const compact = (id: "dense" | "standard", touch: boolean): Sizes => (touch ? TABLE[id] : { ...DESKTOP, "text-ui": [14, 22], "text-input": [14, 22], "text-lead": [15, 20] });
/** data-type-scale="contrast" under a text size: its own headings, never under the table's. */
const contrast = (id: "dense" | "standard", width: number, touch: boolean): Sizes => ({
  ...want(id, touch),
  "text-figure": [22, 27.5],
  "text-section": [24, 31.2],
  "text-title-xl": [52, 62.4],
  ...(width < 640 ? { "text-hero": [34, 41], "text-tab-xl": [28, 34] } : { "text-hero": [44, 48.4], "text-tab-xl": [32, 38.4] }),
});

test("text size · dense and standard match the table on <html> and on a wrapper, with the default density and scale", async ({ browser }) => {
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const id of ["dense", "standard"] as const) {
        const a = { "data-text-size": id };
        for (const [html, wrappers] of [
          [a, []],
          [{}, [a]],
          [{ "data-type-scale": "even", "data-density": "regular", ...a }, []],
          [a, [{ "data-type-scale": "even" }]],
          [{ "data-type-scale": "even" }, [a]],
          [{ "data-text-size": id === "dense" ? "standard" : "dense" }, [a]], // the nearest one wins
        ] as [Record<string, string>, Record<string, string>[]][]) {
          await render(page, css, html, wrappers);
          expect(await sizes(page), `${v[0]} ${id} ${JSON.stringify([html, wrappers])}`).toEqual(want(id, isTouch(v)));
        }
      }
    });
});

test("text size · with compact density and with the contrast scale, in any nesting", async ({ browser }) => {
  const other = { dense: "standard", standard: "dense" } as const;
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const id of ["dense", "standard"] as const) {
        const a = { "data-text-size": id };
        const b = { "data-text-size": other[id] };
        for (const [x, expected] of [
          [{ "data-density": "compact" }, compact(id, isTouch(v))],
          [{ "data-type-scale": "contrast" }, contrast(id, v[1], isTouch(v))],
        ] as [Record<string, string>, Sizes][])
          for (const [html, wrappers] of [
            [{ ...a, ...x }, []],
            [{}, [{ ...a, ...x }]],
            [a, [x]],
            [x, [a]],
            [b, [a, x]],
            [b, [x, a]],
            [{ ...b, ...x }, [a]],
            [x, [b, a]],
          ] as [Record<string, string>, Record<string, string>[]][]) {
            await render(page, css, html, wrappers);
            expect(await sizes(page), `${v[0]} ${id} ${JSON.stringify([html, wrappers])}`).toEqual(expected);
          }
        // both at once
        await render(page, css, { ...a, "data-density": "compact", "data-type-scale": "contrast" });
        expect(await sizes(page)).toEqual({ ...contrast(id, v[1], isTouch(v)), ...Object.fromEntries(["text-ui", "text-lead", "text-input"].map((k) => [k, compact(id, isTouch(v))[k]])) });
      }
    });
});

test("text size · rem: the sizes follow the browser's font size (WCAG 1.4.4)", async ({ browser }) => {
  await at(browser, VIEWPORTS[3], async (page) => {
    await render(page, css + "html{font-size:20px}", { "data-text-size": "dense" });
    const got = await sizes(page);
    for (const c of TYPE_CLASSES) expect(got[c][0], c).toBeCloseTo(DESKTOP[c][0] * 1.25, 0);
  });
});

test("text size · portaled overlays follow <html> (nothing set: dense; the opt-out: v1.4.0), never a wrapper around their trigger", async ({ page }) => {
  // a touch width (below 640px), where dense (15), standard (17) and the opt-out (14) differ
  await page.setViewportSize({ width: 390, height: 844 });
  const size = (l: ReturnType<Page["locator"]>) => l.evaluate((el) => getComputedStyle(el).getPropertyValue("--text-ui").trim());
  const readAll = async () => {
    await page.goto("/components/modal/");
    await page.waitForLoadState("networkidle");
  };
  const openModal = async () => {
    await page.locator("[data-example] [data-density-view] button").first().click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    return dialog;
  };
  // a wrapper: its own content changes, the dialog it opens does not; under an unset <html> and under the opt-out
  for (const [html, rem] of [
    [null, /^0?\.9375rem$/],
    ["legacy", /^0?\.875rem$/],
  ] as const) {
    await readAll();
    await page.evaluate((h) => (h ? document.documentElement.setAttribute("data-text-size", h) : document.documentElement.removeAttribute("data-text-size")), html);
    await page.evaluate(() => document.querySelector("[data-example] [data-density-view]")!.setAttribute("data-text-size", "standard"));
    expect(await size(page.locator("[data-example] [data-density-view]").first())).toMatch(/^1\.0625rem$/);
    const dialog = await openModal();
    expect(await dialog.evaluate((el) => !el.closest("[data-text-size]:not(html)"))).toBe(true);
    expect(await size(dialog), `${html}`).toMatch(rem);
  }
  // <html>: the dialog too
  await readAll();
  await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "standard"));
  const dialog = await openModal();
  expect(await size(dialog)).toMatch(/^1\.0625rem$/);
});

// The page's first column sets no text size, so since #287 it measures dense (its text is #289's).
test("text size · the docs page: its three columns measure nothing set (dense), dense and standard, with no page overflow", async ({ browser }) => {
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      await page.goto("/foundations/text-size/");
      await page.waitForLoadState("networkidle");
      const columns = await page.evaluate(() =>
        [...document.querySelectorAll("#live [data-density-skip]")].map((c) =>
          Object.fromEntries([...c.querySelectorAll<HTMLElement>("[data-specimen]")].map((el) => [el.dataset.specimen!, Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10])),
        ),
      );
      const fonts = (s: Sizes) => Object.fromEntries(Object.entries(s).map(([k, [f]]) => [k, f]));
      expect(columns).toHaveLength(3);
      // 1.12.0: the page also shows text-page-title and text-field-floor, the same under every text size
      const shown = (id: "dense" | "standard") => ({ ...fonts(want(id, isTouch(v))), "text-page-title": 22, "text-field-floor": 16 });
      expect(columns[0]).toEqual(shown("dense"));
      expect(columns[1]).toEqual(shown("dense"));
      expect(columns[2]).toEqual(shown("standard"));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), v[0]).toBe(0);
      const clipped = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-specimen]")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.dataset.specimen));
      expect(clipped, v[0]).toEqual([]);
    });
});

test("text size · the docs page: its icon columns draw what its icon table says, and the icon example fits", async ({ browser }) => {
  const ICONS: [string, number, number, number, number, number][] = [
    ["icon-xs", 12, 12, 12, 12, 2.4],
    ["icon-sm", 14, 15, 16, 16, 2.1],
    ["icon-md", 16, 16, 20, 22, 2],
    ["icon-md-control", 16, 16, 20, 20, 2],
    ["icon-lg", 20, 20, 24, 28, 1.8],
    ["icon-xl", 24, 24, 28, 28, 1.75],
  ];
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      await page.goto("/foundations/text-size/");
      await page.waitForLoadState("networkidle");
      const table = await page.locator("#icons tbody tr").evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent!.trim())));
      expect(table).toEqual(ICONS.map((r) => r.map(String)));
      const drawn = await page.locator("#icons [data-icon-column]").evaluateAll((cols) =>
        cols.map((c) => [...c.querySelectorAll("li")].map((li) => {
          const svg = li.querySelector("svg")!;
          return [li.textContent!.trim(), svg.getBoundingClientRect().width, parseFloat(getComputedStyle(svg).strokeWidth.replace("calc(", ""))];
        })),
      );
      const touch = isTouch(v);
      // the first column sets no text size: dense since #287 (the opt-out's is the table's first column)
      const dense = ICONS.map((r) => [r[0], touch ? r[3] : r[2], r[5]]);
      expect(drawn, v[0]).toEqual([dense, dense, ICONS.map((r) => [r[0], touch ? r[4] : r[2], r[5]])]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), v[0]).toBe(0);
      for (const size of ["", "legacy", "dense", "standard"]) {
        await page.goto("/components/icon/");
        await page.evaluate((id) => (id ? document.documentElement.setAttribute("data-text-size", id) : document.documentElement.removeAttribute("data-text-size")), size);
        const spill = await page.locator("[data-example-preview]").evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
        expect(spill, `${v[0]} ${size}`).toBe(0);
      }
    });
});

test("text size · nothing set, dense and standard also apply through base.css and the scoped entry", async ({ browser }) => {
  for (const entry of ["base", "scoped"] as const) {
    const sheet = await typeCss(ROOT, entry);
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        for (const id of ["dense", "standard"] as const) {
          await render(page, sheet, { "data-text-size": id });
          expect(await sizes(page), `${entry} ${v[0]} ${id}`).toEqual(want(id, isTouch(v)));
        }
        await render(page, sheet, {});
        expect(await sizes(page), `${entry} ${v[0]} unset`).toEqual(want("dense", isTouch(v)));
      });
  }
});

// ---------- Components (PR 2): controls, fields, hit areas ----------

const CONTROL_BASELINE = join(process.cwd(), "tests/fixtures/control-sizes-1.4.0.json");
// The fixture is measured on v1.4.0 (f89224f) with this code, as the type sizes above:
//   SEMI_TYPE_ROOT=<checkout> SEMI_TYPE_WRITE=1 npx playwright test tests/text-size.spec.ts -g "class constant" --workers=1
test("text size · the opt-out on <html>: every class constant (buttons, fields, hit areas) computes to its v1.4.0 size, height and target, in every density", async ({ browser }) => {
  const all = await constants(ROOT);
  const sheet = await classCss(ROOT, Object.values(all));
  const now: Record<string, Record<string, string>> = {};
  for (const v of VIEWPORTS)
    await at(browser, v, async (page) => {
      for (const density of ["", "compact"]) {
        await renderConstants(page, sheet, all, set({ "data-density": density, "data-text-size": "legacy" }));
        for (const [name, value] of Object.entries(await constantSizes(page))) (now[name] ??= {})[`${v[0]} ${density || "-"}`] = value;
      }
    });
  if (process.env.SEMI_TYPE_WRITE) writeFileSync(CONTROL_BASELINE, JSON.stringify(now, null, 1) + "\n");
  const then = JSON.parse(readFileSync(CONTROL_BASELINE, "utf8")) as typeof now;
  expect(Object.keys(then).length).toBeGreaterThan(100);
  // 1.12.0: from 640px a coarse pointer has no 44px hit area (it is the desktop's)
  for (const k of Object.keys(then.HIT_AREA)) {
    const [, v, density] = /^(.*) (\S+)$/.exec(k)!;
    if (!isTouch(device(v))) then.HIT_AREA[k] = then.HIT_AREA[`1440 ${density}`];
  }
  for (const [name, sizes] of Object.entries(then))
    expect.soft(now[name], name).toEqual(
      Object.fromEntries(Object.entries(sizes as Record<string, string>).map(([k, v]) => [k, fixed406(name, tier383(name, /^(FIELD_INPUT|MODAL_CLOSE|VIEWPORT_TOOLBAR)$/.test(name) ? control34(name, field34(name, v), k) : v, k))])),
    );
});

for (const entry of ["base", "scoped"] as const)
  test(`text size · nothing set, dense and standard (${entry}.css): buttons, icon buttons and fields are at least 44px and typed text is 17 below 640px, also compact; from 640px desktop sizes, a coarse pointer keeps 16px field text`, async ({ browser }) => {
    const all = await constants();
    const sheet = await classCss(process.cwd(), [...Object.values(all), "block", "h-control"], entry);
    const targets = Object.keys(all).filter((n) => /^(buttonClass .*|MODAL_BTN_\w+|BTN_HIT|HEADER_ICON_BTN|MODAL_CLOSE|FIELD_INPUT|ICON_BTN|ICON_BTN_DANGER|VIEWPORT_TOOL|VIEWPORT_PILL_BTN|VIEWPORT_ROUND_BTN)$/.test(n));
    expect(targets.length).toBe(31); // 1.13: MODAL_BTN_BRAND
    const num = (s: string, re: RegExp) => parseFloat(re.exec(s)![1]);
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        for (const size of ["", "dense", "standard"])
          for (const density of ["", "compact"]) {
            await renderConstants(page, sheet, all, set({ "data-text-size": size, "data-density": density }));
            const got = await constantSizes(page);
            const where = `${v[0]} ${size || "unset"} ${density}`;
            for (const n of targets) {
              const h = num(got[n], / h ([\d.]+)/);
              if (isTouch(v)) expect.soft(h, `${where} ${n}: ${got[n]}`).toBeGreaterThanOrEqual(44);
              else expect.soft(h, `${where} ${n}: ${got[n]}`).toBeLessThanOrEqual(n.startsWith("VIEWPORT_") ? 44 : 40);
            }
            // from 640px a coarse pointer gets the desktop size with the 16px field floor
            const typed = isTouch(v) ? "17/22" : v[3] ? (density ? "16/25.1" : "16/23.5") : density ? "14/22" : "15/22";
            for (const n of ["FIELD_INPUT", "FIELD_TEXTAREA"]) expect.soft(got[n].split(" ")[0], `${where} ${n}`).toBe(typed);
            if (isTouch(v)) expect.soft(got.HIT_AREA, where).toContain("::before 44×44");
          }
        // a kit's larger control, a nested theme and a text size on a wrapper (under the opt-out)
        await page.setContent(`<!doctype html><html data-text-size="legacy"><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body><div data-text-size="dense" style="--semi-spacing-control: 50px"><i class="block h-control" id="kit"></i><div data-theme="light"><i class="block h-control" id="theme"></i><i class="block" style="height: var(--spacing-control)" id="var"></i></div></div><i class="block h-control" id="out"></i></body></html>`);
        const height = (id: string) => page.locator(`#${id}`).evaluate((el) => parseFloat(getComputedStyle(el).height));
        expect([await height("kit"), await height("theme"), await height("var"), await height("out")], v[0]).toEqual(isTouch(v) ? [50, 44, 44, 34] : [50, 34, 34, 34]);
      });
  });

test("text size · docs: pressed chrome and the MobileTabBar take the table's sizes, also with nothing set; under the opt-out they are as on v1.4.0", async ({ browser }) => {
  const font = (page: Page, sel: string) => page.locator(`main [data-example] ${sel}`).first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const CASES: [string, string, (touch: boolean) => [number, number]][] = [
    // [docs page, selector, device → [the opt-out, under a text size]]
    ["segmented-control", '[role="radio"]', (t) => [12, t ? 15 : 13]],
    ["pill-tabs", '[role="tab"]', (t) => [12, t ? 15 : 13]],
  ];
  for (const v of VIEWPORTS.slice(0, 4))
    await at(browser, v, async (page) => {
      for (const [doc, sel, want] of CASES) {
        await page.goto(`/components/${doc}/`);
        await page.waitForLoadState("networkidle");
        const [legacy, sized] = want(isTouch(v));
        expect(await font(page, sel), `${v[0]} ${doc} unset`).toBe(sized);
        await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "legacy"));
        expect(await font(page, sel), `${v[0]} ${doc} legacy`).toBe(legacy);
        for (const size of ["dense", "standard"]) {
          await page.evaluate((s) => document.documentElement.setAttribute("data-text-size", s), size);
          expect(await font(page, sel), `${v[0]} ${doc} ${size}`).toBe(sized);
        }
      }
      if (v[0] !== "390") return;
      await page.goto("/demo/example/workspace-layout/in-shell/");
      await page.waitForLoadState("networkidle");
      const label = page.locator('[data-semi="MobileTabBar"] span.text-chrome').first();
      const read = () => label.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight, getComputedStyle(el).fontWeight, el.scrollHeight <= el.clientHeight]);
      expect(await read(), "unset").toEqual(["11px", "16.5px", "500", true]);
      await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "legacy"));
      expect(await read(), "legacy").toEqual(["12px", "18px", "500", true]);
      for (const size of ["dense", "standard"]) {
        await page.evaluate((s) => document.documentElement.setAttribute("data-text-size", s), size);
        expect(await read(), size).toEqual(["11px", "16.5px", "500", true]);
      }
    });
});

// ---------- Fit (PR 3a): stacked marks, second lines, one-row headers ----------

test("text size · Semi's truncating box does not cut a stacked Vietnamese capital, and the text does not move; under the opt-out the box is as on v1.4.0", async ({ browser }) => {
  for (const entry of ["base", "scoped"] as const) {
    const sheet = await typeCss(ROOT, entry, "", "truncate line-clamp-2");
    for (const v of VIEWPORTS.slice(0, 4))
      await at(browser, v, async (page) => {
        for (const size of ["legacy", "", "dense", "standard"])
          for (const clip of ["truncate semi-marks", "line-clamp-2 semi-marks"]) {
            await page.setContent(`<!doctype html><html${size ? ` data-text-size="${size}"` : ""}><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body style="font-family:sans-serif;padding:20px">${["text-ui", "text-lead", "text-figure", "text-section", "text-control", "text-chrome"].map((c) => `<div style="display:flex;flex-direction:column"><p class="${c}" style="background:none"><span>ẪỔẶ</span></p><p class="${c} ${clip}"><span>ẪỔẶ</span></p><p class="${c}"><span>ẪỔẶ</span></p></div>`).join("")}</body></html>`);
            const rows = await page.evaluate(() =>
              [...document.querySelectorAll<HTMLElement>("body > div")].map((d) => {
                const [a, b, c] = [...d.children] as HTMLElement[];
                const s = getComputedStyle(b);
                const top = (el: Element) => el.querySelector("span")!.getBoundingClientRect().top;
                return { cls: a.className, pad: parseFloat(s.paddingTop), font: parseFloat(s.fontSize), move: top(b) - top(a) - (top(c) - top(b)) };
              }),
            );
            for (const r of rows) {
              const where = `${entry} ${v[0]} ${size || "unset"} ${clip} ${r.cls}`;
              expect.soft(Math.abs(r.move), where).toBeLessThan(0.6);
              if (size !== "legacy") expect.soft(r.pad / r.font, where).toBeGreaterThan(0.11);
              else expect.soft(r.pad, where).toBe(0);
            }
          }
      });
  }
});

// A margin, padding or space-y utility replaces one half of a padding / margin pair, so the room above a stacked capital
// is only in Semi's own labels (`semi-marks`): an app's truncating box measures as if nothing were set.
const COMBOS: [string, string][] = [
  ["", "mt-1"], ["", "-mt-1"], ["", "my-2"], ["", "m-2"], ["", "mt-2"], ["", "pt-1"], ["", "py-0.5 px-2 rounded-chip"], ["", "p-2"], ["space-y-1", ""], ["space-y-1", "mb-1"], ["flex flex-col gap-1", "mt-1"],
];
test("text size · a truncating box with a margin, padding or space-y utility keeps its text, height and place; KpiCard's sub line wraps", async ({ browser }) => {
  const all = [...new Set(COMBOS.flat().join(" ").split(" "))].join(" ");
  // 1.12.0: the sub line wraps, with no clipping and no -4px pull
  expect(readFileSync(join(process.cwd(), "src/KpiCard.tsx"), "utf8")).toContain('<div className="text-ui text-muted break-words tabular-nums">{sub}</div>');
  for (const entry of ["base", "scoped"] as const) {
    const sheet = await typeCss(process.cwd(), entry, "", `truncate line-clamp-2 -mt-1 ${all}`);
    for (const v of VIEWPORTS.slice(0, 4))
      await at(browser, v, async (page) => {
        for (const size of ["legacy", "", "dense", "standard"]) {
          const box = (parent: string, cls: string) => `<div class="${parent}" data-box><p class="text-ui">A</p><p class="text-ui ${cls}"><span>ẪỔẶ</span></p><p class="text-ui">B</p></div>`;
          const pairs = ["truncate", "line-clamp-2"].flatMap((clip) => COMBOS.flatMap(([p, c]) => ["text-ui", "text-section"].map((t) => [box(p, `${t} ${c}`), box(p, `${t} ${c} ${clip}`)])));
          // the reference box is clipped too (a scroll container, so its margins and baseline count alike), without the class
          await page.setContent(`<!doctype html><html${size ? ` data-text-size="${size}"` : ""}><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body style="font-family:sans-serif;padding:20px">${pairs.map(([a, b]) => `<section>${a.replace(/(<p class="[^"]*")><span>/, '$1 style="overflow:hidden"><span>')}${b}</section>`).join("")}</body></html>`);
          const rows = await page.evaluate(() =>
            [...document.querySelectorAll("section")].map((s) => {
              const at = (d: Element) => {
                const top = d.getBoundingClientRect().top;
                const [, p, last] = [...d.children];
                return { text: p.querySelector("span")!.getBoundingClientRect().top - top, next: last.getBoundingClientRect().top - top, height: d.getBoundingClientRect().height };
              };
              const [a, b] = [...s.children].map(at);
              return { cls: s.lastElementChild!.className + " > " + s.lastElementChild!.children[1].className, a, b };
            }),
          );
          expect(rows.length).toBe(pairs.length);
          for (const { cls, a, b } of rows) for (const k of ["text", "next", "height"] as const) expect.soft(Math.abs(a[k] - b[k]), `${entry} ${v[0]} ${size || "unset"} ${cls}: ${k}`).toBeLessThan(0.1);
        }
      });
  }
});

// The class strings of v1.4.0's components (f89224f) that gained text-size classes in PR 3a, copied from its sources. Each
// is still in the component once `semi-touch:*` and `semi-marks` are taken off, and computes the same with them on.
// #357: the v1.4.0 strings drew the focus as a ring (box-shadow); every control now takes the one focus look (outline 2px, --color-focus, offset 2; -2 inside a box that clips). The text-size comparison is about text, so the old focus classes read as the new ones.
const focusLook = (c: string) =>
  c.includes("focus-visible:ring-2")
    ? c
        .split(" ")
        .flatMap((w) => (w === "focus-visible:ring-2" ? ["focus-visible:outline-2", "focus-visible:outline-focus", c.includes("focus-visible:ring-inset") ? "focus-visible:-outline-offset-2" : "focus-visible:outline-offset-2", "focus-visible:outline-solid"] : w === "focus-visible:ring-inset" || w === "focus-visible:ring-focus" ? [] : [w]))
        .join(" ")
    : c;
// #357: the AppShell rows and tools (and, below, any other string that moved) moved from h-8 / w-8 to h-control / w-control (34px, 44px on touch); this comparison is about text, so the v1.4.0 strings read as the new height classes (the sizes have their own specs).
const controlLook = (c: string) => c.split(" ").map((w) => w.replace(/(^|:)(h|w|min-h)-[89]$/, "$1$2-control")).join(" ");
/** The only files whose v1.4.0 strings may be read as h-control / w-control (#357); any other file with a moved string fails the test below instead of being rewritten silently. */
const MOVED_TO_CONTROL = ["src/AppShell.tsx", "src/Chat.tsx", "src/FilterChipRow.tsx", "src/NumPadPopup.tsx", "src/SearchPill.tsx"];
/** How many v1.4.0 strings the fallback rewrites (AppShell's are rewritten up front, above). */
const MOVED_TO_CONTROL_COUNT = 8; // FilterChipRow and NumPadPopup's, and the six strings that are gone (KpiCard, AppShell main action, DetailOverlay's title and sub line, ListReader's clamp) count too
const COMPONENT_CLASSES = Object.fromEntries(
  Object.entries(JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/component-classes-1.4.0.json"), "utf8")) as Record<string, string[]>).map(([f, l]) => [f, l.map((c) => (f === "src/AppShell.tsx" ? controlLook(focusLook(c)) : focusLook(c)))]),
);
/** Strings that are written differently since v1.4.0: now (without the text-size classes) to v1.4.0. */
const REWRITTEN: [string, string, string][] = [
  ["src/Item.tsx", "text-ui font-medium + block break-words + text-strong", "text-ui font-medium block break-words text-strong"], // 1.12.0: wraps; its colour comes from `locked`; built from three literals
  ["src/AppShell.tsx", "hidden w-full text-center text-control font-semibold leading-none truncate", "hidden w-full text-center text-chrome font-semibold leading-none truncate"],
  ["src/AppShell.tsx", "truncate text-control font-semibold text-strong tracking-tight", "truncate text-chrome font-semibold text-strong tracking-tight"],
];
/**
 * v1.4.0 strings that 1.12.0 changed on purpose (wrap instead of truncate, heavier titles, text-control in the filter
 * sheet): [file, v1.4.0, 1.12.0 without text-size classes, file it is in now when it moved]. The new string is what the
 * text-size classes must not change. A string that is now built from two literals is written "a + b" (each is looked up
 * in the file, or in "path::literal"), as the element's classes are.
 */
const SINCE_112: [string, string, string, string?][] = [
  ["src/Agent.tsx", "flex-1 min-w-0 truncate text-ui font-medium text-strong", "flex-1 min-w-0 break-words text-ui font-medium text-strong"],
  ["src/Agent.tsx", "block text-ui font-medium text-strong truncate", "block text-ui font-medium text-strong break-words"],
  ["src/Agent.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words"],
  ["src/Chart.tsx", "text-body truncate", "min-w-0 text-body break-words"],
  ["src/Chat.tsx", "min-w-0 flex-1 text-lead font-medium text-strong tracking-tight truncate", "styles/surfaces.ts::min-w-0 text-lead font-semibold text-strong tracking-tight break-words + flex-1 min-w-0 + line-clamp-2"], // the head is the Drawer's (MODAL_TITLE)
  ["src/Command.tsx", "block truncate", "block break-words"],
  ["src/Command.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words"],
  ["src/Command.tsx", "flex-1 min-w-0 truncate", "flex-1 min-w-0 break-words"],
  ["src/FileDrop.tsx", "text-ui text-strong truncate", "text-ui text-strong break-all"],
  ["src/FilterPanel.tsx", "h-11 flex items-center justify-center gap-1.5 text-ui font-medium text-strong hover:bg-tint-hover outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus cursor-pointer", "h-11 flex items-center justify-center gap-1.5 text-control font-medium text-strong hover:bg-tint-hover active:bg-tint-hover outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus cursor-pointer"], // 1.13: a press fill
  ["src/FilterPanel.tsx", "flex-1 text-center text-lead font-medium text-strong truncate", "flex-1 text-center text-lead font-semibold text-strong truncate"],
  ["src/FilterPanel.tsx", "flex-1 min-w-0 truncate text-ui font-medium text-strong", "flex-1 min-w-0 break-words text-ui font-medium text-strong"],
  ["src/HintTextarea.tsx", "block text-ui font-medium text-strong truncate", "block text-ui font-medium text-strong break-words", "src/hintSuggestions.tsx"], // moved
  ["src/HintTextarea.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words", "src/hintSuggestions.tsx"],
  ["src/HintTextarea.tsx", "max-w-28 truncate text-chrome text-muted shrink-0", "max-w-28 truncate text-chrome text-muted shrink-0", "src/hintSuggestions.tsx"],
  ["src/Item.tsx", "block text-ui text-muted truncate", "block text-chrome text-muted [&_[data-badge]]:h-auto [&_[data-badge]]:align-bottom + break-words"], // one line (truncate) or wrapping, by the row's `oneLine`
  ["src/MediaCard.tsx", "text-ui font-medium text-strong truncate", "text-ui font-medium text-strong break-words"],
  ["src/MediaCard.tsx", "text-overline text-muted truncate", "text-overline text-muted break-words"],
  ["src/MegaMenu.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words"],
  ["src/MultiCombobox.tsx", "block truncate", "block break-words"],
  ["src/MultiCombobox.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words"],
  ["src/Overlay.tsx", "block truncate", "block break-words"],
  ["src/Overlay.tsx", "block text-chrome text-muted truncate", "block text-chrome text-muted break-words"],
  ["src/WorkspaceLayout.tsx", "text-lead font-medium text-strong truncate", "text-lead font-semibold text-strong break-words"],
  ["src/WorkspaceLayout.tsx", "text-ui text-muted truncate", "text-ui text-muted break-words"],
  ["src/pageTitleText.ts", "font-sans text-figure font-normal text-strong truncate", "font-sans text-page-title font-medium text-strong break-words"],
  ["src/Breadcrumb.tsx", "inline-flex items-center gap-1 text-muted hover:text-strong rounded-chip truncate", "inline-flex items-center gap-1 text-muted hover:text-strong rounded-chip active:opacity-70 transition-hover truncate"], // 1.13: a press reaction
  ["src/Chat.tsx", "absolute bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-raised border border-line text-body hover:text-strong shadow-float flex items-center justify-center transition", "absolute left-1/2 -translate-x-1/2 w-control h-control rounded-full bg-raised border border-line text-body hover:text-strong shadow-float flex items-center justify-center transition", "src/messageParts.tsx"], // moved; the caller sets `bottom-3`
  ["src/DetailOverlay.tsx", "flex-1 min-w-[calc(60%+2.25rem)] px-1", "flex-1 basis-0 px-1"], // the header's lines (BarLines)
  ["src/DetailOverlay.tsx", "truncate @max-[36rem]/detail-header:whitespace-normal @max-[36rem]/detail-header:break-words @max-[36rem]/detail-header:line-clamp-3", ""], // gone: at rest the whole title, scrolled one line by crossfade (C-180)
  ["src/DetailOverlay.tsx", "text-ui text-muted truncate", ""], // gone with it: the sub line is BarLines' (C-180)
  ["src/ListReader.tsx", "line-clamp-3", ""], // gone: the reader's title is whole (C-180)
  ["src/Page.tsx", "flex-1 min-w-0 truncate text-left", "flex-1 min-w-0 truncate text-left md:in-data-[subnav-rail]:sr-only"], // the SubNav rail
  ["src/RouteHeader.tsx", "block truncate text-ui font-medium text-strong", "block truncate text-ui font-medium text-strong", "src/accountMenu.tsx"], // moved (C-185)
  ["src/RouteHeader.tsx", "block truncate text-chrome text-muted", "block truncate text-chrome text-muted", "src/accountMenu.tsx"],
  ["src/SearchPill.tsx", "w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-muted hover:text-strong hover:bg-tint-hover outline-none focus-visible:ring-2 focus-visible:ring-focus", "w-control h-control shrink-0 rounded-full flex items-center justify-center text-muted hover:text-strong hover:bg-tint-hover active:bg-tint-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid"], // 1.13: h-control, a press fill
  ["src/KpiCard.tsx", "truncate", ""], // gone: the sub line wraps
  ["src/AppShell.tsx", "w-full", ""], // gone: the nav's main action is a 32px tile with a plain label, not a full-width button (C-175)
  ["src/AppShell.tsx", "@max-[120px]/nav:px-0 @max-[120px]/nav:h-control", ""], // gone with it
];
const key = (cls: string[]) => [...cls].sort().join(" ");
for (const entry of ["base", "scoped"] as const)
  test(`text size · the opt-out on <html>: the components' labels, rows and controls compute to what their v1.4.0 classes do, in every density · ${entry} styles`, async ({ browser }) => {
    const words = (s: string) => s.replace(/\$\{[^}]*(\}|$)/g, " ").split(/\s+/).filter(Boolean);
    const wrap = /"([^"]+)"/.exec(readFileSync(join(process.cwd(), "src/wrapTouch.ts"), "utf8"))![1];
    const now: Record<string, Map<string, string>> = {};
    for (const [dir, name] of ["src", "styles"].flatMap((d) => readdirSync(join(process.cwd(), d)).filter((f) => /\.tsx?$/.test(f)).map((f) => [d, f] as const))) {
      const map = (now[`${dir}/${name}`] = new Map<string, string>());
      for (const line of readFileSync(join(process.cwd(), dir, name), "utf8").split("\n"))
        for (const [, literal] of line.matchAll(/["`]([^"`]*)["`]/g)) {
          const all = words(literal).filter((c) => !/^semi-(icon-btn|touch-)/.test(c)); // the marks of touch spacing (#250) have their own tests
          const added = all.some((c) => c.startsWith("semi-touch:") || c === "semi-marks");
          const k = key(all.filter((c) => !c.startsWith("semi-touch:") && c !== "semi-marks"));
          // the same string may stand with and without text-size classes: the one with them is measured
          if (added || !map.has(k)) map.set(k, all.join(" ") + (added && line.includes("WRAP_TOUCH") ? ` ${wrap}` : ""));
        }
    }
    const sinceEntry = (f: string, c: string) => SINCE_112.find(([file, was]) => file === f && key(words(focusLook(was))) === key(words(c)));
    const since = (f: string, c: string) => {
      const to = sinceEntry(f, c)?.[2];
      return to && to.split(" + ").map((part) => focusLook(part)).join(" + ");
    };
    for (const [f, was] of SINCE_112) expect(COMPONENT_CLASSES[f].map((c) => key(words(c))), `${f}: "${was}" is not a v1.4.0 string`).toContain(key(words(focusLook(was))));
    let moved = 0;
    const pairs = [
      ...Object.entries(COMPONENT_CLASSES).flatMap(([f, list]) => list.map((c) => { const k = since(f, c) ?? (now[f]?.has(key(words(c))) ? c : MOVED_TO_CONTROL.includes(f) ? controlLook(c) : c); if (k !== c && !since(f, c)) moved++; return [f, k, k, sinceEntry(f, c)?.[3] ?? f]; }).filter(([, is]) => is)), // a string that moved to h-control / w-control (#357) reads as the new classes
      ...REWRITTEN.map(([f, is, was]) => [f, is, was, f]),
    ];
    expect(pairs.length).toBeGreaterThan(70);
    expect(moved, "strings read as h-control / w-control (the allow-listed files only)").toBe(MOVED_TO_CONTROL_COUNT);
    const rows = pairs.map(([f, is, was, file]) => {
      // a string built from two literals is the two, each as the source has it (with its text-size classes)
      const parts = is.split(" + ").map((part) => {
        const [at, literal] = part.includes("::") ? part.split("::") : [file, part];
        const found = now[at]?.get(key(words(literal)));
        expect(found, `${f}: no class string in ${at} is "${literal}" without its text-size classes`).toBeTruthy();
        return found!;
      });
      const plain = was.split(" + ").map((part) => part.split("::").pop()).join(" ");
      return [f, plain, parts.join(" ")];
    });
    const sheet = await classCss(process.cwd(), rows.flatMap(([, a, b]) => [a, b]), entry);
    for (const v of VIEWPORTS)
      await at(browser, v, async (page) => {
        for (const density of ["", "compact"]) {
          const el = (c: string) => `<div style="position:relative;display:flex;flex-direction:column;width:200px"><p class="${c.replaceAll('"', "&quot;")}">ẪỔ dài hơn một dòng ở đây</p></div>`;
          await page.setContent(`<!doctype html><html data-text-size="legacy"${density ? ` data-density="${density}"` : ""}><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body>${rows.map(([, a, b]) => `<section>${el(a)}${el(b)}</section>`).join("")}</body></html>`);
          const diff = await page.evaluate(() =>
            [...document.querySelectorAll("section")].map((s) => {
              const [a, b] = [...s.querySelectorAll("p")];
              const out: string[] = [];
              for (const pseudo of [undefined, "::before"]) {
                const [x, y] = [getComputedStyle(a, pseudo), getComputedStyle(b, pseudo)];
                for (const p of x) if (!p.startsWith("--") && x.getPropertyValue(p) !== y.getPropertyValue(p)) out.push(`${pseudo ?? ""} ${p}: ${x.getPropertyValue(p)} -> ${y.getPropertyValue(p)}`);
              }
              return out;
            }),
          );
          expect(diff.length).toBe(rows.length);
          // Item's title takes its colour from another string (`locked`)
          diff.forEach((d, i) => expect.soft(rows[i][0] === "src/Item.tsx" ? d.filter((p) => !/color|decoration|emphasis|fill|stroke/.test(p)) : d, `${entry} ${v[0]} ${density || "-"} ${rows[i][0]}: ${rows[i][1]}`).toEqual([]));
        }
      });
  });
