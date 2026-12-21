// node --test lint/test — prefers-contrast: more (#245): the ratios of tokens.json "contrast" and the block of tokens.css.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BRAND_TOKENS, CONTRAST_FILLS, CONTRAST_MEDIA, CONTRAST_SURFACES, contrastErrors, contrastPairs, contrastTokens, contrastRatio, ITEM_FILLS, resolveColor, TEXT_TIERS } from "../../scripts/token-css.mjs";
import { brandCss, generateBrand } from "../../brand/generate.mjs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const tokens = JSON.parse(read("tokens/tokens.json"));
const css = read("tokens/tokens.css");
const group = Object.entries(tokens.contrast).filter(([k]) => !k.startsWith("$"));
const worst = (theme, kind) => Math.min(...contrastPairs(tokens, theme).filter((p) => p.kind === kind).map((p) => p.ratio));

test("under increased contrast every text pair is 4.5:1 and every control border 3:1 on every surface and fill, both themes", () => {
  assert.deepEqual(contrastErrors(tokens), []);
  for (const f of ITEM_FILLS) assert.ok(CONTRAST_FILLS.includes(f), f);
  // every opaque semantic surface is in the list (panel-0 / 2 / 4 are canvas / app / panel)
  for (const k of ["canvas", "app", "panel", "field", "field-focus", "raised", "raised-2", "panel-1", "panel-3", "card", "card-field"]) assert.ok(CONTRAST_SURFACES.includes(`color-${k}`), k);
  // the lowest ratios, as docs/TOKENS.md gives them
  const low = Object.fromEntries(["dark", "light"].map((t) => [t, ["text", "border", "divider"].map((k) => (Math.floor(worst(t, k) * 100) / 100).toFixed(2))]));
  assert.deepEqual(low, { dark: ["5.67", "3.51", "2.33"], light: ["6.79", "4.32", "2.35"] });
});

test("secondary text moves up a tier, every line gets stronger, the focus ring does not get weaker, surfaces stay", () => {
  const t = contrastTokens(tokens);
  for (const theme of ["dark", "light"]) {
    const v = (k) => resolveColor(t, k, theme);
    assert.equal(v("color-text-muted")[0], tokens.semantic["color-text-body"][theme]);
    const on = (k, from) => contrastRatio(resolveColor(from, k, theme)[0], resolveColor(tokens, "color-panel", theme)[0]);
    assert.ok(on("color-text-faint", t) >= on("color-text-muted", tokens), "faint: at least muted's value without the setting");
    for (const [k, e] of group) if (e[theme]) assert.ok(k !== "color-text-strong" && !CONTRAST_SURFACES.includes(k), k);
    assert.deepEqual(v("color-focus"), resolveColor(tokens, "color-focus", theme));
  }
});

test("status and tone text are steps of their own palette (dark 200; light halfway between 900 and 950), status borders their text", () => {
  const at = (v) => resolveColor({ ...tokens, semantic: { x: { v } } }, "x", "v")[0];
  for (const [k, e] of group) {
    const text = /^color-(tone-[a-z]+|[a-z]+-fg)$/.test(k);
    if (!text && !/^color-(danger|success|warning|info)-border$/.test(k)) continue;
    const hue = /var\(--color-([a-z]+)-/.exec(tokens.semantic[k].dark)[1];
    const fg = `var(--semi-${k.replace("color-", "").replace("border", "fg")})`;
    const want = text ? [`var(--color-${hue}-200)`, `color-mix(in oklab, var(--color-${hue}-900), var(--color-${hue}-950))`].map(at) : [fg, fg];
    assert.deepEqual([e.dark, e.light], want, k);
  }
  const all = Object.keys(tokens.semantic).filter((k) => /^color-(tone-[a-z]+|(danger|success|warning|info)-(fg|border))$/.test(k));
  for (const k of all) assert.ok(tokens.contrast[k], `${k} has a contrast value`);
});

/** Declared --semi-* names of every contrast media block of tokens.css, and the text outside those blocks. */
function blocks() {
  const names = [];
  let rest = "";
  for (let i = 0; i < css.length; ) {
    const at = css.indexOf(CONTRAST_MEDIA, i);
    rest += css.slice(i, at < 0 ? undefined : at);
    if (at < 0) break;
    let end = css.indexOf("{", at) + 1;
    for (let depth = 1; depth; end++) depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
    names.push(...[...css.slice(at, end).matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));
    i = end;
  }
  return { names, rest };
}

test("the media block holds no brand token and nothing a kit's brand.css sets; outside it nothing reads the contrast values", () => {
  const { names, rest } = blocks();
  assert.ok(names.length > 60);
  const kit = generateBrand({ name: "Blue Co", package: "@blue/brand", primary: "#2563EB", secondary: "#FF8A00", fonts: { sans: "Inter" } }, { tokens });
  const set = new Set([...brandCss(kit.tokens, "").matchAll(/(--[a-z-]+):/g)].map((m) => m[1]));
  assert.ok(set.has("--semi-primary"));
  for (const n of names) {
    assert.ok(!set.has(n), `${n} is a kit's`);
    assert.ok(!BRAND_TOKENS.test(n.replace("--semi-", "color-")), `${n} is a brand token`);
  }
  // every semantic token a kit may own is refused by name
  for (const k of Object.keys(tokens.semantic).filter((k) => set.has(`--semi-${k.replace("color-", "")}`))) assert.ok(BRAND_TOKENS.test(k), k);
  assert.ok(!rest.includes("prefers-contrast") && !/--semi-[a-z-]+-(line|border|divider|hover|focus)-fill/.test(rest));
});

test("the block covers every theme scope, each selector doubled (wins over brand.css), dark before light before the system theme", () => {
  const block = css.slice(css.indexOf(CONTRAST_MEDIA), css.indexOf("/* --color-* runtime variables"));
  const selectors = [...block.matchAll(/^ {2}([^\n{}]+?)(,| \{)$/gm)].map((m) => m[1].trim());
  assert.deepEqual(selectors, [":root", '[data-theme="dark"]', '[data-theme="system"]', ".dark", '[data-theme="light"]', ".light", '[data-theme="system"]'].map((s) => s + s));
  assert.ok(css.indexOf(CONTRAST_MEDIA) > css.indexOf("@media (prefers-color-scheme: light)"));
  assert.ok(read("styles/scoped.css").includes("tokens/tokens.css"), "the scoped entry imports the same file");
});

test("the build refuses a brand token, a token without both themes, a weak line and a weak text", () => {
  const broken = (change) => { const t = structuredClone(tokens); change(t.contrast); return contrastErrors(t).join("\n"); };
  for (const k of ["color-primary", "color-primary-hover", "color-on-primary", "color-secondary", "color-on-secondary"])
    assert.match(broken((c) => (c[k] = { dark: "#ffffff", light: "#000000" })), new RegExp(`contrast ${k}: a brand token`));
  assert.match(broken((c) => (c["color-line"] = { dark: "#9a9a9a" })), /color-line: not a semantic token, or without/);
  assert.match(broken((c) => (c["color-nope"] = { dark: "#fff", light: "#000" })), /color-nope: not a semantic token/);
  assert.match(broken((c) => (c["color-line"].dark = "#8a8a8a")), /dark color-line on color-raised-2: 2\.\d+:1, needs 3:1/);
  assert.match(broken((c) => (c["color-text-faint"].light = "#656565")), /light color-text-faint on .* needs 4\.5:1/);
  assert.match(broken((c) => (c["color-text-strong"] = { dark: "#dddddd", light: "#222222" })), /color-focus on .*: weaker/);
});
