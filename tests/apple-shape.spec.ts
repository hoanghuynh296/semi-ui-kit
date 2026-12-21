// Apple consistency, shape (#357): continuous corners (--semi-corner-shape), the concentric radius utilities
// (rounded-in-*), the capsule / circle exceptions, and the pinned 34 / 44 FIELD_INPUT height. Pure computed-style
// checks on Semi's CSS through Tailwind (no app build).
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { classCss, constants, constantSizes, renderConstants } from "./text-sizes";

const CLASSES = ["rounded-lg", "rounded-full", "md:rounded-full", "group-hover:rounded-full", "rounded-[50%]", "!rounded-full", "rounded-control", "rounded-l-full", "rounded-[9999px]", "rounded-tl-full", "rounded-[999px]", "rounded-[100vmax]", "pointer-coarse:max-sm:rounded-full", "rounded-none", "rounded-in-control-2", "rounded-in-card-2", "rounded-in-panel-2", "rounded-in-card-12", "block", "w-10", "h-10"];
/** A squircle computes to superellipse(2) in Chromium. */
const SQUIRCLE = /squircle|superellipse\(2\)/;
let css = "";
test.beforeAll(async () => {
  css = await classCss(process.cwd(), CLASSES);
});

async function load(page: Page, html = "", width = 1280, rootStyle = "") {
  await page.setViewportSize({ width, height: 800 });
  const els = CLASSES.filter((c) => c !== "block" && c !== "w-10" && c !== "h-10").map((c) => `<div data-c="${c}" class="${c} block w-10 h-10"></div>`).join("");
  await page.setContent(`<!doctype html><html ${html} style="${rootStyle}"><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${els}</body></html>`);
}
const read = (page: Page, prop: string) => page.evaluate((p) => Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-c]")].map((el) => [el.dataset.c!, (getComputedStyle(el) as unknown as Record<string, string>)[p]])), prop);

test.describe("corner-shape", () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent("<!doctype html><div></div>");
    test.skip(!(await page.evaluate(() => CSS.supports("corner-shape", "squircle"))), "this browser has no corner-shape");
  });
  test("a rounded-* box is a squircle, a capsule or a circle (also behind a variant) keeps its round ends, --semi-corner-shape: round turns it off", async ({ page }) => {
    await load(page);
    const on = await read(page, "cornerShape");
    for (const c of ["rounded-lg", "rounded-none", "rounded-in-control-2", "rounded-in-card-2"]) expect(on[c], c).toMatch(SQUIRCLE);
    for (const c of ["rounded-full", "md:rounded-full", "group-hover:rounded-full", "rounded-[50%]"]) expect(on[c], c).not.toMatch(SQUIRCLE);
    await load(page, "", 1280, "--semi-corner-shape: round");
    const off = await read(page, "cornerShape");
    for (const c of ["rounded-lg", "rounded-in-control-2"]) expect(off[c], c).not.toMatch(SQUIRCLE);
  });
});

test("rounded-in-*: the outer radius minus n spacing units, floored at 0, following the density", async ({ page }) => {
  for (const density of ["compact", "", "airy"]) {
    await load(page, density ? `data-density="${density}"` : "");
    const unit = await page.evaluate(() => {
      const p = document.createElement("div");
      p.style.width = "var(--spacing)";
      document.body.append(p);
      return p.getBoundingClientRect().width;
    });
    const outer = await page.evaluate(() => Object.fromEntries(["control", "card", "panel"].map((k) => { const p = document.createElement("div"); p.style.width = `var(--semi-radius-${k})`; document.body.append(p); return [k, p.getBoundingClientRect().width]; })));
    const r = await read(page, "borderTopLeftRadius");
    const px = (v: string) => parseFloat(v);
    expect(px(r["rounded-in-control-2"]), `control-2 ${density}`).toBeCloseTo(Math.max(0, outer.control - 2 * unit), 1);
    expect(px(r["rounded-in-card-2"]), `card-2 ${density}`).toBeCloseTo(Math.max(0, outer.card - 2 * unit), 1);
    expect(px(r["rounded-in-panel-2"]), `panel-2 ${density}`).toBeCloseTo(Math.max(0, outer.panel - 2 * unit), 1);
    expect(px(r["rounded-in-card-12"]), `card-12 floors at 0 ${density}`).toBe(0);
    expect(unit, `the unit of ${density || "default"} is a positive length`).toBeGreaterThan(0);
  }
  // the densities really differ, so "follows the density" is not vacuous
  const units: number[] = [];
  for (const d of ["compact", "airy"]) {
    await load(page, `data-density="${d}"`);
    units.push(await page.evaluate(() => { const p = document.createElement("div"); p.style.width = "var(--spacing)"; document.body.append(p); return p.getBoundingClientRect().width; }));
  }
  expect(units[0]).toBeLessThan(units[1]);
});

test("an important capsule (!rounded-full, rounded-full!, alone or next to a rounded-control / touch capsule) is never a squircle, at a pointer and under touch", async ({ browser }) => {
  const cls = ["!rounded-full", "rounded-control !rounded-full", "rounded-control pointer-coarse:max-sm:rounded-full !rounded-full", "rounded-control semi-touch:rounded-full rounded-full!", "rounded-l-full", "rounded-[9999px]"];
  const sheet = await classCss(process.cwd(), ["block", "w-10", "h-10", ...cls.flatMap((c) => c.split(" "))]);
  for (const [width, touch] of [[1440, false], [390, true]] as const) {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body>${cls.map((c, i) => `<div data-i="${i}" class="block w-10 h-10 ${c}"></div>`).join("")}</body></html>`);
    test.skip(!(await page.evaluate(() => CSS.supports("corner-shape", "squircle"))), "this browser has no corner-shape");
    const out = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-i]")].map((el) => getComputedStyle(el).cornerShape));
    await context.close();
    out.forEach((shape, i) => expect(shape, `${width}: ${cls[i]}`).not.toMatch(SQUIRCLE));
  }
});

// #386: every capsule form is excluded, not only rounded-full / l,r,t,b-full: corner-specific, logical and arbitrary radii.
const CAPSULES = ["rounded-tl-full", "rounded-tr-full", "rounded-bl-full", "rounded-br-full", "rounded-ss-full", "rounded-se-full", "rounded-es-full", "rounded-ee-full", "rounded-s-full", "rounded-e-full", "!rounded-tl-full", "rounded-tl-full!", "md:rounded-br-full", "hover:rounded-se-full", "dark:rounded-ee-full", "!rounded-l-full", "rounded-[999px]", "rounded-[100vmax]", "rounded-[1e5px]", "rounded-[100%]", "rounded-tl-[999px]", "hover:rounded-[100vmax]", "md:!rounded-[999px]", "dark:rounded-[1e5px]", "md:!rounded-full", "hover:!rounded-full", "dark:!rounded-full", "rounded-[calc(infinity*1px)]", "rounded-[1e9px]", "rounded-tl-[1e5px]", "rounded-t-[50%]", "rounded-tl-[100%]"];
test("a corner / logical / arbitrary capsule (rounded-tl-full, rounded-se-full, rounded-[999px], [100vmax], [1e5px], also !, hover:, md:, dark:) is never a squircle, at a pointer and under touch; a plain rounded-lg still is", async ({ browser }) => {
  const NOT_CAPSULES = ["rounded-lg", "rounded-[99px]", "rounded-full-x", "rounded-tl-lg"];
  const cls = [...CAPSULES, "rounded-control rounded-tl-full", "rounded-control pointer-coarse:max-sm:rounded-full rounded-[999px]", "rounded-control pointer-coarse:max-sm:rounded-full md:!rounded-full", ...NOT_CAPSULES];
  const sheet = await classCss(process.cwd(), ["block", "w-10", "h-10", ...cls.flatMap((c) => c.split(" "))]);
  const probe = await browser.newPage();
  const supported = await probe.evaluate(() => CSS.supports("corner-shape", "squircle"));
  await probe.close();
  test.skip(!supported, "this browser has no corner-shape");
  for (const [width, touch] of [[1440, false], [390, true]] as const) {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body>${cls.map((c, i) => `<div data-i="${i}" class="block w-10 h-10 ${c}"></div>`).join("")}</body></html>`);
    const out = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-i]")].map((el) => getComputedStyle(el).cornerShape));
    await context.close();
    out.forEach((shape, i) => (NOT_CAPSULES.includes(cls[i]) ? expect(shape, `${width}: ${cls[i]}`).toMatch(SQUIRCLE) : expect(shape, `${width}: ${cls[i]}`).not.toMatch(SQUIRCLE)));
  }
});

test("a responsive capsule or a circle (md:rounded-full, rounded-[50%]) is not squircled even though its class name contains rounded-", async ({ page }) => {
  await page.setContent("<!doctype html><div></div>");
  test.skip(!(await page.evaluate(() => CSS.supports("corner-shape", "squircle"))), "this browser has no corner-shape");
  await load(page);
  const shape = await read(page, "cornerShape");
  expect(shape["md:rounded-full"]).not.toMatch(SQUIRCLE);
  expect(shape["rounded-[50%]"]).not.toMatch(SQUIRCLE);
});

test("a rounded-control that is a capsule on touch (Button, Toggle, ToggleGroup) is a squircle at a pointer and round under touch", async ({ browser }) => {
  const cls = ["rounded-control pointer-coarse:max-sm:rounded-full", "rounded-control semi-touch:rounded-full"];
  const sheet = await classCss(process.cwd(), ["block", "w-10", "h-10", ...cls.flatMap((c) => c.split(" "))]);
  const shapes = async (width: number, touch: boolean) => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${sheet}</style></head><body>${cls.map((c, i) => `<div data-i="${i}" class="block w-10 h-10 ${c}"></div>`).join("")}</body></html>`);
    test.skip(!(await page.evaluate(() => CSS.supports("corner-shape", "squircle"))), "this browser has no corner-shape");
    const out = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-i]")].map((el) => ({ shape: getComputedStyle(el).cornerShape, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) })));
    await context.close();
    return out;
  };
  for (const s of await shapes(1440, false)) { expect(s.shape).toMatch(SQUIRCLE); expect(s.radius).toBeLessThan(20); }
  for (const s of await shapes(390, true)) { expect(s.shape, JSON.stringify(s)).not.toMatch(SQUIRCLE); expect(s.radius).toBeGreaterThan(1000); }
});

test("FIELD_INPUT is pinned: 34px at a pointer (from 640px), 44px under touch (below 640px)", async ({ page }) => {
  const all = await constants();
  const sheet = await classCss(process.cwd(), [all.FIELD_INPUT, "block"]);
  for (const [width, h] of [[1440, "34"], [390, "44"]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await renderConstants(page, sheet, { FIELD_INPUT: all.FIELD_INPUT }, {});
    expect((await constantSizes(page)).FIELD_INPUT, `${width}`).toMatch(new RegExp(` h ${h}(?=$| )`));
  }
});

// POLICY (v1.13.0, one release unit): the control height is the control size tier (#383): 34px, and 28px where compact
// density picks the small tier. The legacy text-size opt-out follows the same tiers, not the old 28.8 / 32 / 36.
test("control heights are 34px, 28px under compact, with and without the legacy opt-out: h-control, FIELD_INPUT and MODAL_CLOSE", async ({ page }) => {
  const all = await constants();
  const names = ["FIELD_INPUT", "MODAL_CLOSE"];
  const sheet = await classCss(process.cwd(), [...names.map((n) => all[n]), "h-control", "block"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const html of [{}, { "data-density": "compact" }, { "data-text-size": "legacy" }, { "data-text-size": "legacy", "data-density": "compact" }]) {
    const want = "data-density" in html ? 28 : 34;
    await renderConstants(page, sheet, Object.fromEntries(names.map((n) => [n, all[n]])), html);
    const got = await constantSizes(page);
    for (const n of names) expect(got[n], `${JSON.stringify(html)} ${n}`).toMatch(new RegExp(` h ${want}(?=$| )`));
    const h = await page.evaluate(() => {
      const p = document.createElement("div");
      p.className = "h-control";
      document.body.append(p);
      return p.getBoundingClientRect().height;
    });
    expect(h, `${JSON.stringify(html)} h-control`).toBe(want);
  }
});

// ---------- #361: capsule on touch, SearchInput, concentric paddings (source-level: these are class strings) ----------
const text = (f: string) => readFileSync(f, "utf8");
const TOUCH_CAPSULE = "rounded-control pointer-coarse:max-sm:rounded-full semi-touch:rounded-full";

test("Button, Toggle and ToggleGroup are rounded-control at a pointer and a capsule under touch (pointer-coarse:max-sm: and semi-touch:)", () => {
  expect(text("styles/buttons.ts"), "buttonClass").toContain(TOUCH_CAPSULE);
  const toggle = text("src/Toggle.tsx");
  expect(toggle.split(TOUCH_CAPSULE).length - 1, "Toggle and ToggleGroup").toBeGreaterThanOrEqual(2);
  expect(toggle).toMatch(/bg-raised p-1 h-control[^"]*rounded-control pointer-coarse:max-sm:rounded-full semi-touch:rounded-full/);
});

test("SearchInput stays rounded-control (a field, not a capsule); SearchPill is the capsule", () => {
  const input = text("src/SearchInput.tsx");
  expect(input).toMatch(/bg-field border border-field-line rounded-control /);
  expect(input).not.toMatch(/bg-field border border-field-line rounded-full/);
  expect(text("src/SearchPill.tsx")).toMatch(/h-11[^"]*rounded-full bg-field/);
});

test("concentric paddings: a box inside a card or panel is inset by p-1 (control radius 8 inside card 12 / panel 16 = a 4px inset)", () => {
  const rows: [string, RegExp][] = [
    ["src/Chat.tsx", /rounded-card p-1 pl-2 focus-within/],
    ["src/hintSuggestions.tsx", /rounded-card shadow-overlay p-1"/],
    ["src/NavigationMenu.tsx", /rounded-card border border-line bg-panel p-1 shadow-overlay/],
    ["styles/appChrome.ts", /border border-line p-1 rounded-panel z-20/],
  ];
  for (const [f, re] of rows) expect(text(f), f).toMatch(re);
  expect(text("styles/appChrome.ts"), "the toolbar has no sm:p-1.5 step").not.toContain("sm:p-1.5");
});
