// Every icon has a catalog entry; every alias points at a real icon; the rich-text editor set (#217) resolves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");
const iconSrc = readFileSync(join(root, "src/Icon.tsx"), "utf8");
const catSrc = readFileSync(join(root, "src/iconCatalog.ts"), "utf8");
const block = (src, start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)));
const icons = new Set([...block(iconSrc, "export const ICONS = {", "\n} as const").matchAll(/^  (\w+):/gm)].map((m) => m[1]));
const catBlock = block(catSrc, "export const ICON_CATALOG", "\n} as const");
const catalog = new Set([...catBlock.matchAll(/^    name: "(\w+)"/gm)].map((m) => m[1]));
const aliasPairs = [...block(catSrc, "export const ICON_ALIASES", "\n};").matchAll(/^  (?:"([^"]+)"|(\w+)): "(\w+)",/gm)].map((m) => [m[1] ?? m[2], m[3]]);
const aliases = Object.fromEntries(aliasPairs);

// The rich-text / WYSIWYG editor set (docs/ICONS.md 2.12).
const EDITOR = ["fontSize","fontFamily","bold","italic","underline","strikethrough","subscript","superscript","textColor","highlight","clearFormatting","textCase","upperCase","lowerCase","heading","heading1","heading2","heading3","heading4","heading5","heading6","paragraph","quote","codeBlock","horizontalRule","pageBreak","lineHeight","textDirectionLtr","textDirectionRtl","alignLeft","alignCenter","alignRight","alignJustify","indent","outdent","list","orderedList","checklist","nestedList","hyperlink","unlink","imageInsert","embed","table","tableInsertRowAbove","tableInsertRowBelow","tableInsertColumnLeft","tableInsertColumnRight","tableDeleteRow","tableDeleteColumn","tableDelete","tableMergeCells","tableSplitCell","tableHeaderRow","mention","emoji","footnote","specialCharacter","formula","comment","findReplace","spellcheck"];

test("every icon has a catalog entry and every alias targets an icon", () => {
  assert.deepEqual([...icons].filter((n) => !catalog.has(n)), []);
  assert.deepEqual([...catalog].filter((n) => !icons.has(n)), []);
  assert.deepEqual(aliasPairs.filter(([, t]) => !icons.has(t)), []);
});

test("no alias is defined twice and no icon name is also an alias", () => {
  const keys = aliasPairs.map(([k]) => k);
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
  assert.deepEqual([...icons].filter((n) => n in aliases), []);
});

test("rich-text editor icons: every name is an icon with a catalog entry in the editor domain, keyworded for search", () => {
  for (const n of EDITOR) {
    assert.ok(icons.has(n), n);
    assert.ok(catalog.has(n), n);
    const entry = catBlock.slice(catBlock.indexOf(`  ${n}: {`), catBlock.indexOf("\n  },", catBlock.indexOf(`  ${n}: {`)));
    assert.match(entry, /domain: "editor"/, n);
    assert.match(entry, /"soạn thảo"/, n);
    assert.match(entry, /"editor"/, n);
  }
  assert.equal(new Set(EDITOR).size, EDITOR.length);
});

test("rich-text editor aliases resolve (snake, kebab, common names); link stays external", () => {
  const expected = {
    chain: "hyperlink", insert_link: "hyperlink", "insert-link": "hyperlink",
    h1: "heading1", h4: "heading4", align_left: "alignLeft", "align-left": "alignLeft", justify: "alignJustify",
    ol: "orderedList", ul: "list", checkbox_list: "checklist", clear_format: "clearFormatting",
    tx_color: "textColor", hr: "horizontalRule", insert_row_above: "tableInsertRowAbove", merge_cells: "tableMergeCells",
    smile: "emoji", sigma: "formula", html_source: "code", fullscreen_exit: "shrink", print: "printer", link: "external", open_link: "external",
  };
  for (const [k, t] of Object.entries(expected)) assert.equal(aliases[k], t, k);
});

test("every editor icon is drawn on the 24 grid", () => {
  for (const n of EDITOR) {
    const d = iconSrc.match(new RegExp(`^  ${n}:\\s*"([^"]+)"`, "m"))?.[1];
    assert.ok(d, n);
    assert.match(d, /^M/, n);
  }
});

test("#236 #239 result, visibility and feedback icons: on the grid, in the catalog, aliases resolve; older terms keep their icon", () => {
  const NEW = { hourglass: "hourglass", circleX: "circle-x", equal: "equal", globe: "globe", thumbsUp: "thumbs-up", thumbsDown: "thumbs-down" };
  for (const [n, lucide] of Object.entries(NEW)) {
    assert.match(iconSrc.match(new RegExp(`^  ${n}:\\s*"([^"]+)"`, "m"))?.[1] ?? "", /^M/, n);
    const entry = catBlock.slice(catBlock.indexOf(`  ${n}: {`), catBlock.indexOf("\n  },", catBlock.indexOf(`  ${n}: {`)));
    assert.match(entry, new RegExp(`lucideEquivalent: "${lucide}"`), n);
  }
  const expected = {
    waiting: "hourglass", pending: "hourglass", "sand-timer": "hourglass",
    "x-circle": "circleX", failed: "circleX", lost: "circleX", rejected: "circleX",
    equals: "equal", draw: "equal", tie: "equal", unchanged: "equal",
    public: "globe", world: "globe", thumbs_up: "thumbsUp", dislike: "thumbsDown", thumbs_down: "thumbsDown",
    x: "close", cross: "close", cancel: "close", error: "alert", like: "heart", link: "external", decrease: "minus",
  };
  for (const [k, t] of Object.entries(expected)) assert.equal(aliases[k], t, k);
  // circleX's guide says what it is not (docs/ICONS.md §2.3)
  const row = readFileSync(join(root, "docs/ICONS.md"), "utf8").split("\n").find((l) => l.includes("| `circleX` | `<Icon"));
  assert.match(row, /`close`.*`alert`/);
});

test("#239 every icon name an OptionCards example gives exists (a name that does not is drawn as text)", () => {
  const dir = join(root, "examples/option-cards");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".tsx")))
    for (const [, n] of readFileSync(join(dir, f), "utf8").matchAll(/\bicon: "(\w+)"/g)) assert.ok(icons.has(n), `${f}: ${n}`);
});

test("#236 #239 short terms match as whole words only, and older terms keep their icon (suggestIcon)", async () => {
  const ts = (await import("typescript")).default;
  const js = ts.transpileModule(catSrc, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const code = js.replace(/^import .*"\.\/Icon";$/m, `const ICONS = ${JSON.stringify(Object.fromEntries([...icons].map((n) => [n, ""])))};`);
  const { suggestIcon } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const none = ["activities", "withdraw", "republic", "lostandfound", "sand", "thousand", "worldly", "underworld", "spending", "glass", "lobe", "eject"];
  for (const w of none) assert.equal(suggestIcon(w), undefined, w);
  const same = { helpful: "info", timer: "heart", "hoà": "undo", "đánh giá tốt": "star", like: "heart", "thích": "heart", "thất bại": "packageX" };
  const better = { tie: "equal", lost: "circleX", draw: "equal", world: "globe", public: "globe", "không thích": "thumbsDown", "đồng hồ cát": "hourglass", "công khai": "globe" };
  for (const [w, n] of Object.entries({ ...same, ...better })) assert.equal(suggestIcon(w), n, w);
});

const loadTsx = (file, stubs) => {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const code = ts.transpileModule(readFileSync(join(root, file), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const mod = {};
  new Function("exports", "require", code)(mod, (id) => stubs[id] ?? require(id));
  return mod;
};

test("every icon has a filled twin, and no twin draws the outline again", async () => {
  const require = createRequire(import.meta.url);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const twins = await import("../../src/iconFilled.ts");
  const utils = await import("../../styles/utils.ts");
  assert.deepEqual([...icons].filter((n) => !twins.FILLED_ICONS[n]), []);
  assert.deepEqual(Object.keys(twins.FILLED_ICONS).filter((n) => !icons.has(n)), []);
  const { Icon } = loadTsx("src/Icon.tsx", { "../styles/utils": utils, "./iconFilled": twins });
  const draw = (name, filled) => renderToStaticMarkup(createElement(Icon, { name, filled }));
  assert.deepEqual([...icons].filter((n) => draw(n, false) === draw(n, true)), []);
  // a line-only twin is clearly heavier, and follows the role's stroke
  assert.ok(twins.HEAVY_STROKE >= 1.5);
  assert.match(renderToStaticMarkup(createElement(Icon, { name: "chevron", filled: true, size: "sm" })), /var\(--semi-icon-sm-stroke, 2\)/);
  // separately drawn outline strokes start absolute: ` m` after a space lands off its place
  assert.deepEqual(block(iconSrc, "export const ICONS = {", "\n} as const").match(/^.* m-?[\d.].*$/gm), null);
});

test("#417 Badge: a status tone fills its icon, a grey badge only a status mark", async () => {
  const require = createRequire(import.meta.url);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const twins = await import("../../src/iconFilled.ts");
  const utils = await import("../../styles/utils.ts");
  const icon = loadTsx("src/Icon.tsx", { "../styles/utils": utils, "./iconFilled": twins });
  const deps = { "../styles/utils": utils, "../styles/surfaces": { BADGE_ICON: {} }, "./Icon": icon, "./iconFilled": twins };
  const { Badge } = loadTsx("src/Badge.tsx", { ...deps, "./recordState": loadTsx("src/recordState.tsx", deps) });
  const fill = (props) => renderToStaticMarkup(createElement(Badge, props, "x")).match(/<svg[^>]* fill="(\w+)"/)[1];
  assert.equal(fill({ icon: "user" }), "none");
  assert.equal(fill({ icon: "box", tone: "gray" }), "none");
  assert.equal(fill({ icon: "pause" }), "currentColor");
  assert.equal(fill({ icon: "minus" }), "currentColor");
  assert.equal(fill({ icon: "user", tone: "blue" }), "currentColor");
  assert.equal(fill({ tone: "emerald" }), "currentColor");
  for (const n of twins.STATUS_MARKS) assert.ok(twins.FILLED_ICONS[n], n);
});

test("mail action icons: reply, replyAll, forward, archive, spam on the grid, in the catalog, with a twin; aliases resolve", async () => {
  const NEW = { reply: "reply", replyAll: "reply-all", forward: "forward", archive: "archive", spam: "octagon-alert" };
  const twins = await import("../../src/iconFilled.ts");
  for (const [n, lucide] of Object.entries(NEW)) {
    assert.match(iconSrc.match(new RegExp(`^  ${n}:\\s*"([^"]+)"`, "m"))?.[1] ?? "", /^M/, n);
    const entry = catBlock.slice(catBlock.indexOf(`  ${n}: {`), catBlock.indexOf("\n  },", catBlock.indexOf(`  ${n}: {`)));
    assert.match(entry, new RegExp(`lucideEquivalent: "${lucide}"`), n);
    assert.ok(twins.FILLED_ICONS[n], n);
  }
  // a name is its own icon now, never an alias to another one
  for (const n of Object.keys(NEW)) assert.equal(aliases[n], undefined, n);
  const expected = { reply_all: "replyAll", "reply-all": "replyAll", junk: "spam", report_spam: "spam", zip: "fileArchive", next: "arrowRight" };
  for (const [k, t] of Object.entries(expected)) assert.equal(aliases[k], t, k);
});
