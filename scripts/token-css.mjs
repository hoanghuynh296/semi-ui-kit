// Used by scripts/build-tokens.mjs (tokens.css), the foundations script, the brand generator and the tests. No Node
// imports.

/**
 * Font sizes are written in px in tokens.json (easy to read) and emitted in rem, so text follows the browser's default
 * font size setting (WCAG 1.4.4): 14px → 0.875rem at the default 16px. Line heights are unitless and stay.
 */
export const toRem = (key, v) => (/^text-[a-z-]+$/.test(key) && /^\d+(\.\d+)?px$/.test(v) ? `${+(parseFloat(v) / 16).toFixed(4)}rem` : v);

/** The product's text sizes (tokens.json product.textSize): ["dense", "standard"]. */
export const textSizeIds = (tokens) => Object.keys(tokens.product.textSize).filter((k) => !k.startsWith("$"));
/** The text size of an app whose <html> sets none, or a value that is none of textSizeIds (product.textSize.$default). */
export const textSizeDefault = (tokens) => tokens.product.textSize.$default;
/** The value on <html> that keeps v1.4.0's sizes and behaviour (product.textSize.$optOut). On a wrapper it does nothing. */
export const textSizeOptOut = (tokens) => tokens.product.textSize.$optOut;
/**
 * <html> under the default text size, `except` the values (besides the opt-out) that are not it: one class of
 * specificity, as [data-text-size="dense"] (#287), so an app's own later :root rule still wins and density, type scale
 * and the step-down below sm (same specificity, earlier) do not.
 */
export const defaultRoot = (tokens, except = []) => `:root:where(:not(${[textSizeOptOut(tokens), ...except].map((v) => `[data-text-size="${v}"]`).join(", ")}))`;
/**
 * Where a text size is on, as one selector list for :where() (no specificity): `self` the element itself, `inside` its
 * descendants, or both. <html> without the opt-out counts as the default text size.
 */
export function textSizeScopes(tokens, { self = true, inside = true } = {}) {
  const root = `:root:not([data-text-size="${textSizeOptOut(tokens)}"])`;
  const on = [root, ...textSizeIds(tokens).map((id) => `[data-text-size="${id}"]`)];
  return [...(self ? on : []), ...(inside ? on.map((s) => `${s} *`) : [])].join(", ");
}

/** "15px/22px" → { size: 15, line: 22 }; "16px" → { size: 16, line: null } (the token keeps its own line height). */
const parseSize = (v) => {
  const m = /^(\d+(?:\.\d+)?)px(?:\/(\d+(?:\.\d+)?)px)?$/.exec(v);
  if (!m) throw new Error(`product.textSize: "${v}" must be "<px>px" or "<px>px/<px>px"`);
  return { size: +m[1], line: m[2] ? +m[2] : null };
};

/** The size table of one text size: { "text-ui": { size, line } … } for "desktop" or "touch" ($shared + its own). */
export function textSizeTable(tokens, id, device) {
  const ts = tokens.product.textSize;
  const merged = { ...ts.$shared[device], ...(ts[id][device] ?? {}) };
  for (const k of Object.keys(merged)) if (!tokens.type[k]) throw new Error(`product.textSize: ${k} is not a type token`);
  return Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, parseSize(v)]));
}

/** Compact density under a text size: its own sizes on desktop, the plain table on touch. */
export function textSizeCompact(tokens, id, device) {
  const own = tokens.product.textSize.$compact.desktop;
  const table = textSizeTable(tokens, id, device);
  return Object.fromEntries(Object.keys(own).map((k) => [k, device === "desktop" ? parseSize(own[k]) : table[k]]));
}

/**
 * The contrast type scale under a text size, on touch: each heading keeps contrast's size and line height, unless the
 * table's is larger (hero and tab-xl below sm, where contrast steps down). `line: null` = the token's own line height.
 */
export function textSizeContrast(tokens, id, belowSm) {
  const table = textSizeTable(tokens, id, "touch");
  return Object.fromEntries(
    Object.entries(tokens.product.typeScale.contrast.sizes).map(([k, v]) => {
      const size = parseFloat((belowSm && tokens.type[k].below?.sm) || v);
      return [k, table[k] && table[k].size > size ? table[k] : { size, line: null }];
    }),
  );
}

/** A shape token's value where it is used: the control sizes are never under the touch target (44px) a text size publishes on touch (under the opt-out: 0px, so the token itself). */
export const shapeValue = (tokens, key) => (tokens.product.textSize.$target.raises.includes(key) ? `max(var(--semi-${key}), var(--semi-touch-target, 0rem))` : `var(--semi-${key})`);

/**
 * CSS of the product's text size (data-text-size, #249). <html> that sets nothing, or a value that is not a text size,
 * gets the default one (#287); only the opt-out on <html> keeps every rule off, as v1.4.0 did. Density, type scale and text size may sit on <html> or on any wrapper, in any nesting: a text size publishes
 * the sizes each combination takes as --semi-<token>-<compact|contrast|even>, and the combination's rules (one more
 * attribute, so they win over a lone [data-density] / [data-type-scale]) read the nearest text size's.
 */
/** Shape tokens a control size tier replaces (#383): a scope that sets the shape again (:root, [data-theme], a Lab draft)
 * keeps the tier it sits in. */
export const TIERED = { "spacing-control": "control-tier", "spacing-field": "control-tier", "spacing-row": "row-tier" };
export const tiered = (key, value) => (TIERED[key] ? `var(--${TIERED[key]}, ${value})` : value);
/** The shape value of a tiered token by itself (--semi-shape-<key>), set wherever the shape is: the regular tier reads it,
 * so a Lab draft reaches an element with a density or pinned regular too. */
export const shapeBases = (values) => Object.keys(TIERED).map((k) => `  --semi-shape-${k}: ${values[k]};\n`).join("");

/** Gives every declaration of text-ui a twin (--semi-base-text-ui): a regular / large control size region nested in a small
 * one (which reads text-control) takes the product's text back from it (#383). */
export const withTextBase = (css) =>
  css.replace(/^([ \t]*)--(text-ui(?:--line-height)?): ([^;]+);(.*)$/gm, (line, indent, name, value) => `${line}\n${indent}--semi-base-${name}: ${value};`);

export function textSizeCss(tokens) {
  const ids = textSizeIds(tokens);
  const def = textSizeDefault(tokens);
  if (!ids.includes(def)) throw new Error(`product.textSize.$default: "${def}" is not one of ${ids.join(", ")}`);
  if (ids.includes(textSizeOptOut(tokens))) throw new Error(`product.textSize.$optOut: "${textSizeOptOut(tokens)}" is a text size`);
  // a text size on any element, or <html> without the opt-out (the default); each value's own rule takes <html> too when it is the default
  const any = `:is(${[...ids.map((id) => `[data-text-size="${id}"]`), defaultRoot(tokens)].join(", ")})`;
  const one = (id) => (id === def ? `:is([data-text-size="${id}"], ${defaultRoot(tokens, ids.filter((x) => x !== def))})` : `[data-text-size="${id}"]`);
  const both = (attr) => [`${any}${attr}`, `${any} ${attr}`, `${attr} ${any}`].join(",\n");
  const rem = (px) => `${+(px / 16).toFixed(4)}rem`;
  const own = (k) => tokens.type[`${k}--line-height`];
  // sizes of a table as declarations; `to` renames the variable, `lines`: also write a line height the table leaves out
  const decls = (table, { suffix = "", lines = false } = {}) =>
    Object.entries(table).flatMap(([k, { size, line }]) => {
      const name = suffix ? `--semi-${k}-${suffix}` : `--${k}`;
      const lh = line ? `calc(${line} / ${size})` : lines ? own(k) : null;
      return [`${name}: ${rem(size)};`, ...(lh ? [`${name}--line-height: ${lh};`] : [])];
    });
  const read = (keys, suffix, lines = true) => keys.flatMap((k) => [`--${k}: var(--semi-${k}-${suffix});`, ...(lines ? [`--${k}--line-height: var(--semi-${k}-${suffix}--line-height);`] : [])]);
  const rule = (sel, lines, pad = "") => (lines.length ? `${pad}${sel.split("\n").join(`\n${pad}`)} {\n${lines.map((l) => `${pad}  ${l}`).join("\n")}\n${pad}}\n` : "");
  // what every text size shares goes on one rule, what differs on its own
  const perId = (of, pad) => {
    const all = ids.map((id) => of(id));
    const shared = all[0].filter((l) => all.every((x) => x.includes(l)));
    return rule(any, shared, pad) + ids.map((id, i) => rule(one(id), all[i].filter((l) => !shared.includes(l)), pad)).join("");
  };
  const compactKeys = Object.keys(tokens.product.textSize.$compact.desktop);
  const contrastKeys = Object.keys(tokens.product.typeScale.contrast.sizes);
  const belowKeys = Object.keys(tokens.type).filter((k) => tokens.type[k].below?.sm);
  const icons = (id, device) => iconRoles(tokens).flatMap((k) => [`--semi-${k}: ${rem(iconSize(tokens, k, id, device))};`, ...(device === "desktop" ? [`--semi-${k}-stroke: ${tokens.icon[k].stroke};`] : [])]);
  const pick = (table, keys) => Object.fromEntries(keys.map((k) => [k, table[k]]));
  let css = `/* Product: text size (data-text-size="${ids.join("|")}"; nothing set or an unknown value on <html> = ${def}, "${textSizeOptOut(tokens)}" on <html> = v1.4.0): ${ids.map((id) => `${id} = ${tokens.product.textSize[id].note}`).join(" · ")} */\n`;
  css += perId((id) => [...decls(textSizeTable(tokens, id, "desktop")), ...decls(textSizeCompact(tokens, id, "desktop"), { suffix: "compact", lines: true }), ...icons(id, "desktop")], "");
  css += rule(both('[data-density="compact"]'), read(compactKeys, "compact"));
  css += `@media ${tokens.product.textSize.$touch} {\n`;
  // the touch target, and the public control sizes re-read where the text size is set (a kit's larger size stays)
  const { value, raises } = tokens.product.textSize.$target;
  css += rule(any, [`--semi-touch-target: ${rem(parseFloat(value))};`, ...raises.map((k) => `--${k}: ${shapeValue(tokens, k)};`)], "  ");
  css += perId(
    (id) => [
      ...decls(textSizeTable(tokens, id, "touch")),
      ...decls(textSizeCompact(tokens, id, "touch"), { suffix: "compact", lines: true }),
      ...decls(pick(textSizeTable(tokens, id, "touch"), belowKeys), { suffix: "even" }).filter((l) => !/--line-height/.test(l)),
      ...decls(textSizeContrast(tokens, id, false), { suffix: "contrast", lines: true }),
      ...icons(id, "touch"),
    ],
    "  ",
  );
  css += rule(both('[data-type-scale="contrast"]'), read(contrastKeys, "contrast"), "  ");
  css += `}\n@media (width < 40rem) {\n`;
  css += perId((id) => decls(pick(textSizeContrast(tokens, id, true), belowKeys), { suffix: "contrast", lines: true }), "  ");
  // a type scale inside a text size: the step-down of [data-type-scale] below sm does not apply, the table's sizes do
  css += rule(`${any} [data-type-scale]:not([data-type-scale="contrast"])`, read(belowKeys, "even", false), "  ");
  return withTextBase(css + "}\n\n");
}

/** The icon roles (tokens.json icon): ["icon-xs", "icon-sm" …]. */
export const iconRoles = (tokens) => Object.keys(tokens.icon).filter((k) => !k.startsWith("$"));
/** A role's box in px under a text size, on "desktop" or "touch". */
export const iconSize = (tokens, role, id, device) => {
  const v = tokens.icon[role][device];
  return parseFloat(typeof v === "object" ? v[id] : v);
};
/**
 * The icon utilities (#248). Only a text size sets --semi-icon-<role>, so under the opt-out the role is the size the icon
 * had on v1.4.0: the role's own, or the call site's (icon-unset-*). The stroke also needs the text size: under the opt-out
 * the svg's stroke-width attribute counts. One class of specificity and Tailwind's order of size-*: a w-*, h-*, size-* or stroke-*
 * next to it wins.
 */
export function iconUtilities(tokens) {
  const inside = textSizeScopes(tokens);
  return (
    iconRoles(tokens)
      .map((k) => {
        const box = `var(--semi-${k}, var(--semi-icon-unset, --spacing(${tokens.icon[k].unset})))`;
        return `/* ${tokens.icon[k].note} */\n@utility ${k} {\n  --tw-sort: size;\n  width: ${box};\n  height: ${box};\n  &:where(${inside}) {\n    stroke-width: calc(var(--semi-icon-stroke, var(--semi-${k}-stroke)) * var(--semi-icon-weight, 1));\n  }\n}\n\n`;
      })
      .join("") + `/* The size of one icon under the text size opt-out, when it is not its role's (icon-unset-4 = 16px) */\n@utility icon-unset-* {\n  --semi-icon-unset: --spacing(--value(number));\n}\n\n`
  );
}

/** Style tokens that are a utility of their own instead of a Tailwind theme variable: key → [utility, CSS property]. */
export const UTILITY_KEYS = { "card-border": ["border-card", "border"] };

/** The selectors the shape block (tokens.json "shape") sets its --semi-* variables on. */
export const SHAPE_SELECTORS = [":root", "[data-theme]"];

/** The text tiers and the page surfaces they must reach AA (4.5:1) on in their own theme. */
export const TEXT_TIERS = ["color-text-strong", "color-text-body", "color-text-muted", "color-text-faint"];
export const PAGE_SURFACES = ["color-panel", "color-app", "color-canvas"];
/** Surfaces every tier but text-faint must reach AA on (text-faint: page surfaces and the card only). */
export const CARD_SURFACES = ["color-card", "color-card-field", "color-raised"];
/** Translucent item fills (hover / selected / checked rows): checked composited over the panel and over the card. */
export const ITEM_FILLS = ["color-item-hover", "color-item-selected", "color-item-checked"];
export const ITEM_BASES = ["color-panel", "color-card"];
/** Where each tier is checked: [surface, fill over it or null]. */
export const aaPairs = (tier) => [
  ...PAGE_SURFACES.map((s) => [s, null]),
  ["color-card", null],
  ...(tier === "color-text-faint"
    ? []
    : [...CARD_SURFACES.slice(1).map((s) => [s, null]), ...ITEM_BASES.flatMap((b) => ITEM_FILLS.map((f) => [b, f]))]),
];

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const rgbOf = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255);
const hexOf = (rgb) => `#${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("")}`;
const toOklab = (hex) => {
  const [r, g, b] = rgbOf(hex).map(lin);
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const fromOklab = ([L, a, b]) => {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((x) => x ** 3);
  return hexOf(
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(gam),
  );
};

/**
 * A semantic token's value in a theme as [#rrggbb, alpha]: a hex, var(--semi-<name>) of another token, or
 * color-mix(in oklab, A [p%], B [q%]) of those (with `transparent`: A at that alpha). Null when it is something else.
 */
export function resolveColor(tokens, key, theme, seen = []) {
  if (seen.includes(key)) return null;
  const raw = tokens.semantic[key]?.[theme];
  return raw == null ? null : resolveValue(tokens, raw.trim(), theme, [...seen, key]);
}
function resolveValue(tokens, v, theme, seen) {
  if (/^#[0-9a-f]{6}$/i.test(v)) return [v.toLowerCase(), 1];
  if (v === "transparent") return ["#000000", 0];
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(v);
  if (rgba) return [hexOf(rgba.slice(1, 4).map((c) => c / 255)), +rgba[4]];
  const ref = /^var\(--semi-([a-z0-9-]+)\)$/.exec(v);
  if (ref) return resolveColor(tokens, `color-${ref[1]}`, theme, seen);
  // a palette colour (var(--color-rose-500)): tokens.json palette / gray / status, hex or oklch
  const pal = /^var\(--color-([a-z]+-\d{2,3})\)$/.exec(v);
  if (pal) {
    const hex = tokens.palette?.[`color-${pal[1]}`] ?? tokens.gray?.[`color-${pal[1]}`] ?? tokens.status?.[`color-${pal[1]}`];
    const h = typeof hex === "object" ? hex?.value : hex;
    if (/^#[0-9a-f]{6}$/i.test(h ?? "")) return [h.toLowerCase(), 1];
    const ok = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(h ?? "");
    if (!ok) return null;
    const [L, c, a] = [ok[1] / 100, +ok[2], (ok[3] * Math.PI) / 180];
    return [fromOklab([L, c * Math.cos(a), c * Math.sin(a)]), 1];
  }
  const mix = /^color-mix\(in oklab,\s*(.+?)(?:\s+([\d.]+)%)?\s*,\s*(.+?)(?:\s+([\d.]+)%)?\s*\)$/.exec(v);
  if (!mix) return null;
  const [A, B] = [resolveValue(tokens, mix[1], theme, seen), resolveValue(tokens, mix[3], theme, seen)];
  if (!A || !B) return null;
  let [p, q] = [mix[2], mix[4]].map((x) => (x == null ? null : +x / 100));
  if (p == null && q == null) p = q = 0.5;
  else if (p == null) p = 1 - q;
  else if (q == null) q = 1 - p;
  const [pa, pb] = [(p / (p + q)) * A[1], (q / (p + q)) * B[1]]; // premultiplied weights
  const alpha = pa + pb;
  if (alpha === 0) return ["#000000", 0];
  const [la, lb] = [toOklab(A[0]), toOklab(B[0])];
  return [fromOklab(la.map((x, i) => (x * pa + lb[i] * pb) / alpha)), alpha];
}
/** A translucent colour [hex, alpha] painted over an opaque #rrggbb (sRGB source-over, as the browser composites). */
export const composite = ([hex, a], base) => hexOf(rgbOf(hex).map((c, i) => c * a + rgbOf(base)[i] * (1 - a)));

const lum = (hex) => {
  const [r, g, b] = rgbOf(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio of two #rrggbb colours. */
export const contrastRatio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** Surfaces a button or a New tag sits on: the page surfaces and the card. */
export const MARK_BASES = [...PAGE_SURFACES, "color-card"];
/** Each button variant's text on its fill (1.0, #146), checked like the text tiers: [variant, text token, fill token]. */
export const BUTTON_PAIRS = [
  ["subtle", "color-text-strong", "color-subtle-button"],
  ["subtle hover", "color-text-strong", "color-tint-hover"],
  ["surface", "color-text-strong", "color-raised"],
  ["surface hover", "color-text-strong", "color-raised-2"],
  ["inverse", "color-on-inverted", "color-inverted"],
  ["inverse hover", "color-on-inverted", "color-inverted-hover"],
  ["main", "color-on-main-button", "color-main-button"],
  ["main hover", "color-on-main-button", "color-main-button-hover"],
  ["outline / ghost hover", "color-text-strong", "color-item-hover"],
  ["ghost", "color-text-body", null],
  ["primary", "color-on-primary", "color-primary"],
  ["primary hover", "color-on-primary", "color-primary-hover"],
  ["secondary", "color-on-secondary", "color-secondary"],
  ["secondary hover", "color-on-secondary", "color-secondary-hover"],
  ["disabled", "color-text-muted", "color-subtle-button"],
  ["danger", "color-on-solid", "color-danger-fill"],
  ["danger hover", "color-on-solid", "color-danger-fill-hover"],
  ["danger-subtle", "color-danger-fg", "color-danger-bg"],
  ["danger-subtle hover", "color-danger-fg", "color-danger-bg-hover"],
  ["count badge", "color-on-primary", "color-primary"],
  ["new tag", "color-on-new-tag", "color-new-tag"],
];

/** BUTTON_PAIRS below 4.5:1 in either theme, over every MARK_BASES surface (a translucent fill composited over it). */
export function buttonAaErrors(tokens) {
  const errors = [];
  for (const theme of ["dark", "light"])
    for (const [name, fgKey, fillKey] of BUTTON_PAIRS)
      for (const b of MARK_BASES) {
        const fg = resolveColor(tokens, fgKey, theme);
        const base = resolveColor(tokens, b, theme);
        const fill = fillKey ? resolveColor(tokens, fillKey, theme) : null;
        if (!fg || fg[1] !== 1 || !base || base[1] !== 1 || (fillKey && !fill)) {
          errors.push(`${theme} button ${name}: ${fgKey} on ${fillKey ?? b} does not resolve to a colour`);
          continue;
        }
        const over = fill ? composite(fill, base[0]) : base[0];
        const r = contrastRatio(fg[0], over);
        if (r < 4.5) errors.push(`${theme} button ${name}: ${fgKey} ${fg[0]} on ${fillKey ?? ""} over ${b} ${over}: ${r.toFixed(2)}:1`);
      }
  return errors;
}

/**
 * Every text tier × surface × theme pair of tokens.json below 4.5:1, as messages: all tiers on panel / app / canvas
 * and card; strong / body / muted also on card-field, raised and the item fills (hover / selected / checked) over the
 * panel and over the card. Tiers must be plain hex; a surface must resolve (hex, var(--semi-*), color-mix in oklab).
 */
export function aaErrors(tokens) {
  const sem = tokens.semantic;
  const errors = [];
  for (const theme of ["dark", "light"])
    for (const t of TEXT_TIERS)
      for (const [s, fill] of aaPairs(t)) {
        const fg = sem[t]?.[theme];
        const where = fill ? `${fill} over ${s}` : s;
        const base = resolveColor(tokens, s, theme);
        const over = fill ? resolveColor(tokens, fill, theme) : null;
        if (!/^#[0-9a-f]{6}$/i.test(fg ?? "") || !base || base[1] !== 1 || (fill && !over)) {
          errors.push(`${theme} ${t} on ${where}: both must be #rrggbb or resolve to one (got ${fg} on ${fill ? sem[fill]?.[theme] + " over " : ""}${sem[s]?.[theme]})`);
          continue;
        }
        const bg = over ? composite(over, base[0]) : base[0];
        const r = contrastRatio(fg, bg);
        if (r < 4.5) errors.push(`${theme} ${t} ${fg} on ${where} ${bg}: ${r.toFixed(2)}:1`);
      }
  return errors.concat(buttonAaErrors(tokens));
}

// ── prefers-contrast: more (tokens.json "contrast", #245) ────────────────────────────────────────────────────────

/** Not under forced colours: there the system's own colours apply, as before. */
export const CONTRAST_MEDIA = "@media (prefers-contrast: more) and (forced-colors: none)";
/** Tokens a brand owns: the contrast group may not name them. */
export const BRAND_TOKENS = /^color-(on-)?(primary|secondary)(-hover)?$/;
const contrastEntries = (tokens) => Object.entries(tokens.contrast).filter(([k]) => !k.startsWith("$"));

/** tokens with the contrast values in place: what resolveColor and the AA checks read under the setting. */
export function contrastTokens(tokens) {
  const semantic = { ...tokens.semantic };
  for (const [k, { dark, light }] of contrastEntries(tokens)) semantic[k] = { ...semantic[k], ...(dark ? { dark, light } : {}) };
  return { ...tokens, semantic };
}

/** Lines: bg-<line> on a button or link is a fill with text on it (bg-line while pressed), so there it keeps its value. */
const isLine = (key) => /-(line|divider|border)(-|$)/.test(key) && !/control-line/.test(key);
const FILLED = 'button, a, [role="button"]';
const name = (key) => key.replace(/^color-/, "");

/**
 * The contrast block of tokens.css: the overridden source variables in every theme scope (and --semi-<line>-fill, a
 * line's value without the setting). Each selector is doubled, so it wins over a brand.css (or an app's :root rule) that
 * sets one of these neutrals, and it names no brand token.
 */
export function contrastCss(tokens) {
  const vars = (theme) =>
    contrastEntries(tokens)
      .filter(([, e]) => e[theme])
      .flatMap(([k, e]) => [`    --semi-${name(k)}: ${e[theme]};`, ...(isLine(k) ? [`    --semi-${name(k)}-fill: ${tokens.semantic[k][theme]};`] : [])])
      .join("\n");
  const rule = (selectors, theme) => `  ${selectors.map((s) => s + s).join(",\n  ")} {\n${vars(theme)}\n  }\n`;
  return (
    `/* Increase contrast (tokens.json "contrast", #245): stronger lines and secondary text in both themes; no surface and no brand token changes */\n${CONTRAST_MEDIA} {\n` +
    rule([":root", '[data-theme="dark"]', '[data-theme="system"]', ".dark"], "dark") +
    rule(['[data-theme="light"]', ".light"], "light") +
    `}\n${CONTRAST_MEDIA} and (prefers-color-scheme: light) {\n${rule(['[data-theme="system"]'], "light")}}\n\n`
  );
}

/**
 * bg-<token> keeps its theme colour and, under the setting, takes another one on the elements named. No added specificity:
 * --tw-sort puts the rule right after the background colours of its variant, so an app's `max-sm:bg-…` still wins.
 */
export function contrastUtilities(tokens) {
  const on = ([k, e]) => ({ ...(isLine(k) ? { [FILLED]: `var(--semi-${name(k)}-fill)` } : {}), ...e.on });
  return contrastEntries(tokens)
    .map((entry) => [entry[0], Object.entries(on(entry))])
    .filter(([, rules]) => rules.length)
    .map(([k, rules]) => `@utility bg-${name(k)} {\n  --tw-sort: background-image;\n  ${CONTRAST_MEDIA} {\n${rules.map(([sel, v]) => `    &:where(${sel}) {\n      background-color: ${v};\n    }\n`).join("")}  }\n}\n\n`)
    .join("");
}

/** Every surface of the contrast checks, and the fills painted over them (raised-2, the active pill, has none). */
export const CONTRAST_SURFACES = ["canvas", "panel-1", "app", "panel-3", "panel", "card", "card-field", "field", "field-focus", "raised", "raised-2"].map((s) => `color-${s}`);
export const CONTRAST_FILLS = [null, ...ITEM_FILLS, "color-tint", "color-tint-hover", "color-subtle-button"];
/** Borders of controls (3:1 under the setting). color-line is one: switches, icon buttons and drop zones draw it. */
export const CONTROL_LINES = ["line", "line-hover", "field-line", "field-line-focus", "outline-line", "control-line", "control-line-hover", "danger-border", "success-border", "warning-border", "info-border", "focus"].map((s) => `color-${s}`);
const statusTokens = (tokens) => Object.keys(tokens.semantic).filter((k) => /^color-(tone-[a-z]+|(danger|success|warning|info)-fg)$/.test(k));

/** Every pair checked under the setting, in one theme: { kind, fg, on, ratio, min }. */
export function contrastPairs(tokens, theme) {
  const t = contrastTokens(tokens);
  const solid = (key) => {
    const c = resolveColor(t, key, theme);
    if (!c || c[1] !== 1) throw new Error(`${theme} ${key} does not resolve to an opaque colour`);
    return c[0];
  };
  const grounds = CONTRAST_SURFACES.flatMap((s) =>
    CONTRAST_FILLS.filter((f) => !f || s !== "color-raised-2").map((f) => [f ? `${f} over ${s}` : s, f ? composite(resolveColor(t, f, theme), solid(s)) : solid(s)]),
  );
  const pairs = [];
  for (const k of TEXT_TIERS) for (const [on, bg] of grounds) pairs.push({ kind: "text", fg: k, on, min: 4.5, ratio: contrastRatio(solid(k), bg) });
  for (const k of statusTokens(t)) {
    // on the surface, and on its own tint (a badge, a status pill, a toast, a danger button and its hover) over it
    const palette = /var\(--color-([a-z]+)-/.exec(tokens.semantic[k][theme])[1];
    const tint = resolveValue(t, `var(--color-${palette}-500)`, theme, [])[0];
    for (const [on, bg] of grounds)
      for (const a of [0, 0.1, 0.12, 0.15, 0.18]) pairs.push({ kind: "text", fg: k, on: a ? `its ${a * 100}% tint over ${on}` : on, min: 4.5, ratio: contrastRatio(solid(k), a ? composite([tint, a], bg) : bg) });
  }
  for (const k of CONTROL_LINES) for (const [on, bg] of grounds) pairs.push({ kind: "border", fg: k, on, min: 3, ratio: contrastRatio(solid(k), bg) });
  for (const [on, bg] of grounds) pairs.push({ kind: "divider", fg: "color-divider", on, min: 2, ratio: contrastRatio(composite(resolveColor(t, "color-divider", theme), bg), bg) });
  // a button filled with a line keeps today's fill: the text on it
  for (const [fg, fill] of [...["color-text-strong", "color-text-body", "color-text-muted"].flatMap((k) => [[k, "color-line"], [k, "color-line-hover"]]), ["color-danger-fg", "color-danger-border"]])
    for (const s of CONTRAST_SURFACES.slice(0, -1)) pairs.push({ kind: "text", fg, on: `a ${fill} fill over ${s}`, min: 4.5, ratio: contrastRatio(solid(fg), composite(resolveColor(tokens, fill, theme), solid(s))) });
  return pairs;
}

/** The contrast group's problems: a brand or unknown token, a focus ring weaker than before, a pair below its ratio. */
export function contrastErrors(tokens) {
  const errors = [];
  for (const [k, e] of contrastEntries(tokens)) {
    if (BRAND_TOKENS.test(k)) errors.push(`contrast ${k}: a brand token keeps its value`);
    else if (!tokens.semantic[k] || (!e.on && !(e.dark && e.light))) errors.push(`contrast ${k}: not a semantic token, or without dark and light`);
  }
  if (errors.length) return errors;
  const t = contrastTokens(tokens);
  for (const theme of ["dark", "light"]) {
    for (const p of contrastPairs(tokens, theme)) if (p.ratio < p.min) errors.push(`contrast ${theme} ${p.fg} on ${p.on}: ${p.ratio.toFixed(2)}:1, needs ${p.min}:1`);
    for (const s of CONTRAST_SURFACES) {
      const [before, after] = [tokens, t].map((x) => contrastRatio(resolveColor(x, "color-focus", theme)[0], resolveColor(x, s, theme)[0]));
      if (after < before) errors.push(`contrast ${theme} color-focus on ${s}: weaker than without the setting`);
    }
  }
  return errors.concat(aaErrors(t).map((e) => `contrast ${e}`));
}
