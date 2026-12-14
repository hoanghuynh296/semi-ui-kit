// node --test lint/test — the token build's AA check of the text tiers (scripts/token-css.mjs aaErrors).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aaErrors, aaPairs, composite, contrastRatio, ITEM_FILLS, PAGE_SURFACES, resolveColor, TEXT_TIERS } from "../../scripts/token-css.mjs";

const tokens = JSON.parse(readFileSync(new URL("../../tokens/tokens.json", import.meta.url), "utf8"));

test("every text tier reaches 4.5:1 on panel, app, canvas and card; all but faint also on card-field, raised and the item fills", () => {
  assert.deepEqual(aaErrors(tokens), []);
  assert.deepEqual(TEXT_TIERS, ["color-text-strong", "color-text-body", "color-text-muted", "color-text-faint"]);
  assert.deepEqual(PAGE_SURFACES, ["color-panel", "color-app", "color-canvas"]);
  const where = (t) => aaPairs(t).map(([s, f]) => (f ? `${f}/${s}` : s));
  assert.deepEqual(where("color-text-faint"), ["color-panel", "color-app", "color-canvas", "color-card"]);
  const muted = where("color-text-muted");
  for (const s of ["color-card", "color-card-field", "color-raised"]) assert.ok(muted.includes(s), s);
  for (const f of ITEM_FILLS) for (const b of ["color-panel", "color-card"]) assert.ok(muted.includes(`${f}/${b}`), `${f} over ${b}`);
});

test("a failing tier or a non-hex value is reported (and fails the build)", () => {
  const bad = structuredClone(tokens);
  bad.semantic["color-text-faint"].light = "#737373"; // 3.98:1 on the light canvas #ebebeb
  bad.semantic["color-text-muted"].dark = "var(--x)";
  const errors = aaErrors(bad);
  assert.ok(errors.some((e) => e.startsWith("light color-text-faint #737373 on color-canvas")), errors.join("\n"));
  assert.ok(errors.some((e) => e.includes("dark color-text-muted") && e.includes("#rrggbb")));
});

test("the 0.x faint value fails on the dark card (why 1.0 moved it)", () => {
  const old = structuredClone(tokens);
  Object.assign(old.semantic["color-text-muted"], { dark: "#ababab", light: "#636363" });
  Object.assign(old.semantic["color-text-faint"], { dark: "#858585", light: "#6a6a6a" });
  const errors = aaErrors(old);
  assert.ok(errors.some((e) => /^dark color-text-faint #858585 on color-card #232323: 4\.26:1/.test(e)), errors.join("\n"));
  // faint is not checked on card-field / raised / item fills
  assert.ok(!errors.some((e) => /color-text-faint .* on (color-card-field|color-raised|color-item)/.test(e)));
});

test("resolveColor: hex, var(--semi-*), color-mix in oklab (with transparent → alpha); composite paints it over a base", () => {
  assert.deepEqual(resolveColor(tokens, "color-panel", "light"), ["#ffffff", 1]);
  assert.deepEqual(resolveColor(tokens, "color-panel-4", "dark"), [tokens.semantic["color-panel"].dark, 1]);
  assert.deepEqual(resolveColor(tokens, "color-card", "dark"), ["#232323", 1]); // panel #1a1a1a 95% + white
  assert.deepEqual(resolveColor(tokens, "color-card", "light"), ["#f3f3f3", 1]); // app #fafafa 98% + black
  assert.deepEqual(resolveColor(tokens, "color-item-selected", "dark"), ["#ffffff", 0.09]);
  assert.deepEqual(resolveColor(tokens, "color-item-selected", "light"), ["#000000", 0.05]);
  assert.equal(composite(["#000000", 0.5], "#ffffff"), "#808080");
  assert.equal(resolveColor({ semantic: { a: { dark: "oklch(0.5 0 0)" } } }, "a", "dark"), null);
  const t = { semantic: { "color-a": { x: "#000000" }, "color-b": { x: "#ffffff" }, m: { x: "color-mix(in oklab, var(--semi-a), var(--semi-b))" } } };
  assert.equal(resolveColor(t, "m", "x")[0], "#636363"); // oklab L 0.5 → sRGB 0x63
});

test("contrastRatio is the WCAG ratio", () => {
  assert.equal(contrastRatio("#000000", "#ffffff").toFixed(1), "21.0");
  assert.equal(contrastRatio("#ffffff", "#ffffff"), 1);
});

test("light item fills are visible on the card and step hover < checked < selected", () => {
  const card = resolveColor(tokens, "color-card", "light")[0];
  const r = (f) => contrastRatio(composite(resolveColor(tokens, f, "light"), card), card);
  const [hover, checked, selected] = ["color-item-hover", "color-item-checked", "color-item-selected"].map(r);
  assert.ok(hover >= 1.05 && checked > hover + 0.015 && selected > checked + 0.015, `${hover} ${checked} ${selected}`);
});

test("1.0 buttons (#146): every variant's text on its fill, the count badge and the New tag reach 4.5:1 in both themes", async () => {
  const { buttonAaErrors, BUTTON_PAIRS } = await import("../../scripts/token-css.mjs");
  assert.deepEqual(buttonAaErrors(tokens), []);
  const names = BUTTON_PAIRS.map(([n]) => n);
  for (const v of ["subtle", "surface", "inverse", "main", "primary", "secondary", "disabled", "count badge", "new tag"]) assert.ok(names.includes(v), v);
  // main buttons are neutral (C-128); data-buttons="brand" re-points them at the brand, after every theme scope
  assert.equal(tokens.semantic["color-main-button"].dark, "var(--semi-inverted)");
  assert.equal(tokens.semantic["color-on-main-button"].light, "var(--semi-on-inverted)");
  const css = readFileSync(new URL("../../tokens/tokens.css", import.meta.url), "utf8");
  assert.ok(css.indexOf('[data-buttons="brand"]') > css.lastIndexOf("--semi-main-button: var(--semi-inverted)"));
  // the New tag is neutral: the strong text on the track fill, whatever the brand
  assert.equal(tokens.semantic["color-new-tag"].dark, "var(--semi-track)");
  assert.equal(tokens.semantic["color-on-new-tag"].light, "var(--semi-text-strong)");
  // a light primary: the check still passes once on-primary is picked (the generator picks it; here a dark one)
  const light = structuredClone(tokens);
  light.semantic["color-primary"] = { dark: "#ffd400", light: "#ffd400" };
  light.semantic["color-primary-hover"] = { dark: "#ffe04d", light: "#ffe04d" };
  light.semantic["color-on-primary"] = { dark: "#0c0d0e", light: "#0c0d0e" };
  assert.deepEqual(buttonAaErrors(light), []);
  // without a brand secondary, secondary is the primary
  assert.equal(tokens.semantic["color-secondary"].dark, "var(--semi-primary)");
  assert.equal(tokens.semantic["color-on-secondary"].light, "var(--semi-on-primary)");
});
