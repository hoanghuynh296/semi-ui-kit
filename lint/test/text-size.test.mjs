// node --test lint/test — the product's text size (data-text-size, #249): the tokens, the generated CSS, semi-lint's
// warnings. The computed sizes (nothing set = dense, #287; "legacy" on <html> = v1.4.0; the table per device) are in
// tests/text-size.spec.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { iconRoles, iconUtilities, textSizeCompact, textSizeContrast, textSizeCss, textSizeDefault, textSizeIds, textSizeOptOut, textSizeScopes, textSizeTable } from "../../scripts/token-css.mjs";
import { BRAND_ICONS, HARD, iconSizeLines, RATCHET, scan, TEXT_SIZE_DEFAULT, TEXT_SIZE_OPT_OUT, TEXT_SIZES, WARN } from "../semi-lint.mjs";
import { lintSample } from "./text-size-app.mjs";

const root = join(import.meta.dirname, "../..");
const tokens = JSON.parse(readFileSync(join(root, "tokens/tokens.json"), "utf8"));
const css = readFileSync(join(root, "tokens/tokens.css"), "utf8");

const warn = (code, { file = "app/layout.tsx", cfg = {} } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-"));
  mkdirSync(join(dir, file, ".."), { recursive: true });
  writeFileSync(join(dir, file), code);
  const r = scan([join(dir, file)], cfg, dir);
  rmSync(dir, { recursive: true });
  return r.warnings.filter((w) => /^(?:text-(?:size|control-place|chrome-pressed)|icon-size)$/.test(w.rule));
};
const px = (table) => Object.fromEntries(Object.entries(table).map(([k, { size, line }]) => [k.slice(5), line ? `${size}/${line}` : `${size}`]));

test("text size: the owner's table (C-025, C-027)", () => {
  const desktop = { ui: "15/22", lead: "16/22", input: "15/22", control: "13/18", chrome: "12/16", overline: "11", "nav-label": "11", tag: "11", badge: "11" };
  const touch = { hero: "34/41", "title-xl": "34/41", "tab-xl": "28/34", figure: "20/25", lead: "17/22", input: "17/22", control: "15/20", chrome: "13/18", overline: "12/16", "nav-label": "12/16", tag: "12/16", badge: "11" };
  assert.deepEqual(textSizeIds(tokens), ["dense", "standard"]);
  for (const id of ["dense", "standard"]) assert.deepEqual(px(textSizeTable(tokens, id, "desktop")), desktop);
  assert.deepEqual(px(textSizeTable(tokens, "dense", "touch")), { ...touch, ui: "15/20", section: "20/25" });
  assert.deepEqual(px(textSizeTable(tokens, "standard", "touch")), { ...touch, ui: "17/22", section: "22/28" });
  assert.equal(tokens.product.textSize.$touch, "(width < 40rem)");
});

test("text size: compact is 14 / 15 on desktop and the plain table on touch; contrast keeps its headings, never under the table", () => {
  assert.deepEqual(px(textSizeCompact(tokens, "dense", "desktop")), { ui: "14/22", lead: "15/20", input: "14/22" });
  assert.deepEqual(px(textSizeCompact(tokens, "dense", "touch")), { ui: "15/20", lead: "17/22", input: "17/22" });
  assert.deepEqual(px(textSizeCompact(tokens, "standard", "touch")), { ui: "17/22", lead: "17/22", input: "17/22" });
  for (const id of textSizeIds(tokens)) {
    assert.deepEqual(px(textSizeContrast(tokens, id, false)), { figure: "22", section: "24", "tab-xl": "32", "title-xl": "52", hero: "44" });
    assert.deepEqual(px(textSizeContrast(tokens, id, true)), { figure: "22", section: "24", "tab-xl": "28/34", "title-xl": "52", hero: "34/41" });
  }
});

test("text size: dense by default (#287). Every selector it adds needs the attribute or <html> without the opt-out, at one class of specificity, after density, type scale and the step-down below sm; nothing else in tokens.css mentions it", () => {
  assert.equal(textSizeDefault(tokens), "dense");
  assert.equal(textSizeOptOut(tokens), "legacy");
  const block = textSizeCss(tokens);
  assert.ok(css.includes(block));
  assert.doesNotMatch(css.replace(block, "").replace(iconUtilities(tokens), "").replace(/\/\*.*?\*\//gs, ""), /data-text-size|--semi-text-[\w-]+-(?:compact|contrast|even)/);
  // on one element the text size wins over these by order alone (the same one class)
  const at = (s) => css.indexOf(s);
  assert.ok(at("/* Product: density") < at("/* Product: type scale") && at("/* Product: type scale") < at("/* Type: below sm") && at("/* Type: below sm") < at(block), "order");
  const selectors = [...block.replace(/\/\*.*?\*\//gs, "").matchAll(/([^{}]+)\{(?=[^{}]*\})/g)].flatMap((m) => m[1].trim().split(/,\n\s*/));
  assert.ok(selectors.length > 8);
  const root = ':root:where(:not([data-text-size="legacy"]))';
  const any = `:is([data-text-size="dense"], [data-text-size="standard"], ${root})`;
  const dense = ':is([data-text-size="dense"], :root:where(:not([data-text-size="legacy"], [data-text-size="standard"])))';
  for (const s of selectors) assert.ok(s.includes(any) || s === dense || s === '[data-text-size="standard"]', s);
  // the rules that set the sizes are one class: an app's own later :root { --text-ui } wins (the combinations are two, as on v1.5.1)
  for (const s of [any, dense, '[data-text-size="standard"]']) assert.ok(selectors.includes(s), s);
  assert.doesNotMatch(block.replace(/:root:where\(:not\([^)]*\)\)/g, ""), /:root|\d+px/); // rem only, and <html> only through :where
  // a value that is no text size, or the opt-out as one, is a build error
  for (const [k, v] of [["$default", "big"], ["$optOut", "dense"]]) {
    const bad = structuredClone(tokens);
    bad.product.textSize[k] = v;
    assert.throws(() => textSizeCss(bad), /\$default|\$optOut/);
  }
});

test("text size: semi-touch and the bare-field rule are the tokens' touch widths inside a text size, and every 44px class of the components is behind semi-touch", () => {
  const ids = textSizeIds(tokens);
  const global = readFileSync(join(root, "styles/base-global.css"), "utf8");
  const variant = /@custom-variant semi-touch \{\s*@media ([^{]+) \{\s*&:where\(([^{]+)\) \{/.exec(global);
  assert.equal(variant[1], tokens.product.textSize.$touch);
  assert.equal(variant[2], textSizeScopes(tokens));
  assert.equal(textSizeScopes(tokens), `:root:not([data-text-size="legacy"]), ${ids.map((id) => `[data-text-size="${id}"]`).join(", ")}, :root:not([data-text-size="legacy"]) *, ${ids.map((id) => `[data-text-size="${id}"] *`).join(", ")}`);
  const layers = readFileSync(join(root, "styles/base-layers.css"), "utf8");
  const self = textSizeScopes(tokens, { inside: false });
  // from 640px a touch screen keeps field text at 16px (iOS zooms into anything smaller)
  assert.ok(global.includes(`:where(${self}) :where(input:not(`) && global.includes("font-size: var(--text-field-floor);"));
  assert.ok(layers.includes(`:where(${self}) :where(.semi-marks) {`));
  // every other place that asks "under a text size": <html> without the opt-out counts (#287)
  const inside = textSizeScopes(tokens, { self: false });
  assert.ok(global.includes(`.semi-touch-actions:where(${inside}) {`));
  assert.ok(readFileSync(join(root, "src/AppShell.tsx"), "utf8").includes(`"in-[${self.replaceAll('"', "").replaceAll(", ", ",")}]:@max-[120px]/nav:justify-center"`));
  assert.ok(readFileSync(join(root, "lint/density.mjs"), "utf8").includes(`const TEXT_SIZE = '${self}';`));
  // nothing in styles/ or src/ asks for a text size without counting <html> that sets none
  let places = 0;
  for (const dir of ["src", "styles"])
    for (const f of readdirSync(join(root, dir)).filter((f) => /\.(?:tsx?|css)$/.test(f)))
      for (const line of readFileSync(join(root, dir, f), "utf8").replace(/\/\*.*?\*\//gs, "").split("\n")) {
        if (/^\s*\/\//.test(line) || !/data-text-size="?dense/.test(line)) continue;
        places++;
        assert.match(line, /:root:not\(\[data-text-size="?legacy"?\]\)/, `${f}: ${line.trim()}`);
      }
  assert.equal(places, 6); // semi-touch, the SubNav gap, the field floor, semi-marks, the AppShell rail, the round corners of a touch capsule (semi-touch:rounded-full)
  assert.ok(css.includes("--semi-touch-target: 2.75rem;"));
  let classes = 0;
  for (const dir of ["src", "styles"])
    for (const f of readdirSync(join(root, dir)).filter((f) => /\.tsx?$/.test(f))) {
      const code = readFileSync(join(root, dir, f), "utf8").replace(/\/\*.*?\*\//gs, "").replace(/^\s*\/\/.*$/gm, "");
      for (const [c] of code.matchAll(/[^\s"'`]*\(--semi-touch-target\)[^\s"'`]*/g)) {
        classes++;
        assert.match(c, /^semi-touch:/, `${f}: ${c}`);
      }
      // the phone-only touch size always has its pair, so a tablet under a text size gets it too
      for (const line of code.split("\n"))
        for (const [, u] of line.matchAll(/pointer-coarse:max-sm:(min-h-11|min-w-11|size-11|before:h-11)(?![\w.])/g))
          assert.ok(line.includes(`semi-touch:${u.replace("-11", "-(--semi-touch-target)")}`), `${f}: ${u}`);
    }
  assert.ok(classes > 60);
});

test("text size: every truncating label of the components carries semi-marks, and none of them a margin or padding that would replace half of it", () => {
  // boxes that need no room above: their own padding, a fixed height around centred digits, a slot for any content
  const without = ["pt-2 pb-1 text-chrome font-medium text-muted truncate", "flex-1 min-w-0 truncate\">{left}", "text-section tabular-nums truncate flex-1", "h-control rounded-control flex items-center justify-center text-ui", "max-w-[150px] truncate"];
  // the one exception (#294): a box that is 44px tall on touch (semi-touch:min-h-(--semi-touch-target)) drops both halves there
  const drop44 = (c) => (/(^|\s)semi-touch:min-h-\(--semi-touch-target\)(?=\s|$)/.test(c) ? c.replace(/(^|\s)semi-touch:pt-0(?=\s|$)/, "$1").replace(/(^|\s)semi-touch:mt-0(?=\s|$)/, "$1") : c);
  // a variant (md:, semi-touch:, hover:) still replaces a half where it applies
  const bare = (c) => c.replace(/(^|\s)(?:[\w-]+(?:\([^)\s]*\))?:)+/g, "$1");
  let labels = 0;
  let consts = 0;
  for (const f of readdirSync(join(root, "src")).filter((f) => /\.tsx?$/.test(f))) {
    const src = readFileSync(join(root, "src", f), "utf8");
    // class constants of the file (const LINK_HIT = "…"), read where a label names them
    const named = Object.fromEntries([...src.matchAll(/^const ([A-Z][A-Z0-9_]*) = "([^"]*)";/gm)].map(([, n, v]) => [n, v]));
    for (const line of src.split("\n")) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line) || /^const [A-Z]/.test(line)) continue;
      for (const [, cls] of line.matchAll(/["`]([^"`]*)/g)) {
        if (!/(^|\s)(truncate|line-clamp-\d)(?=\s|$)/.test(cls) || without.some((w) => line.includes(w))) continue;
        if (/[.,;:]\s/.test(cls)) continue; // prose in a template
        labels++;
        assert.match(cls, /(^|\s)semi-marks(?=\s|$)/, `${f}: ${cls}`);
        const used = Object.keys(named).filter((n) => new RegExp(`\\b${n}\\b`).test(line));
        consts += used.length;
        const all = [cls, ...used.map((n) => drop44(named[n]))].join(" ");
        assert.doesNotMatch(bare(all.replace("-mt-[calc(var(--spacing)+var(--semi-marks,0px))]", "")), /(^|\s)-?(m|mt|my|p|pt|py)-[\w\[.]/, `${f}: ${all}`);
      }
    }
  }
  assert.ok(labels > 60, String(labels)); // 1.12: many labels wrap instead (HIG: truncation is the last resort)
  assert.ok(consts > 0, "no class constant read (LINK_HIT)");
});

test("text size: a wrong entry in tokens.json fails the build", () => {
  const bad = structuredClone(tokens);
  bad.product.textSize.dense.touch["text-ui"] = "15/20";
  assert.throws(() => textSizeCss(bad), /text|px/);
  const unknown = structuredClone(tokens);
  unknown.product.textSize.dense.touch["text-nope"] = "15px";
  assert.throws(() => textSizeCss(unknown), /text-nope is not a type token/);
});

test("semi-lint: knows the values of tokens.json; its rules are warnings", () => {
  assert.deepEqual(TEXT_SIZES, textSizeIds(tokens));
  for (const id of ["text-size", "text-control-place", "text-chrome-pressed", "icon-size"]) assert.ok(WARN.some(([w]) => w === id), id);
});

test("text-size: <html> and semi-lint.json say the same (nothing on either side = dense); unknown values; wrappers and dynamic values pass", () => {
  const html = (a) => `export default function L({ children }) {\n  return <html lang="vi"${a}><body>{children}</body></html>;\n}\n`;
  assert.equal(TEXT_SIZE_DEFAULT, textSizeDefault(tokens));
  assert.equal(TEXT_SIZE_OPT_OUT, textSizeOptOut(tokens));
  const PASS = [
    [html(""), {}],
    [html(' data-text-size="dense"'), { textSize: "dense" }],
    [html(' data-text-size="dense"'), {}], // both dense (#287)
    [html(""), { textSize: "dense" }],
    [html(` data-text-size={"standard"}`), { textSize: "standard" }],
    [html(' data-text-size="legacy"'), { textSize: "legacy" }], // the opt-out
    [html(" data-text-size={size}"), { textSize: "dense" }],
    [html(' data-text-size={wide ? "standard" : "dense"}'), {}],
    [html(' data-text-size={look === "undefined" ? "standard" : "dense"}'), {}], // a string, not a branch
    [html(" {...look}"), { textSize: "dense" }],
    [`<div data-text-size="standard" />`, { textSize: "dense" }], // a wrapper
    [`<div data-text-size="dense" />`, { textSize: "legacy" }], // a wrapper inside the opt-out switches its subtree
    [`<div data-text-size={on ? "dense" : undefined} />`, { textSize: "legacy" }], // a computed wrapper in an opted-out app: that branch is the opt-out, as on v1.5.1
    [`// <html data-text-size="dense">\n`, {}],
    [`// <div data-text-size="legacy" />\n`, {}],
    [html(' data-text-size="dense"'), { textSize: "dense", density: "compact" }],
  ];
  for (const [code, cfg] of PASS) assert.deepEqual(warn(code, { cfg }), [], code);
  const FAIL = [
    [html(""), { textSize: "standard" }, /no data-text-size \(dense\).*"textSize": "standard"/],
    [html(' data-text-size="standard"'), {}, /data-text-size="standard" but semi-lint\.json has no "textSize" \(dense\)/],
    [html(' data-text-size="dense"'), { textSize: "standard" }, /data-text-size="dense".*"textSize": "standard"/],
    [html(' data-text-size="legacy"'), {}, /data-text-size="legacy" but semi-lint\.json has no "textSize" \(dense\)/],
    [html(""), { textSize: "legacy" }, /no data-text-size \(dense\).*"textSize": "legacy"/],
    // an unknown value: dense on <html>, nothing on a wrapper
    [html(' data-text-size="large"'), {}, /data-text-size="large" is not "dense", "standard", or "legacy": on <html> it means dense \(the default\)/],
    [html(' data-text-size=""'), {}, /data-text-size="" is not .*on <html> it means dense/],
    [`<div data-text-size="compact" />`, {}, /data-text-size="compact" is not .*on a wrapper it does nothing/],
    [`<p />`, { textSize: "big" }, /"textSize": "big" is not "dense", "standard", or "legacy": it now means dense \(the default\); "legacy" keeps the v1\.4\.0 sizes/],
    // the opt-out on a wrapper
    [`<div data-text-size="legacy" />`, {}, /data-text-size="legacy" works on <html> only: on a wrapper it does nothing/],
    [`<main data-text-size={"legacy"}>A</main>`, { textSize: "legacy" }, /works on <html> only/],
    // a computed value with an undefined / null branch
    [html(' data-text-size={wide ? "standard" : undefined}'), {}, /data-text-size=\{wide \? "standard" : undefined\} has an undefined \/ null branch: on <html> that is dense \(the default\), not the v1\.4\.0 sizes; write "legacy" there/],
    [html(" data-text-size={look.size ?? null}"), {}, /has an undefined \/ null branch: on <html> that is dense/],
    [`<div data-text-size={on ? "dense" : undefined} />`, {}, /has an undefined \/ null branch: on a wrapper that is <html>'s text size \(dense unless <html> has "legacy"\)/],
    [`<section\n  data-text-size={cfg.textSize || null}\n/>`, { textSize: "standard" }, /undefined \/ null branch/],
    [html(' data-text-size={wide ? "standard" : undefined}'), { textSize: "legacy" }, /on <html> that is dense/], // <html> of an opted-out app: still dense
  ];
  for (const [code, cfg, message] of FAIL) {
    const hits = warn(code, { cfg });
    assert.equal(hits.length, 1, `${code} ${JSON.stringify(hits)}`);
    assert.equal(hits[0].rule, "text-size");
    assert.match(hits[0].message, message);
  }
  assert.deepEqual(warn(html(""), { cfg: { textSize: "standard", disable: ["text-size"] } }), []);
  assert.deepEqual(warn(`// semi-lint-allow text-size: print layout\n<html>`, { cfg: { textSize: "standard" } }), []);
});

test("text-size: only the first <html> of an app layout is compared; email and print templates are not", () => {
  const html = `export default () => <html lang="vi"><body /></html>;\n`;
  const cfg = { textSize: "standard" };
  for (const file of ["app/layout.tsx", "src/app/layout.jsx", "app/(site)/layout.tsx", "apps/web/app/[locale]/layout.tsx"]) assert.equal(warn(html, { file, cfg }).length, 1, file);
  for (const file of ["emails/OrderEmail.tsx", "emails/layout.tsx", "lib/print/template.tsx", "app/api/invoice/route.tsx", "app/print/page.tsx", "components/app-layout.tsx", "app/mylayout.tsx"]) assert.deepEqual(warn(html, { file, cfg }), [], file);
  assert.deepEqual(warn(`const PRINT = <html data-text-size="standard" />;\nconst EMAIL = <html />;\n`, { cfg }), []);
  assert.equal(warn(`const A = <html />;\nconst B = <html data-text-size="standard" />;\n`, { cfg }).length, 1);
  // an unknown value is told wherever it is
  assert.equal(warn(`<html data-text-size="big" />`, { file: "emails/OrderEmail.tsx", cfg }).length, 1);
});

const all = (code, file = "page.tsx") => {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-"));
  writeFileSync(join(dir, file), code);
  const r = scan([join(dir, file)], {}, dir);
  rmSync(dir, { recursive: true });
  return r.warnings;
};

test("text-control: passes where it is pressed; on an element nobody presses it is a warning", () => {
  for (const code of [`<button className="text-control">Lọc</button>`, `<Link className="text-control" href="/a">A</Link>`, `<span className="text-control">A</span>`, `<li className="text-control" onClick={go}>A</li>`, `<p role="tab" className="text-control">A</p>`, `const TAB = "h-8 text-control";`, `<p className="my-text-control-x text-control-line">A</p>`])
    assert.deepEqual(all(code).filter((w) => /text-control|removed/.test(w.rule + w.message)), [], code);
  for (const code of [`<label className="text-control">Tên</label>`, `<p className="text-control text-muted">Gợi ý</p>`, `<td className="px-2 text-control">1</td>`, `<h2 className={cn("text-control")}>A</h2>`])
    assert.deepEqual(all(code).map((h) => h.rule), ["text-control-place"], code);
  assert.deepEqual(all(`.a { @apply text-control; font-size: var(--text-control); }\n`, "globals.css"), []);
});

test("text-chrome-pressed: in every app but the opt-out (#287), on the className of an element people press", () => {
  const hits = (code, cfg = { textSize: "dense" }, file = "app/page.tsx") => warn(code, { cfg, file });
  const FAIL = [
    `<button className="h-8 text-chrome">Lọc</button>`,
    `<Link href="/a" className={cn("text-chrome", on && "text-strong")}>A</Link>`,
    `<a href={url} className="max-sm:text-chrome">A</a>`,
    `<Button size="sm" className="!text-chrome">A</Button>`,
    `<div role="tab" className="text-chrome">A</div>`,
    `<div role={"menuitemcheckbox"} className="text-chrome">A</div>`,
    `<li role="option" onClick={() => go(a > b)} className={\`px-2 text-chrome \${x}\`}>A</li>`,
    `<Tab className="text-chrome">A</Tab>`,
    `<Tabs.Tab id="a" className="text-chrome">A</Tabs.Tab>`,
    `<NavLink href="/a" className="text-chrome">A</NavLink>`,
    `<motion.button whileTap={{ scale: 0.98 }} className="text-chrome">A</motion.button>`,
    `<button icon={<Icon name="x" className="w-4" />} className="text-chrome">A</button>`,
    `<Button icon={on ? <Icon className="w-4" /> : <X />} onClick={() => go(a > b)} className="text-chrome">A</Button>`,
    `<button className={cn("text-chrome", big && "text-control")}>A</button>`,
    `<sup>1</sup><a href="/a#b" className="text-chrome">A</a>`,
    `<a href="#refunds" className="text-chrome">A</a>`,
    `<button aria-label="text-control" className="text-chrome">A</button>`,
    `<summary className="text-chrome/5">A</summary>`,
    `<button\n  type="button"\n  title="text"\n  className={on ? "text-chrome" : "text-ui"}\n>A</button>`,
  ];
  for (const code of FAIL) {
    // dense by default (#287): no textSize, an unknown one and density alone are dense too
    for (const cfg of [...TEXT_SIZES.map((textSize) => ({ textSize })), {}, { textSize: "" }, { textSize: "big" }, { density: "compact" }])
      assert.deepEqual(hits(code, cfg).filter((h) => h.rule !== "text-size").map((h) => h.rule), ["text-chrome-pressed"], `${code} ${JSON.stringify(cfg)}`);
    assert.deepEqual(hits(code, { textSize: "legacy" }), [], code); // the opt-out: the two are one size
  }
  const PASS = [
    `<button className="text-control">A</button>`,
    `<button className="text-ui"><span className="text-chrome">3 mục</span></button>`, // a count or a hint inside it
    `<p className="text-chrome text-muted">10:30</p>`,
    `<button className="text-chrome text-muted tabular-nums">12 / 40</button>`, // a pressed count is meta
    `<Item onClick={go} titleClassName="text-chrome" className="px-2">A</Item>`,
    `<Button icon={<span className="text-chrome" />} className="text-ui">A</Button>`,
    `<Item onClick={go} className="px-2" meta={\`text-chrome\`} />`,
    `<a href="/a" className="before:text-chrome hover:placeholder:text-chrome [&_svg]:text-chrome *:text-chrome">A</a>`,
    `<Button labelClassName="text-chrome" className="text-ui">A</Button>`,
    `<div onClick={go} className="text-chrome">A</div>`, // a row or a box: its text is content or meta, not pressed chrome
    `<tr onClick={go} className="text-chrome"><td>A</td></tr>`,
    `<Item onClick={go} href="/a" className="text-chrome">A</Item>`,
    `<label onClick={go} className="text-chrome">Tên</label>`,
    `<label role="button" className="text-chrome">Tên</label>`,
    `<div icon={<b role="tab" />} className="text-chrome">A</div>`, // another element's role
    `<button className="text-chrome max-lg:text-control">A</button>`, // it says where it is pressed chrome
    `<a href="/a" className={cn("px-2 max-lg:text-control lg:text-chrome", on && "x")}>A</a>`,
    `<sup><a href={url} className="text-chrome">1</a></sup>`, // a footnote mark
    `<a href="#fn-1" className="text-chrome">1</a>`,
    `<a href={\`#ref-\${i}\`} className="text-chrome">1</a>`,
    `<Link role="doc-noteref" href={to} className="text-chrome">1</Link>`,
    `<button className="my-text-chrome text-chrome-x">A</button>`,
    `const TAB = "h-8 text-chrome cursor-pointer";`, // a constant: where it lands is not visible
    `// <button className="text-chrome">A</button>`,
    `// semi-lint-allow text-chrome-pressed: a source mark\n<button className="text-chrome">A</button>`,
  ];
  for (const code of PASS) assert.deepEqual(hits(code), [], code);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", disable: ["text-chrome-pressed"] }), []);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", skip: { "text-chrome-pressed": { "app/": "reason" } } }), []);
});

test("text-chrome-pressed, text-control-place and icon-size never fire on Semi's own code (package, docs site, examples, brand book, the code the skills write)", () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "vendor" || e.name.startsWith(".")) continue;
      if (e.isDirectory()) walk(join(dir, e.name));
      else if (/\.(?:tsx|jsx|ts|mjs)$/.test(e.name)) files.push(join(root, dir, e.name));
    }
  };
  for (const d of ["src", "styles", "app", "site", "examples", "brand", "plugin"]) walk(d);
  assert.ok(files.length > 200, String(files.length));
  const { warnings } = scan(files, { textSize: "dense", disable: ["text-size"] }, root);
  assert.deepEqual(warnings.filter((w) => /^text-/.test(w.rule)), []);
  // icon-size: what apps copy and install (the brand book of a kit draws icons as a specimen; nothing there is an app's code)
  assert.deepEqual(warnings.filter((w) => w.rule === "icon-size" && !/^brand\/preview\//.test(w.file)).map((w) => `${w.file}:${w.line}`), []);
  assert.deepEqual(scan(files, { textSize: "legacy", disable: ["text-size"] }, root).warnings.filter((w) => w.rule === "icon-size"), []);
});

test("icon-size: in every app but the opt-out (#287), on a size written on Semi's <Icon>", () => {
  const IMPORT = `import { Icon, type IconName } from "@semi/ui";\n`;
  const raw = (code, cfg = { textSize: "dense" }, file = "app/page.tsx") => warn(code, { cfg, file });
  const hits = (code, cfg) => raw(IMPORT + code, cfg);
  const FAIL = [
    `<Icon name="plus" className="w-4 h-4" />`,
    `<Icon name="plus" className="size-5 text-muted" />`,
    `<Icon name="plus" className="text-muted h-3.5" />`,
    `<Icon name="plus" className="w-[18px] h-[18px]" />`,
    `<Icon name="plus" className="size-[1.125rem]" />`,
    `<Icon name="plus" className="max-sm:size-5" />`,
    `<Icon name="plus" className="!w-4 h-4!" />`,
    `<Icon name="plus" size="md" className="w-4 h-4" />`, // the class wins over the role
    `<Icon name="plus" className="icon-md group-hover:w-5" />`,
    `<Icon name={ICONS[k] ?? "zap"} className="w-7 h-7" />`,
    `<Icon name={on ? "check" : "plus"} className={cn("w-3 h-3", on && "text-strong")} />`,
    `<Icon name="plus" className={cn(on && "w-5 h-5")} />`,
    `<Icon name="plus" className={big ? "w-5 h-5" : "w-4 h-4"} />`,
    `<Icon name="plus" className={\`w-4 h-4 \${tone}\`} />`,
    `<Icon name="plus" className={\`\${tone} w-4 h-4 \${spin ? "animate-spin" : ""}\`} />`,
    `<Icon\n  name="plus"\n  className="w-4 h-4"\n/>`,
    `<Button icon={<Icon name="plus" className="w-4 h-4" />} onClick={() => go(a > b)}>A</Button>`,
    `<button className="w-9 h-9"><Icon name="menu" className="w-5 h-5" /></button>`, // a bar's button is no tile
    `<div role="button" className="w-9 h-9"><Icon name="menu" className="w-5 h-5" /></div>`,
    `<span onClick={go} className="size-9"><Icon name="menu" className="w-5 h-5" /></span>`,
    `<span className="w-5 h-5"><Icon name="check" className="w-3 h-3" /></span>`, // a check box
    `<span className="max-w-full h-full"><Icon name="check" className="w-3 h-3" /></span>`,
    `<div className="w-10 h-10" /><Icon name="check" className="w-4 h-4" />`,
  ];
  for (const code of FAIL) {
    for (const cfg of [...TEXT_SIZES.map((textSize) => ({ textSize })), {}, { textSize: "" }, { textSize: "big" }, { density: "compact" }])
      assert.deepEqual(hits(code, cfg).filter((h) => h.rule !== "text-size").map((h) => h.rule), ["icon-size"], `${code} ${JSON.stringify(cfg)}`);
    assert.deepEqual(hits(code, { textSize: "legacy" }), [], code); // the opt-out: icons keep their v1.4.0 size
  }
  const PASS = [
    // roles and icons without a size of their own
    `<Icon name="plus" size="md" />`,
    `<Icon name="plus" size="lg" className="text-muted icon-unset-4" />`,
    `<Icon name="plus" className="icon-md-control shrink-0" />`,
    `<Icon name="plus" />`,
    `<Icon name="plus" className="ml-4 max-w-4 min-h-4 -mt-4 w-full h-full" />`,
    // sizes that are no icon size, or follow something else
    `<Icon name="plus" className="w-8 h-8" />`, // an illustration: no role is that big
    `<Icon name="plus" className="w-2.5 h-2.5" />`, // a mark smaller than every role
    `<Icon name="plus" className="w-[1em] h-[1em] size-full w-1/2 h-px w-auto" />`,
    `<Icon name="plus" className="w-(--icon) h-[var(--icon)] size-[calc(100%-4px)]" />`,
    `<Icon name="plus" className="[&_path]:w-4 before:size-4 *:h-4" />`,
    // computed at runtime
    `<Icon name="plus" className={cls} />`,
    `<Icon name="plus" className={SIZES[size]} />`,
    `<Icon name="plus" className={cn(sizeOf(n), className)} />`,
    `<Icon name="plus" className={\`w-\${n} h-\${n} size-[\${n}px]\`} />`,
    `<Icon name="plus" className={\`w-1\${n} h-1\${n}\`} />`,
    `<Icon name="plus" className={\`\${"x"}w-4\`} />`,
    `<Icon name="plus" style={{ width: n, height: n }} />`,
    `const ICON = "w-4 h-4";\n<Icon name="plus" className={ICON} />`,
    // other elements
    `<span className="w-4 h-4" />`,
    `<button className="w-4 h-4"><Icon name="plus" /></button>`,
    `<Icon name="plus" iconClassName="w-4 h-4" />`,
    `<IconTile name="plus" className="w-9 h-9" />`,
    `<StarIcon name="plus" className="w-4 h-4" />`,
    `<Item icon={<Icon name="plus" />} className="w-4 h-4" />`,
    `<Icon name="plus" title="w-4 h-4" data-size="w-4" />`,
    `<Avatar className="w-5 h-5" />`,
    // logos and brand marks
    `<svg className="w-5 h-5" viewBox="0 0 24 24"><title>Logo</title></svg>`,
    `<Logo className="w-5 h-5" />`,
    `<img src="/logo.svg" className="w-5 h-5" />`,
    `<Icon name="shopee" className="w-5 h-5" />`,
    `<Icon className="w-5 h-5" name={"zalo"} />`,
    // a tile or a picture's placeholder: the icon belongs to the box, as in IconTile
    `<div className="w-12 h-12 rounded-card bg-raised flex"><Icon name="box" className="w-6 h-6" /></div>`,
    `<span className={\`size-7 \${tone}\`}>{on ? <img src={x} /> : <Icon name="box" className="w-4 h-4" />}</span>`,
    `<div className="w-full h-full flex items-center"><Icon name="image" className="w-6 h-6" /></div>`,
    // a local variable called Icon (another library's component)
    `const Icon = item.icon;\n<Icon className="w-4 h-4" />`,
    // comments, strings, code samples
    `// <Icon name="plus" className="w-4 h-4" />`,
    `const a = 1; // <Icon name="plus" className="w-4 h-4" />`,
    `{/* <Icon name="plus" className="w-4 h-4" /> */}`,
    `/*\n<Icon name="plus" className="w-4 h-4" />\n*/`,
    `const code = '<Icon name="plus" className="w-4 h-4" />';`,
    `const code = \`<Icon name="plus" className="w-4 h-4" />\n<Icon name="\${n}" className='w-4 \${x} h-4' />\`;`,
    `const code = \`<Icon name="plus" className="\${cn("w-4 h-4")}" />\`;`,
    `// semi-lint-allow icon-size: aligned with the canvas grid\n<Icon name="plus" className="w-4 h-4" />`,
    `{/* semi-lint-allow icon-size: aligned with the canvas grid */}\n<Icon name="plus" className="w-4 h-4" />`,
  ];
  for (const code of PASS) assert.deepEqual(hits(code), [], code);
  // only Semi's Icon, under the name it is imported as
  const ICON = `<Icon name="plus" className="w-4 h-4" />`;
  for (const from of [`import { Icon } from "./icons";`, `import { Icon } from "lucide-react";`, `import type { Icon } from "@semi/ui";`, `import { IconTile, ICONS } from "@semi/ui";`, ""]) assert.deepEqual(raw(`${from}\n${ICON}`), [], from);
  assert.equal(raw(`import {\n  Button,\n  Icon as SemiIcon,\n} from '@semi/ui';\n<SemiIcon name="plus" className="w-4 h-4" />`).length, 1);
  assert.deepEqual(raw(`import { Icon as SemiIcon } from '@semi/ui';\n${ICON}`), []);
  // one warning per icon, on its own line (an apostrophe in text does not shift it)
  assert.deepEqual(iconSizeLines(`${IMPORT}<p>Don't</p>\n<p>It's</p>\n${ICON}\n<Icon name="x" className={cn("w-4", on && "w-5")} />`), [4, 5]);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", disable: ["icon-size"] }), []);
  assert.deepEqual(hits(FAIL[0], { textSize: "dense", skip: { "icon-size": ["app/"] } }), []);
});

test("icon-size is a warning and nothing else; its brand marks are those of src/Icon.tsx; thick-stroke names the roles", () => {
  assert.ok(!HARD.some(([id]) => id === "icon-size") && !RATCHET.some(([id]) => id === "icon-size"));
  const dir = mkdtempSync(join(tmpdir(), "semi-icon-size-"));
  writeFileSync(join(dir, "a.tsx"), `import { Icon } from "@semi/ui";\nexport const A = () => <Icon name="plus" className="w-4 h-4" />;\n`);
  const r = scan([join(dir, "a.tsx")], { textSize: "dense" }, dir);
  rmSync(dir, { recursive: true });
  assert.deepEqual([r.hard, r.hits, r.warnings.map((w) => `${w.rule}:${w.line}`)], [[], [], ["icon-size:2"]]);
  const src = readFileSync(join(root, "src/Icon.tsx"), "utf8");
  const block = src.slice(src.indexOf("BRAND_PATHS"), src.indexOf("\n};", src.indexOf("BRAND_PATHS")));
  assert.deepEqual([...block.matchAll(/^ {2}(\w+): \(/gm)].map((m) => m[1]), BRAND_ICONS);
  const stroke = RATCHET.find(([id]) => id === "thick-stroke")[2];
  const strokes = iconRoles(tokens).map((k) => tokens.icon[k].stroke);
  assert.match(stroke, new RegExp(`${Math.min(...strokes)} to ${Math.max(...strokes)}\\b.*2 without`));
  for (const k of iconRoles(tokens)) assert.match(WARN.find(([id]) => id === "icon-size")[1], new RegExp(`[:·] ${k.slice(5)} `), k);
});

test("text-label stays removed: class, @apply and variable are removed-token, as in 1.0", () => {
  for (const [code, file] of [[`<button className="text-label">A</button>`, "page.tsx"], [`.a { @apply text-label; }\n`, "globals.css"], [`.a { font-size: var(--text-label); }\n`, "globals.css"]])
    assert.equal(all(code, file).filter((w) => w.rule === "removed-token" && /text-label/.test(w.message)).length, 1, code);
  assert.ok(!("text-label" in tokens.type));
  assert.doesNotMatch(css, /text-label/);
});

test("migrations: a rerun of 1.0.0-foundation, and of every migration of a 1.x release, changes nothing in a tree that uses text-control and data-text-size", async () => {
  const tree = {
    "app/layout.tsx": `export default function L({ children }) {\n  return <html lang="vi" data-text-size="dense"><body>{children}</body></html>;\n}\n`,
    "app/page.tsx": `import { Button } from "@semi/ui";\nexport const TAB = cn("h-8 text-control max-sm:text-control hover:text-strong", on && "!text-control");\nexport default () => <Button className="text-control/6">A</Button>;\n`,
    "app/globals.css": `.a { @apply text-control; font-size: var(--text-control); line-height: var(--text-control--line-height); }\n@theme { --text-control: 13px; }\n`,
  };
  const names = readdirSync(join(root, "migrations")).filter((f) => /^1\.\d+\.\d+-.*\.mjs$/.test(f));
  assert.ok(names.includes("1.0.0-foundation.mjs"));
  for (const name of names) {
    const { default: migrate } = await import(`../../migrations/${name}`);
    for (const run of [1, 2]) {
      const out = { ...tree };
      const flags = [];
      await migrate({ files: Object.keys(tree), read: (f) => out[f], write: (f, s) => (out[f] = s), flag: (...a) => flags.push(a) });
      assert.deepEqual(out, tree, `${name} run ${run}`);
      assert.deepEqual(flags.filter((f) => /text-control/.test(JSON.stringify(f))), [], name);
    }
  }
});

test("every <Icon> of the components takes a role, never a hand-written size (#248)", () => {
  const bad = [];
  for (const file of readdirSync(join(root, "src")).filter((f) => f.endsWith(".tsx") && f !== "Icon.tsx")) {
    const src = readFileSync(join(root, "src", file), "utf8").replace(/^\s*(\*|\/\/).*$/gm, "");
    for (const [tag] of src.matchAll(/<Icon\s+name=[^>]*?\/>/g)) if (/(?<![\w-])(?:w|h|size)-(?:\d|\[|\()/.test(tag) || !/\bsize=|className=\{(?:iconCls|CHIP_CHECK)\}/.test(tag)) bad.push(`${file}: ${tag}`);
  }
  assert.deepEqual(bad, []);
});

test("icon sizes: one utility per role, its size and stroke from tokens.json only under a text size (#248)", () => {
  for (const role of iconRoles(tokens)) {
    assert.match(css, new RegExp(`@utility ${role} \\{\\n  --tw-sort: size;\\n  width: var\\(--semi-${role}, var\\(--semi-icon-unset, --spacing\\(${tokens.icon[role].unset}\\)\\)\\)`));
    assert.ok(css.includes(`--semi-${role}-stroke: ${tokens.icon[role].stroke};`), role);
    assert.ok(tokens.icon[role].stroke <= 2.4, `${role}: the heaviest drawn stroke`);
  }
  // the utilities read the sizes and never set them; inside them the attribute only guards the stroke
  const utilities = iconUtilities(tokens);
  assert.ok(css.includes(utilities));
  assert.doesNotMatch(utilities, /--semi-icon-(?!unset:)[\w-]+:/);
  assert.equal(utilities.match(/&:where\([^{]*data-text-size[^{]*\) \{\s*stroke-width: [^;]+;\s*\}/g).length, iconRoles(tokens).length);
  assert.doesNotMatch(css.replace(textSizeCss(tokens), ""), /--semi-icon-(?!unset:)[\w-]+: [\d.]/);
});

test("Icon: without a role no size is added, whatever the app passes; with one the stroke an app sets is kept (#248)", async () => {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const utils = await import("../../styles/utils.ts");
  const twins = await import("../../src/iconFilled.ts");
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const code = ts.transpileModule(readFileSync(join(root, "src/Icon.tsx"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const mod = {};
  new Function("exports", "require", code)(mod, (id) => (id.endsWith("styles/utils") ? utils : id === "./iconFilled" ? twins : require(id)));
  const open = (props) => renderToStaticMarkup(createElement(mod.Icon, { name: "check", ...props })).match(/^<svg[^>]*>/)[0];
  const svg = (cls, { stroke = 2, style = "", title } = {}) => `<svg data-semi="Icon" class="semi-icon ${cls}" fill="none" stroke="currentColor" stroke-width="${stroke}"${style ? ` style="${style}"` : ""} viewBox="0 0 24 24" aria-hidden="${!title}"${title ? ' role="img"' : ""}>`;
  // `semi-icon shrink-0 ${className}`, "w-4 h-4" by default; the stroke goes through the variable the stylesheet reads
  assert.equal(open({}), svg("shrink-0 w-4 h-4"));
  assert.equal(open({ className: "w-5 h-5 text-muted" }), svg("shrink-0 w-5 h-5 text-muted"));
  assert.equal(open({ className: "text-muted" }), svg("shrink-0 text-muted"));
  assert.equal(open({ strokeWidth: 1.5 }), svg("shrink-0 w-4 h-4", { stroke: 1.5, style: "--semi-icon-stroke:1.5" }));
  assert.equal(open({ className: "w-5 h-5", strokeWidth: 2.5 }), svg("shrink-0 w-5 h-5", { stroke: 2.5, style: "--semi-icon-stroke:2.5" }));
  assert.equal(open({ title: "Xong" }), svg("shrink-0 w-4 h-4", { title: true }));
  // a role: its class alone, no size class of the default beside it
  assert.equal(open({ size: "md" }), svg("shrink-0 icon-md"));
  assert.equal(open({ size: "lg", className: "icon-unset-4 text-muted" }), svg("shrink-0 icon-lg icon-unset-4 text-muted"));
  assert.equal(open({ size: "sm", strokeWidth: 2.5 }), svg("shrink-0 icon-sm", { stroke: 2.5, style: "--semi-icon-stroke:2.5" }));
  assert.equal(open({ className: "icon-md", strokeWidth: 2.5 }), svg("shrink-0 icon-md", { stroke: 2.5, style: "--semi-icon-stroke:2.5" }));
  // #417: a twin is drawn solid; a name without one, or unknown, keeps the outline
  assert.match(open({ name: "heart", filled: true }), /fill="currentColor" stroke="none"/);
  for (const name of ["plus", "more", "nope"]) assert.match(open({ name, filled: true }), /fill="none" stroke="currentColor"/, name);
});

// The sample app's output on v1.5.1 (7f41ec9), recorded with its own semi-lint: `lintSample(scan, attr, cfg)` with
// "" / {} (unset), dense and standard on both sides.
const LINT_151 = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures/text-size-app-lint-1.5.1.json"), "utf8"));
const rules = (r) => r.warnings.map((w) => `${w.rule} ${w.file}:${w.line}`);
test("text size (#287): an app with the opt-out gets exactly v1.5.1's output for an app that set nothing; an app that sets nothing gets dense's rules", () => {
  assert.deepEqual(lintSample(scan, ' data-text-size="legacy"', { textSize: "legacy" }), LINT_151.unset);
  // the one new warning outside the opt-out: the computed wrapper's undefined branch (it was 1.4.0 there, it is dense now)
  const branch = (r) => r.warnings.filter((w) => w.rule === "text-size" && /undefined \/ null branch/.test(w.message)).map((w) => `${w.file}:${w.line}`);
  const others = (r) => rules({ warnings: r.warnings.filter((w) => !(w.rule === "text-size" && /undefined \/ null branch/.test(w.message))) });
  for (const [attr, cfg] of [["", {}], ['data-text-size="dense"', {}], ["", { textSize: "dense" }], [' data-text-size="dense"', { textSize: "dense" }]]) {
    const now = lintSample(scan, attr && ` ${attr.trim()}`, cfg);
    assert.deepEqual(others(now), rules(LINT_151.dense), `${attr} ${JSON.stringify(cfg)}`);
    assert.deepEqual(branch(now), ["app/page.tsx:17"]);
    assert.deepEqual([now.hard, now.counts], [LINT_151.dense.hard, LINT_151.dense.counts]);
  }
  const standard = lintSample(scan, ' data-text-size="standard"', { textSize: "standard" });
  assert.deepEqual([others(standard), branch(standard)], [rules(LINT_151.standard), ["app/page.tsx:17"]]);
  assert.ok(rules(LINT_151.dense).filter((r) => /^(?:icon-size|text-chrome-pressed) /.test(r)).length >= 4);
});

test("MinimalHeader (ds#344): a row with neither left nor primary is hidden below sm; left or primary keeps it", async () => {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const utils = await import("../../styles/utils.ts");
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const code = ts.transpileModule(readFileSync(join(root, "src/MinimalHeader.tsx"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const mod = {};
  // outside AppShell the header is not wrapped
  const shell = { MovesBelowTitle: ({ children }) => children };
  new Function("exports", "require", code)(mod, (id) => (id.endsWith("styles/utils") ? utils : id === "./shellPhone" ? shell : require(id)));
  const html = (props) => renderToStaticMarkup(createElement(mod.MinimalHeader, props));
  assert.match(html({ link: "L" }), /max-sm:hidden/);
  assert.match(html({}), /max-sm:hidden/);
  assert.doesNotMatch(html({ primary: "P" }), /<header[^>]*max-sm:hidden/);
  assert.doesNotMatch(html({ left: "T" }), /<header[^>]*max-sm:hidden/);
  assert.match(html({ primary: "P" }), /class="flex-1 min-w-0 truncate"/);
});
