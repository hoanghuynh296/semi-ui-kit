#!/usr/bin/env node
// /semi-check static & structural analyzer for existing web projects (including multi-app monorepos). Zero external deps.
// It changes no source file: it prints a short summary and writes every issue to semi-check.md, which /semi-check works
// from (deleted again once an audit finds nothing).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { HARD, RATCHET, isSkipped, loadConfig, scan as runSemiLintScan, skipReasons } from "./vendor/semi-lint.mjs";
import { analyse } from "./vendor/classes.mjs";
import { detectTheme, migrateSource } from "./vendor/codemod.mjs";
import { findGlobalsCss, missingFonts, readBrand, readLookState, semiFonts } from "../../semi-new-app/scripts/setup.mjs";
import { findSemiGate } from "../../semi-new-app/scripts/gate.mjs";
import { compilerConfigFiles, createResolver, routeLayouts } from "./resolve.mjs";

export const REPORT_FILE = "semi-check.md";
/** The order /semi-check works in; each phase leaves the app building. */
export const PHASES = ["foundation", "tokens", "lint", "structure"];

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_TOKENS_PATH = resolve(__dirname, "../../../../tokens/tokens.json");
const VENDOR_TOKENS_PATH = resolve(__dirname, "./vendor/tokens.json");
const TOKENS_PATH = existsSync(REPO_TOKENS_PATH) ? REPO_TOKENS_PATH : VENDOR_TOKENS_PATH;
const TOKENS = existsSync(TOKENS_PATH) ? JSON.parse(readFileSync(TOKENS_PATH, "utf8")) : { color: {} };

function hexToRgb(hex) {
  const h = hex.replace("#", "").trim();
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  if (full.length !== 6) return null;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PALETTE = [];
for (const [group, entries] of Object.entries(TOKENS)) {
  if (group.startsWith("$") || typeof entries !== "object" || !entries) continue;
  for (const [name, raw] of Object.entries(entries)) {
    const hex = typeof raw === "string" ? raw : (raw?.dark || raw?.value);
    if (typeof hex === "string" && hex.startsWith("#")) {
      const rgb = hexToRgb(hex);
      if (rgb) PALETTE.push({ name: name.replace(/^color-/, ""), hex, rgb });
    }
  }
}

function nearestToken(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb || !PALETTE.length) return null;
  let best = null;
  let bestDist = Infinity;
  for (const entry of PALETTE) {
    const d =
      (rgb[0] - entry.rgb[0]) ** 2 +
      (rgb[1] - entry.rgb[1]) ** 2 +
      (rgb[2] - entry.rgb[2]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = entry;
    }
  }
  return best ? { token: best.name, tokenHex: best.hex, distance: Math.round(Math.sqrt(bestDist)) } : null;
}

const SEMI_COMPONENT_MAP = [
  { pattern: /^(appshell|dashboardlayout|shell)$/i, semi: "AppShell (@semi/ui)" },
  { pattern: /^(mobiletabbar|bottomnav|bottombar)$/i, semi: "MobileTabBar (@semi/ui)" },
  { pattern: /^(pagetitle|pageheader|pagetabstitle)$/i, semi: "PageTitle / TextTabs (@semi/ui)" },
  { pattern: /^(subpagetoolbar|toolbar|filterbar)$/i, semi: "StickyContextBar / SubpageToolbar (@semi/ui)" },
  { pattern: /^(kpicard|kpi|statcard|metriccard)$/i, semi: "KpiCard (@semi/ui)" },
  { pattern: /^(modal|dialog)$/i, semi: "Modal (@semi/ui)" },
  { pattern: /^(ui|primitives)$/i, semi: "Direct @semi/ui + @semi/ui/styles imports (remove wrapper barrel)" },
  { pattern: /^(icon|icons|svgicon|appicon)$/i, semi: "Icon / IconTile (@semi/ui)" },
  { pattern: /^(chip|tag|filterchip)$/i, semi: "Chip / NewTag / CountBadge (@semi/ui)" },
  { pattern: /^(pill|pills|segmented|tabs|tabbar)$/i, semi: "PillTabs / SegmentedControl / TextTabs (@semi/ui)" },
  { pattern: /^(select|customselect|dropdown)$/i, semi: "CustomSelect (@semi/ui)" },
  { pattern: /^(combobox|customcombobox|autocomplete)$/i, semi: "CustomCombobox (@semi/ui)" },
  { pattern: /^(numberinput|numericinput|stepper)$/i, semi: "NumberInput (@semi/ui)" },
  { pattern: /^(numpad|numpadpopup)$/i, semi: "NumPadPopup (@semi/ui)" },
  { pattern: /^(datepicker|dateinput|calendar)$/i, semi: "DatePicker (@semi/ui)" },
  { pattern: /^(search|searchinput|searchbar|searchbox)$/i, semi: "SearchInput (@semi/ui)" },
  { pattern: /^(pagination|pager)$/i, semi: "Pagination (@semi/ui)" },
  { pattern: /^(sidepanel|sidebar|drawer)$/i, semi: "SidePanel / AppShell (@semi/ui)" },
  { pattern: /^(skeleton|shimmer|loading|loader|spinner)$/i, semi: "Skeleton / PageSkeleton (@semi/ui)" },
  { pattern: /^(refreshbutton|reloadbutton)$/i, semi: "RefreshButton (@semi/ui)" },
  { pattern: /^(pageactions|headeractions|toolbaractions)$/i, semi: "PageActions (@semi/ui)" },
  { pattern: /^(appheader|header|navbar|topbar)$/i, semi: "AppHeader (@semi/ui)" },
  { pattern: /^(confirm|confirmdialog|confirmmodal|alertdialog)$/i, semi: "confirmDialog + ConfirmHost (@semi/ui)" },
  { pattern: /^(externallink|outlink)$/i, semi: "ExternalLink (@semi/ui)" },
  { pattern: /^(markdown|mdrenderer)$/i, semi: "Markdown (@semi/ui)" },
  { pattern: /^(button|btn|iconbutton)$/i, semi: "Button / BTN_SUBTLE / BTN_PRIMARY / BTN_INVERSE (@semi/ui)" },
  { pattern: /^(card|panel|surface)$/i, semi: "CARD / CARD_HOVER (@semi/ui/styles)" },
];

/** Names a file imports from @semi/ui or @semi/ui/styles. */
function semiImports(src) {
  const names = new Set();
  for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']@semi\/ui(?:\/styles)?["']/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
      if (name) names.add(name);
    }
  }
  return names;
}

/** The 1.6.0 tool page test on page.tsx alone (#16): kept as it was for the 1.6.0 findings. */
const legacyIsToolPage = (src) => /\bAppHeader\b/.test(src) && /<canvas\b|\bCanvas\b|\bVIEWPORT_[A-Z_]+|\bviewport\b/i.test(src);
/**
 * A tool file: AppHeader and a canvas / viewport in the same file (#16, #285): `<canvas>`, a `<…Canvas>` /
 * `<…Viewport…>` element (`<CanvasEditor`, `<Viewport3D`) or `VIEWPORT_*`. A bare `viewport` word counts only in the
 * page itself, never Next's viewport API (`export const viewport` / `generateViewport`, `import type { Viewport } from
 * "next"`, a `: Viewport` / `satisfies Viewport` type): a root layout has one in every app. For the page, its AppHeader
 * may sit in a file the page renders directly (`<ToolHeader />` next to `<Viewport3D />`).
 */
const CANVAS_RX = /<\w*(?:canvas|Canvas|Viewport)\w*\b|\bCanvas\b|\bVIEWPORT_[A-Z_]+/;
const stripNextViewport = (src) =>
  src
    .replace(/\bexport\s+(?:const|let|async\s+function|function)\s+(?:viewport|generateViewport)\b/g, "")
    .replace(/\bimport\s+(?:type\s+)?\{[^}]*\}\s*from\s*["']next["']/g, "")
    .replace(/(?::|\bsatisfies)\s*(?:Promise<\s*)?Viewport\b/g, "");
const isToolFile = (src, { page = false, header = false } = {}) => {
  if (!header && !/\bAppHeader\b/.test(src)) return false;
  if (CANVAS_RX.test(src)) return true;
  return page && /\bviewport\b/i.test(stripNextViewport(src));
};
/** The page anatomy that carries a list's search / filters / actions (#115, #139). */
const TOOLBAR_RX = /\b(SubpageToolbar|StickyContextBar|STICKY_TOOLBAR)\b/;
/** The 1.6.0 verdict on the page file alone: such a page is flagged and blocking, whatever the new rules say (#285). */
const legacyIsListPage = (src) => !legacyIsToolPage(src) && /\.map\(/.test(src) && /<(?:table|Table|DataTable|ul|ol|Card|Item)\b|\bgrid\b|\bgrid-cols-|\bCARD\b/.test(src);
/**
 * A navigation file by its name (a menu, a sidebar, a header, tabs): its mapped links are no list of records (#285).
 * A file holding `<DataTable … rows=` is a list view whatever its name (`ProductTabs.tsx`).
 */
const isNavFile = (abs, src) =>
  /(?:nav|menu|sidebar|header|footer|breadcrumbs?|tabbar|tabs)(?:\.[jt]sx?)$/i.test(basename(abs)) && !DATA_TABLE_RX.test(src);
/** The [start, end) spans of the `<nav>` / `role="navigation"` elements of a file. */
function navSpans(src) {
  const spans = [];
  for (const m of src.matchAll(/<(nav)\b|<(\w+)\b[^<>]*?\brole=\{?["']navigation["']/g)) {
    const tag = m[1] || m[2];
    const rx = new RegExp(String.raw`<${tag}\b(?![^<>]*/>)|</${tag}\s*>`, "g");
    rx.lastIndex = m.index + 1;
    let depth = 1;
    let end = src.length;
    for (let x; (x = rx.exec(src)); ) {
      depth += x[0][1] === "/" ? -1 : 1;
      if (depth === 0) {
        end = rx.lastIndex;
        break;
      }
    }
    spans.push([m.index, end]);
  }
  return spans;
}
/** listLine of a reached file, not counting a list mapped inside its `<nav>` (a pagination `<nav>` next to it is no nav list). */
function listLineOutsideNav(src) {
  const spans = navSpans(src);
  return listLine(src, (i) => spans.some(([a, b]) => i > a && i < b));
}

const DATA_TABLE_RX = /<DataTable\b(?:=>|[^>])*?\brows=/;
// a list container: a table, a list, a card grid (a grid with columns, not a centring `grid place-items-center`)
const LIST_BOX_RX = /<(?:table|Table|DataTable|ul|ol|CardGrid|ItemGroup)\b|\bgrid-cols-|\bgrid-template-columns\b|\bauto-(?:fill|fit)\b/;
// what a list maps each item to: a row, a list item, a card / item / tile component
const LIST_ITEM = String.raw`<(?:tr|li|TableRow|Card|Item|[A-Z]\w*(?:Card|Item|Row|Tile))\b|<\w+[^>]*\bclassName=\{?\s*(?:cn\()?CARD(?:_HOVER)?\b`;
// the callback of a .map( returns that element: `(r) => <tr`, `r => (<li`, `(r, i) => { …; return (<Card`
const MAP_TO_ITEM_RX = new RegExp(
  String.raw`^\.map\(\s*(?:async\s+)?(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[\w$]+)\s*(?::[^=]*)?=>\s*(?:\(\s*)?(?:${LIST_ITEM}|\{(?:[^{}]|\{[^{}]*\}){0,600}?return\s*\(?\s*(?:${LIST_ITEM}))`,
);

/**
 * Line (1-based) where a file renders a list: `<DataTable … rows=`, or a `.map(` whose callback renders a row, a list
 * item or a card inside a table / list / card grid. 0 when it renders none.
 */
export function listLine(src, skip = () => false) {
  const at = (index) => src.slice(0, index).split("\n").length;
  const dt = src.match(DATA_TABLE_RX);
  if (dt) return at(dt.index);
  if (!LIST_BOX_RX.test(src)) return 0;
  for (const m of src.matchAll(/\.map\(/g)) if (!skip(m.index) && MAP_TO_ITEM_RX.test(src.slice(m.index, m.index + 800))) return at(m.index);
  return 0;
}

/**
 * A detail route shows one record: the last segment is a parameter (`orders/[id]/page.tsx`) AND the parent folder is a
 * route of its own (`orders/page.tsx`, the list it opens from). A table of its lines is part of the record, not a list
 * people search and filter (§4d); its header is #304's `detail-header`. `shop/[category]/page.tsx` with no
 * `shop/page.tsx` is a list route. Only for findings new in 1.x: a 1.6.0 finding is never dropped (#285).
 */
export function isDetailRoute(abs) {
  if (!/(?:^|[\\/])\[[^\].\\/]+\][\\/]page\.tsx$/.test(abs)) return false;
  const parent = dirname(dirname(abs));
  return ["page.tsx", "page.jsx", "page.js"].some((f) => existsSync(join(parent, f)));
}

/**
 * A file that renders a list or grid of items, so the page needs a SubpageToolbar / StickyContextBar.
 * A tool page (AppHeader with a canvas / viewport) is not one, whatever it maps (#16).
 */
export function isListPage(src) {
  return !isToolFile(src, { page: true }) && listLine(src) > 0;
}

/**
 * Blank JS / TS comments to spaces while keeping exact character offsets and newlines (`stripComments(s).length === s.length`),
 * without entering string mode on apostrophes inside JSX text (`<p>user's</p>`).
 */
const stripComments = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, pre) => pre + " ".repeat(m.length - pre.length));

const lineAt = (src, idx) => src.slice(0, idx).split("\n").length;

/** Index of the closing delimiter matching `code[start]` (`{`→`}`, `[`→`]`, `(`→`)`, `<`→`>`), skipping strings; -1 if unclosed. */
function scanBalanced(code, start, openCh, closeCh) {
  let depth = 0;
  for (let i = start; i < code.length; i++) {
    const c = code[i];
    if (c === "'" || c === '"' || c === "`") {
      const q = c;
      i++;
      while (i < code.length && code[i] !== q) {
        if (code[i] === "\\") i++;
        else if (q === "`" && code[i] === "$" && code[i + 1] === "{") {
          const end = scanBalanced(code, i + 1, "{", "}");
          if (end < 0) return -1;
          i = end;
        }
        i++;
      }
      continue;
    }
    if (c === openCh) depth++;
    else if (c === closeCh && --depth === 0) return i;
  }
  return -1;
}

/**
 * Parse a JSX opening tag starting at `<Tag…` (`ltIdx`), skipping generic type args (`<DataTable<Row> …>`) and `{…}`
 * expressions so `=>` or `>` inside props never end the tag early.
 */
function jsxOpenTag(code, ltIdx) {
  let i = ltIdx + 1;
  while (i < code.length && /[\w$.]/.test(code[i])) i++;
  if (code[i] === "<") {
    const gEnd = scanBalanced(code, i, "<", ">");
    if (gEnd > i) i = gEnd + 1;
  }
  const attrStart = i;
  for (; i < code.length; i++) {
    const c = code[i];
    if (c === "{") {
      const end = scanBalanced(code, i, "{", "}");
      if (end < 0) return { end: code.length, selfClosing: false, attrs: code.slice(attrStart) };
      i = end;
    } else if (c === "'" || c === '"') {
      const q = c;
      i++;
      while (i < code.length && code[i] !== q) i += code[i] === "\\" ? 2 : 1;
    } else if (c === ">") {
      let k = i - 1;
      while (k > attrStart && /\s/.test(code[k])) k--;
      const selfClosing = code[k] === "/";
      return { end: i + 1, selfClosing, attrs: code.slice(attrStart, selfClosing ? k : i) };
    }
  }
  return { end: code.length, selfClosing: false, attrs: code.slice(attrStart) };
}

/**
 * Character `[start, end)` spans of JSX elements whose tag matches `tagRx` (both `<Tag … />` and `<Tag …>…</Tag>`),
 * plus `<div|section|article>` boxes styled as cards when `cardBoxes` is true.
 */
function jsxSpans(code, tagRx, { cardBoxes = false } = {}) {
  const spans = [];
  const tokenRx = /<(\/?)([A-Za-z][\w.]*)\b/g;
  const tokens = [];
  for (let m; (m = tokenRx.exec(code)); ) {
    if (m[1] === "/") {
      const gt = code.indexOf(">", m.index);
      if (gt < 0) break;
      tokens.push({ close: true, name: m[2], start: m.index, end: gt + 1 });
      tokenRx.lastIndex = gt + 1;
    } else {
      const open = jsxOpenTag(code, m.index);
      tokens.push({ close: false, name: m[2], start: m.index, end: open.end, selfClosing: open.selfClosing, attrs: open.attrs });
      tokenRx.lastIndex = open.end;
    }
  }
  const matchesTarget = (t) =>
    tagRx.test(t.name) ||
    (cardBoxes && /^(?:div|section|article)$/.test(t.name) && /\b(?:CARD(?:_BORDERED|_HOVER|_ACTIVE)?|bg-card|rounded-card)\b/.test(t.attrs));
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.close || !matchesTarget(t)) continue;
    if (t.selfClosing) {
      spans.push([t.start, t.end]);
      continue;
    }
    let depth = 1;
    let end = code.length;
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].name !== t.name) continue;
      if (tokens[j].close) {
        if (--depth === 0) {
          end = tokens[j].end;
          break;
        }
      } else if (!tokens[j].selfClosing) depth++;
    }
    spans.push([t.start, end]);
  }
  return spans;
}

const inSpans = (spans, idx) => spans.some(([a, b]) => idx >= a && idx < b);

/** Split the inside of `[…]` at top-level commas (`depth === 0`), skipping `{…}`, `[…]`, `(…)` and strings. */
function splitTopLevelArray(inner) {
  const out = [];
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === "'" || c === '"' || c === "`") {
      const q = c;
      i++;
      while (i < inner.length && inner[i] !== q) {
        if (inner[i] === "\\") i++;
        else if (q === "`" && inner[i] === "$" && inner[i + 1] === "{") {
          const end = scanBalanced(inner, i + 1, "{", "}");
          if (end < 0) return out;
          i = end;
        }
        i++;
      }
    } else if (c === "{" || c === "[" || c === "(") {
      const close = c === "{" ? "}" : c === "[" ? "]" : ")";
      const end = scanBalanced(inner, i, c, close);
      if (end < 0) return out;
      i = end;
    } else if (c === ",") {
      out.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = inner.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

/** Extract the `{ … }` expression of `propName={…}` from JSX attributes (`inner` without outer `{}`). */
function jsxBraceProp(attrs, propRx) {
  const rx = new RegExp(String.raw`\b(?:${propRx})\s*=\s*\{`);
  const m = rx.exec(attrs);
  if (!m) return null;
  const openIdx = m.index + m[0].length - 1;
  const closeIdx = scanBalanced(attrs, openIdx, "{", "}");
  return closeIdx < 0 ? null : attrs.slice(openIdx + 1, closeIdx).trim();
}

/** Return `attrs` with every `prop={…}` matching `propRx` stripped across its full `prop={…}` span. */
function stripJsxBraceProps(attrs, propRx) {
  const rx = new RegExp(String.raw`\b(?:${propRx})\s*=\s*\{`);
  let out = attrs;
  for (;;) {
    const m = rx.exec(out);
    if (!m) break;
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = scanBalanced(out, openIdx, "{", "}");
    if (closeIdx < 0) break;
    out = out.slice(0, m.index) + " " + out.slice(closeIdx + 1);
  }
  return out;
}

/** Balanced RHS expression slice starting at `rhsStart` (arrays, `useMemo(...)`, `.filter(...).map(...)` chains). */
function rhsExprSlice(code, rhsStart) {
  let i = rhsStart;
  while (i < code.length && /\s/.test(code[i])) i++;
  const start = i;
  while (i < code.length) {
    if (code[i] === "[" || code[i] === "(" || code[i] === "{") {
      const close = code[i] === "[" ? "]" : code[i] === "(" ? ")" : "}";
      const end = scanBalanced(code, i, code[i], close);
      if (end < 0) break;
      i = end + 1;
    } else if (/^[A-Za-z_$]/.test(code.slice(i))) {
      const idm = /^[A-Za-z_$][\w$]*/.exec(code.slice(i));
      i += idm[0].length;
    } else {
      break;
    }
    for (;;) {
      let k = i;
      while (k < code.length && /\s/.test(code[k])) k++;
      if (code[k] === ".") {
        k++;
        while (k < code.length && /\s/.test(code[k])) k++;
        const pm = /^[A-Za-z_$][\w$]*/.exec(code.slice(k));
        if (!pm) break;
        i = k + pm[0].length;
        continue;
      }
      if (code[k] === "<") {
        const gEnd = scanBalanced(code, k, "<", ">");
        if (gEnd > k) {
          let afterG = gEnd + 1;
          while (afterG < code.length && /\s/.test(code[afterG])) afterG++;
          if (code[afterG] === "(") {
            i = afterG;
            break;
          }
        }
      }
      if ((code[k] === "(" || code[k] === "[") && !code.slice(i, k).includes("\n")) {
        i = k;
        break;
      }
      return code.slice(start, i);
    }
  }
  return code.slice(start, i);
}

/**
 * Under the 1.6.0 `dense` default, AppShell leaves 622px at 768px and 674px at 820px (72px rail, 8px frame+gap,
 * 24px card padding): 5 standard columns take 591px (627px with `selectable`, fitting 820px), whereas 6 columns take
 * 696px (733px with `selectable`) and overflow both 768px and 820px (1.5 legacy 6 columns = 665px still fit 820px).
 */
export const TABLE_FOLD_MIN_COLUMNS = 6;
const TABLE_ACTION_CELL_RX =
  /<(?:Button|IconButton|SplitButton|PageActions|button)\b|\b(?:BTN_(?:PRIMARY|SECONDARY|SUBTLE|SURFACE|INVERSE|OUTLINE|GHOST|DANGER|ICON|SM|XS|PILL)|ICON_BTN)\b/;
const DETAIL_HEADER_RX = /\b(?:MinimalHeader|ReaderHeader|DetailOverlay|WorkspaceHeader|AppHeader)\b/;
const SHAPED_SKELETON_RX = /\b(?:SkeletonList|SkeletonTable|SkeletonDetail|SkeletonCard|SkeletonGrid|SkeletonRows|PageSkeleton)\b/;
const AUTH_OR_UTILITY_ROUTE_RX =
  /(?:^|\/)(?:\(auth\)|login|signin|signup|register|forgot-password|reset-password|verify|auth|oauth|callback|logout|invite|join|pin|share|public|present|print|embed|onboarding|setup)(?:\/|$)/i;

function isRedirectOnlyPage(code) {
  if (/<[A-Za-z]/.test(code)) return false;
  return /\b(?:redirect|permanentRedirect|notFound)\s*\(/.test(code) || (/\brouter\.replace\s*\(/.test(code) && /\breturn\s+null\b/.test(code));
}

const isInterceptOrSlot = (rel) => /(?:^|\/)@[^/]+\//.test(rel) || /(?:^|\/)\(\.+\)/.test(rel);

/** `[start, end)` body spans of local components named like a picker / modal / dialog / drawer inside one file. */
function overlayComponentSpans(code, suffixRx = /(?:Picker|Chooser|Selector|Modal|Dialog|Drawer)$/) {
  const spans = [];
  const rx = /\b(?:function\s+([A-Za-z_$]\w*)\s*\([^)]*\)\s*\{|(?:const|let)\s+([A-Za-z_$]\w*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$]\w*)\s*(?::[^=]*)?=>\s*\{)/g;
  for (let m; (m = rx.exec(code)); ) {
    const name = m[1] || m[2];
    if (!suffixRx.test(name)) continue;
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = scanBalanced(code, openIdx, "{", "}");
    if (closeIdx > openIdx) spans.push([m.index, closeIdx + 1]);
  }
  return spans;
}

/** First hand-made navigation `<aside>` line (1-based) in `src`, or 0 when none (SidePanel / AppShell / dialog asides excluded). */
function handmadeSidebarLine(src, code) {
  if (/\b(?:AppShell|SidePanel|SubNav|DetailOverlay)\b/.test(code)) return 0;
  for (const m of code.matchAll(/<aside\b/g)) {
    const open = jsxOpenTag(code, m.index);
    if (/\brole\s*=\s*\{?["']dialog["']|\baria-modal\b/.test(open.attrs)) continue;
    const spans = jsxSpans(code.slice(m.index), /^aside$/);
    const body = spans.length ? code.slice(m.index, m.index + spans[0][1]) : code.slice(m.index, m.index + 800);
    if (
      /<nav\b/.test(body) ||
      /\b(?:sidebarCollapsed|border-r|-translate-x-full)\b/.test(open.attrs) ||
      (/\bmax-md:hidden\b/.test(open.attrs) && /\bw-\d+\b/.test(open.attrs) && /<(?:a|Link|button|Button)\b|\bonClick=/.test(body))
    )
      return lineAt(src, m.index);
  }
  return 0;
}

const UI_LIBS = [
  ["@mui/material", "Material UI (MUI)"],
  ["antd", "Ant Design"],
  ["@chakra-ui/react", "Chakra UI"],
  ["@mantine/core", "Mantine"],
  ["@radix-ui/react-dialog", "Radix UI / shadcn"],
  ["@headlessui/react", "Headless UI"],
  ["styled-components", "styled-components"],
  ["@emotion/react", "Emotion CSS-in-JS"],
  ["lucide-react", "lucide-react icons"],
  ["@heroicons/react", "Heroicons"],
  ["react-icons", "react-icons"],
];

function walkCode(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".next", "out", "dist", "build", ".git", "venv", ".venv"].includes(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkCode(p, out);
    else if (/\.(tsx?|jsx?|mjs|css)$/.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** Folders git ignores under root (absolute, no trailing slash), or an empty set outside a git work tree. */
function gitIgnoredDirs(root) {
  const r = spawnSync("git", ["-C", root, "ls-files", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" });
  if (r.status !== 0 || !r.stdout) return new Set();
  return new Set(r.stdout.split("\n").filter((l) => l.endsWith("/")).map((l) => resolve(root, l.slice(0, -1))));
}

/**
 * Discover all Next.js / React frontend packages under rawCwd (up to depth 4). Skips what the repository does not ship:
 * folders git ignores (scratch copies, cloned data) and nested repositories (their own .git: submodules, vendored
 * editors), each listed in `skipped`, unless a path in `include` asks for it. Returns the app dirs, with `.skipped`.
 */
export function discoverFrontendApps(rawCwd = process.cwd(), { include = [] } = {}) {
  const root = resolve(rawCwd);
  const found = [];
  const skipped = [];
  const ignored = gitIgnoredDirs(root);
  const included = include.map((d) => resolve(root, d));
  const isIncluded = (dir) => included.some((d) => dir === d || dir.startsWith(d + sep) || d.startsWith(dir + sep));

  function search(dir, depth) {
    if (depth > 4 || !existsSync(dir)) return;
    if (dir !== root && !isIncluded(dir)) {
      if (ignored.has(dir)) return skipped.push({ dir: relative(root, dir), reason: "git-ignored" });
      if (existsSync(join(dir, ".git"))) return skipped.push({ dir: relative(root, dir), reason: "nested-repo" });
    }
    const pkgPath = join(dir, "package.json");
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        if (deps.next || deps.react) {
          found.push(dir);
          return; // don't recurse inside an app's own subdirs
        }
      } catch {
        // ignore
      }
    }
    for (const name of readdirSync(dir)) {
      if (["node_modules", ".next", "out", "dist", "build", ".git", "venv", ".venv", "backend"].includes(name) || name.startsWith(".")) {
        continue;
      }
      const sub = join(dir, name);
      try {
        if (statSync(sub).isDirectory()) search(sub, depth + 1);
      } catch {
        // ignore
      }
    }
  }

  search(root, 0);
  // Only the skipped folders that hold an app are worth a line.
  found.skipped = skipped.filter((x) => hasApp(join(root, x.dir)));
  return found;
}

/** Whether a folder holds a Next.js / React package within depth 3 (for the "skipped" lines). */
function hasApp(dir, depth = 0) {
  if (depth > 3 || !existsSync(dir)) return false;
  try {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    if ({ ...pkg.dependencies, ...pkg.devDependencies }.next || { ...pkg.dependencies, ...pkg.devDependencies }.react) return true;
  } catch {
    // no package.json
  }
  try {
    return readdirSync(dir).some((n) => !["node_modules", ".git", ".next", "dist", "build", "out"].includes(n) && statSync(join(dir, n)).isDirectory() && hasApp(join(dir, n), depth + 1));
  } catch {
    return false;
  }
}

/** The dirs and files the audit reads in one app (semi-lint.json "scan" when present). */
export function scanTargets(cwd) {
  const cfg = loadConfig(cwd);
  const dirs = cfg._found
    ? cfg.scan.filter((d) => existsSync(join(cwd, d)))
    : ["src/app", "src/components", "src/pages", "src/modules", "app", "components", "pages", "modules"].filter(
        (d, idx, arr) => existsSync(join(cwd, d)) && !arr.slice(0, idx).some((prev) => d.startsWith(prev + "/")),
      );
  const files = [...new Set((dirs.length ? dirs.map((d) => join(cwd, d)) : [cwd]).flatMap((d) => walkCode(d, [])))].sort();
  return { cfg, scanDirs: dirs, files };
}

const isRoutePage = (rel) => /(?:^|\/)page\.tsx$/.test(rel);

/**
 * `// semi-check-allow subpage-toolbar: <reason>` (or the same in a block comment) in the raw source of the page or its
 * list file (#341): the reason, or null. Comments are stripped by the audit's own reads, so this reads the raw text; an
 * empty reason does not count.
 */
function allowReason(sources) {
  for (const src of sources)
    for (const m of src.matchAll(/(?:\/\/|\/\*)[ \t]*semi-check-allow[ \t]+subpage-toolbar[ \t]*:([^\n]*)/g)) {
      const reason = m[1].replace(/\*\/.*$/, "").trim();
      if (reason) return reason;
    }
  return null;
}

/** `[start, end)` of the declaration of the local component `name` (`function X(…) {…}`, `const X = (…) => {…} | (…)`), or null. */
function componentSpan(code, name) {
  const m = new RegExp(String.raw`\b(?:function\s+|(?:const|let)\s+)${name.replace(/\$/g, "\\$")}\b`).exec(code);
  if (!m) return null;
  let i = m.index + m[0].length;
  const skipWs = () => {
    while (/\s/.test(code[i] || "")) i++;
  };
  const balanced = (open, close) => {
    const e = scanBalanced(code, i, open, close);
    return e < 0 ? -1 : e + 1;
  };
  if (m[0].startsWith("function")) {
    skipWs();
    if (code[i] === "<") {
      const e = scanBalanced(code, i, "<", ">");
      if (e < 0) return null;
      i = e + 1;
      skipWs();
    }
    if (code[i] !== "(") return null;
    const pe = balanced("(", ")");
    if (pe < 0) return null;
    i = pe;
    const b = code.indexOf("{", i);
    const be = b < 0 ? -1 : scanBalanced(code, b, "{", "}");
    return be < 0 ? null : [m.index, be + 1];
  }
  // const X[: Type] = value: the first `=` that is neither `==` nor `=>`
  const eq = /=(?![=>])/.exec(code.slice(i));
  if (!eq) return null;
  i += eq.index + 1;
  skipWs();
  if (/^async\b/.test(code.slice(i, i + 6))) {
    i += 5;
    skipWs();
  }
  if (code[i] === "(") {
    const pe = balanced("(", ")");
    if (pe < 0) return null;
    i = pe;
  } else {
    const id = /^[A-Za-z_$][\w$]*/.exec(code.slice(i));
    if (!id) return null;
    i += id[0].length;
    if (code[i] === "(") {
      // memo(...) / forwardRef(...)
      const pe = balanced("(", ")");
      return pe < 0 ? null : [m.index, pe];
    }
  }
  const arrow = code.indexOf("=>", i);
  if (arrow < 0) return null;
  i = arrow + 2;
  skipWs();
  if (code[i] === "{") {
    const e = balanced("{", "}");
    return e < 0 ? null : [m.index, e];
  }
  if (code[i] === "(") {
    const e = balanced("(", ")");
    return e < 0 ? null : [m.index, e];
  }
  const end = code.indexOf(";", i);
  return [m.index, end < 0 ? code.length : end];
}

/**
 * A form page (#341): the file holds a JSX `<form` or `<FormActions`, or calls `useUnsavedGuard(`, outside Modal /
 * Drawer / Dialog / overlay components. Read on the real apps, three more pieces of the first reading were dropped:
 * a `useUnsavedGuard(` call in a file that also renders an overlay guards that overlay's form (a list with a create
 * Drawer), and a `<Field` alone is a filter row as often as a form, so it never counts by itself (a form page has
 * `<form`, `<FormActions` or the guard next to its fields). A search `<form role="search">` is no form page; a `Field`
 * type or identifier does not count (JSX only).
 */
function hasFormSignal(src) {
  const code = stripComments(src);
  const spans = [...jsxSpans(code, /^(?:Modal|Drawer|Dialog|Popover|DetailOverlay)$/), ...overlayComponentSpans(code)];
  // a component of this file rendered inside an overlay is overlay content too (`<Modal><CreateForm /></Modal>`), also
  // nested, whatever its signature (typed props, a return type, `React.FC`, an expression body in parentheses)
  const seen = new Set();
  for (let grew = true; grew; ) {
    grew = false;
    for (const u of [...code.matchAll(/<([A-Z]\w*)\b/g)]) {
      if (seen.has(u[1]) || !inSpans(spans, u.index)) continue;
      seen.add(u[1]);
      const span = componentSpan(code, u[1]);
      if (span && !inSpans([span], u.index)) {
        spans.push(span);
        grew = true;
      }
    }
  }
  for (const m of code.matchAll(/\buseUnsavedGuard\s*\(|<(?:form|FormActions)\b/g)) {
    if (inSpans(spans, m.index)) continue;
    if (m[0].startsWith("use")) {
      if (spans.length) continue;
      return true;
    }
    if (m[0] === "<form") {
      const { attrs } = jsxOpenTag(code, m.index);
      if (/\brole\s*=\s*\{?["']search["']/.test(attrs)) continue;
      const span = jsxSpans(code.slice(m.index), /^form$/)[0];
      const body = span ? code.slice(m.index, m.index + span[1]) : attrs;
      if (/<SearchInput\b|\btype\s*=\s*\{?["']search["']/.test(body) && !/<(?:FormActions|Field)\b/.test(body)) continue;
    }
    return true;
  }
  return false;
}

/** A call of the URL-state hooks of @semi/ui (tabs and filters live in the URL). */
const URL_STATE_RX = /\b(?:useTabParam|useFilterParams)\s*(?:<[^>;{}]*>)?\s*\(/;

/**
 * The text of what a name is defined as in one file (stripped code): a function / arrow body, a default export, an
 * alias (`export { x as default }`, `const useX = useTabParam`). One alias hop at most (#341). "" when not found.
 */
function hookBody(code, name, depth = 0) {
  if (depth > 2) return "";
  const esc = (x) => x.replace(/\$/g, "\\$");
  const valueBody = (at) => {
    let i = at;
    while (/\s/.test(code[i] || "")) i++;
    const asyncM = /^async\s+/.exec(code.slice(i, i + 12));
    if (asyncM) i += asyncM[0].length;
    if (code.startsWith("function", i)) {
      const p = code.indexOf("(", i);
      const pe = p < 0 ? -1 : scanBalanced(code, p, "(", ")");
      const b = pe < 0 ? -1 : code.indexOf("{", pe);
      const be = b < 0 ? -1 : scanBalanced(code, b, "{", "}");
      return be < 0 ? "" : code.slice(b, be + 1);
    }
    let j = i;
    if (code[i] === "(") {
      const pe = scanBalanced(code, i, "(", ")");
      if (pe < 0) return "";
      j = pe + 1;
    } else {
      const id = /^[A-Za-z_$][\w$]*/.exec(code.slice(i));
      if (!id) return "";
      j = i + id[0].length;
    }
    const arrow = /^\s*(?::[^=]*?)?=>\s*/.exec(code.slice(j));
    if (!arrow) return code[i] === "(" ? "" : { ident: code.slice(i, j) };
    const k = j + arrow[0].length;
    if (code[k] === "{") {
      const e = scanBalanced(code, k, "{", "}");
      return e < 0 ? "" : code.slice(k, e + 1);
    }
    // an expression body ends at a `;` or a newline outside brackets and strings (a file without semicolons)
    let depth = 0;
    let e = k;
    for (; e < code.length; e++) {
      const c = code[e];
      if (c === "'" || c === '"' || c === "`") {
        const q = c;
        for (e++; e < code.length && code[e] !== q; e++) if (code[e] === "\\") e++;
      } else if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      else if (depth <= 0 && (c === ";" || c === "\n")) break;
    }
    return code.slice(k, e);
  };
  const fromValue = (at) => {
    const v = valueBody(at);
    if (typeof v === "string") return v;
    return /^(?:useTabParam|useFilterParams)$/.test(v.ident) ? `${v.ident}(` : hookBody(code, v.ident, depth + 1);
  };
  let id = name;
  if (name === "default") {
    const m = /\bexport\s+default\s+/.exec(code);
    if (m) {
      const fm = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)?/.exec(code.slice(m.index + m[0].length));
      if (!fm || !fm[1]) return fromValue(m.index + m[0].length);
      id = fm[1];
    } else {
      const a = code.match(/\bexport\s*\{[^}]*\b([A-Za-z_$][\w$]*)\s+as\s+default\b/);
      return a ? hookBody(code, a[1], depth + 1) : "";
    }
  }
  const fn = new RegExp(String.raw`\bfunction\s*\*?\s*${esc(id)}\b`).exec(code);
  if (fn) return fromValue(fn.index);
  const decl = new RegExp(String.raw`\b(?:const|let|var)\s+${esc(id)}\b(?:\s*:[^=]+?)?\s*=\s*`).exec(code);
  if (decl) return fromValue(decl.index + decl[0].length);
  const alias = new RegExp(String.raw`\bexport\s*\{[^}]*\b([A-Za-z_$][\w$]*)\s+as\s+${esc(id)}\b`).exec(code);
  return alias ? hookBody(code, alias[1], depth + 1) : "";
}

/**
 * What each route page renders (#285): the page and the local files it imports (depth ≤ 3, resolve.mjs), plus its
 * route's layout.tsx / template.tsx and what they import ("chrome": a header or a URL hook there counts for the page,
 * a nav there does not make it a list page). A file that 3 pages or more AND more than half of the pages reach is
 * shared (a menu, a page frame): it neither makes a page a list page nor gives it a toolbar. A `<DataTable … rows=`
 * view is never shared.
 */
export function pageGraph(cwd, pageFiles) {
  const resolver = createResolver(cwd);
  const appRoots = [join(cwd, "src", "app"), join(cwd, "app")].filter((d) => existsSync(d));
  const appRootOf = (abs) => appRoots.find((r) => abs === r || abs.startsWith(r + sep)) || appRoots[0] || cwd;
  const pages = pageFiles.map((abs) => {
    const own = resolver.walk(abs);
    const appRoot = appRootOf(abs);
    const layouts = routeLayouts(abs, cwd);
    // the layouts of the page's own route segments, up to (not including) the root layout / template in appRoot: only
    // these can give the page its toolbar (a toolbar in the root layout would clear every page of the app)
    const segmentLayouts = layouts.filter((l) => dirname(l) !== appRoot && dirname(l) !== cwd);
    const chrome = new Map();
    const segmentChrome = new Set();
    const barrels = new Set(own.barrels);
    const unread = [...own.unread];
    let shellLayoutDir = null;
    for (const l of layouts) {
      const w = resolver.walk(l);
      if ([...w.files.keys()].some((f) => /\b(?:AppShell|AppHeader)\b/.test(stripComments(resolver.read(f))))) {
        shellLayoutDir = dirname(l);
      }
      for (const [f, info] of w.files) {
        if (!chrome.has(f)) chrome.set(f, info);
        if (segmentLayouts.includes(l)) segmentChrome.add(f);
      }
      w.barrels.forEach((b) => barrels.add(b));
      unread.push(...w.unread);
    }
    return { abs, rel: relative(cwd, abs).split(sep).join("/"), appRoot, shellLayoutDir, files: own.files, chrome, segmentChrome, layouts, segmentLayouts, barrels, unread };
  });
  const reach = new Map();
  for (const p of pages) for (const f of p.files.keys()) if (f !== p.abs) reach.set(f, (reach.get(f) || 0) + 1);
  // shared: reached by 3 pages or more AND by more than half of them; a file holding `<DataTable … rows=` is a list
  // view, never shared chrome (two list pages on one view are both list pages)
  const shared = new Set([...reach].filter(([f, n]) => n >= 3 && n > pages.length / 2 && !DATA_TABLE_RX.test(resolver.read(f))).map(([f]) => f));
  const all = new Set(pages.flatMap((p) => [...p.files.keys(), ...p.chrome.keys(), ...p.barrels]));
  // The `use*` hooks the page's files call, resolved to where they are defined at any depth (#341: a wrapper over
  // useTabParam). The audit reads those files (one level), so they are hashed by fingerprint() like any other file.
  const hookCache = new Map();
  const hooksOf = (file) => {
    if (!hookCache.has(file)) {
      const found = new Map();
      for (const m of stripComments(resolver.read(file)).matchAll(/\b(use[A-Z][\w$]*)\s*\(/g)) {
        if (found.has(m[1]) || /^(?:useTabParam|useFilterParams)$/.test(m[1])) continue;
        const d = resolver.definitionOf(file, m[1]);
        if (d) found.set(m[1], d);
      }
      hookCache.set(file, found);
    }
    return hookCache.get(file);
  };
  for (const p of pages)
    for (const f of new Set([...p.files.keys(), ...p.chrome.keys()]))
      for (const d of hooksOf(f).values()) {
        all.add(d.file);
        d.barrels.forEach((b) => all.add(b));
      }
  return { pages, shared, all, read: resolver.read, hooksOf };
}

/** Hash of everything the audit reads, so /semi-check can tell whether semi-check.md is still current. */
export function fingerprint(cwd) {
  const h = createHash("sha1");
  const { files } = scanTargets(cwd);
  // the files a page renders outside the scan dirs (a view in components/ with "scan": ["app"]) count too (#285)
  const reached = pageGraph(cwd, files.filter((p) => isRoutePage(relative(cwd, p).split(sep).join("/")))).all;
  // and the tsconfig `extends` parents the resolver reads (a `paths` change there moves what a page reaches)
  const rels = [...new Set([...files, ...reached, ...compilerConfigFiles(cwd)])].map((p) => relative(cwd, p)).sort();
  for (const f of ["package.json", "semi-lint.json", "tsconfig.json", "jsconfig.json", "next.config.ts", "next.config.mjs", "next.config.js", "node_modules/@semi/ui/package.json", ...rels]) {
    const p = join(cwd, f);
    if (existsSync(p)) h.update(f).update("\0").update(readFileSync(p)).update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

/** The plugin's own version: an app on an older @semi/ui is checked against rules it does not have yet. */
const PLUGIN_VERSION = (() => {
  for (const p of ["../../../plugin.json", "../../../.claude-plugin/plugin.json"]) {
    try {
      return JSON.parse(readFileSync(resolve(__dirname, p), "utf8")).version || null;
    } catch {}
  }
  return null;
})();
export function compareVersions(a, b) {
  const pa = String(a).split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}
/**
 * The app's own @semi/ui: only when its package.json declares @semi/ui itself, read from its own node_modules, else
 * the tag it pins (`#v1.6.0`). Never a copy a brand kit brings (a kit that pins an older @semi/ui is not the app's,
 * and /semi-sync could never clear it) nor one hoisted from another app of the monorepo (#285).
 */
export function installedVersion(cwd, deps) {
  const spec = deps?.["@semi/ui"];
  if (!spec) return null;
  try {
    return JSON.parse(readFileSync(join(cwd, "node_modules/@semi/ui/package.json"), "utf8")).version || null;
  } catch {
    return String(spec).match(/#v?(\d+\.\d+\.\d+)/)?.[1] || null;
  }
}

export function auditSingleApp(cwd) {
  const pkgPath = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const nextVersion = deps.next || null;
  const reactVersion = deps.react || null;
  const twVersion = deps.tailwindcss || null;
  const isTailwindV4 = twVersion ? /^[\^~]?4/.test(twVersion) || twVersion === "latest" : false;
  const hasSemiUi = Boolean(deps["@semi/ui"]);

  const detectedLibs = UI_LIBS.filter(([k]) => Boolean(deps[k])).map(([k, label]) => ({ pkg: k, label, version: deps[k] }));
  if (existsSync(join(cwd, "components.json"))) {
    detectedLibs.push({ pkg: "components.json", label: "shadcn/ui", version: "local" });
  }

  const { cfg: lintCfg, scanDirs, files: allFiles } = scanTargets(cwd);
  const tsFiles = allFiles.filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f));
  const pageFiles = tsFiles.filter((f) => isRoutePage(relative(cwd, f).split(sep).join("/")));

  const hexCounts = new Map();
  const physicalCounts = new Map();
  let totalPhysical = 0;
  const semanticCounts = new Map();
  let totalSemantic = 0;
  // Literal colours come from the same class-token analysis semi-lint runs (vendor/classes.mjs), so they never disagree.
  const inventoryFiles = [];
  const SEMANTIC_RX =
    /\b((?:bg|from|via|to)-(?:canvas|app|panel|field|field-focus|raised|raised-2|card|card-field|primary|primary-hover|secondary|secondary-hover|new-tag|item-hover|item-selected|item-checked|subtle-button|inverted|inverted-hover|overlay|(?:danger|success|warning|info)-(?:bg|border|solid))|text-(?:strong|body|muted|faint|on-primary|on-secondary|on-new-tag|on-inverted|danger-fg|success-fg|warning-fg|info-fg|tone-[a-z]+)|(?:border|divide)-(?:line|divider|line-hover|outline-line|field-line|field-line-focus|control-line)|(?:ring|outline)-focus|decoration-primary)\b/g;

  const CHROMATIC_TONAL_RX = /\b(?:(?:hover:|active:)?(?:bg|border)|divide|ring|text)-(amber|yellow|orange|red|rose|pink|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|emerald|green)-(?:50|100|200|300|600|700|800|900)\b/g;
  const tonalCounts = new Map();
  let totalTonal = 0;
  const tonalFilesByColor = new Map();

  let vnStringHits = 0;
  let enStringHits = 0;
  const importUsage = new Map();

  // Structural checks
  let usesAppShell = false;
  let legacySidebarFile = null;
  let paginationPagesCount = 0;
  let usesKpiCard = false;
  let customKpiCardFile = null;
  const wrapperFiles = [];
  const tablePages = [];
  const standIns = [];
  const sources = [];

  for (const file of allFiles) {
    const text = readFileSync(file, "utf8");
    const rel = relative(cwd, file).split(sep).join("/");
    sources.push({ rel, src: text, css: file.endsWith(".css") });
    // Detect sales-hub-style 1.0 stand-ins: semi-pending-*.css, */components/semi-pending/*, and TODO(semi-pending)
    if (/(?:^|\/)semi-pending-[^/]+\.css$/.test(rel)) {
      standIns.push({ file: rel, kind: "css", detail: "file CSS stand-in tạm (semi-pending-*.css)" });
    } else if (/(?:^|\/)components\/semi-pending\//.test(rel)) {
      standIns.push({ file: rel, kind: "component", detail: "component stand-in tạm (components/semi-pending/*)" });
    } else {
      const pendingTodos = (text.match(/TODO\(\s*semi-pending\s*\)/g) || []).length;
      if (pendingTodos > 0) standIns.push({ file: rel, kind: "todo", count: pendingTodos, detail: `TODO(semi-pending) ×${pendingTodos}` });
    }
    const hexMatches = text.match(/#[0-9a-fA-F]{6}\b/g) || [];
    for (const h of hexMatches) {
      const upper = h.toUpperCase();
      hexCounts.set(upper, (hexCounts.get(upper) || 0) + 1);
    }
    const findings = analyse(text, { css: file.endsWith(".css") });
    for (const f of findings) {
      if (f.rule !== "no-literal-palette") continue;
      physicalCounts.set(f.token, (physicalCounts.get(f.token) || 0) + 1);
      totalPhysical++;
    }
    const byRule = {};
    for (const f of findings) byRule[f.rule] = (byRule[f.rule] || 0) + 1;
    const semanticHere = (text.match(SEMANTIC_RX) || []).length;
    if (findings.length || semanticHere) inventoryFiles.push({ file: rel, findings: byRule, total: findings.length, semantic: semanticHere });
    const semMatches = text.match(SEMANTIC_RX) || [];
    for (const s of semMatches) {
      semanticCounts.set(s, (semanticCounts.get(s) || 0) + 1);
      totalSemantic++;
    }
    for (const match of text.matchAll(CHROMATIC_TONAL_RX)) {
      const t = match[0];
      const color = match[1];
      tonalCounts.set(t, (tonalCounts.get(t) || 0) + 1);
      totalTonal++;
      if (!tonalFilesByColor.has(color)) tonalFilesByColor.set(color, new Set());
      tonalFilesByColor.get(color).add(rel);
    }
    if (/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(text)) {
      vnStringHits++;
    } else {
      enStringHits++;
    }
    const imps = text.matchAll(/from\s+["']([^"']+)["']/g);
    for (const m of imps) {
      const spec = m[1];
      const base = basename(spec).replace(/\.(tsx?|jsx?)$/, "");
      importUsage.set(base, (importUsage.get(base) || 0) + 1);
    }

    if (/\b(AppShell|AppHeader)\b/.test(text)) usesAppShell = true; // AppHeader: the Semi frame of tool apps
    if (/<aside[^>]*\b(border-r|-translate-x-full)\b/.test(text)) legacySidebarFile = rel;
    if (/\bPagination\b/.test(text)) paginationPagesCount++;
    if (/\bKpiCard\b/.test(text)) usesKpiCard = true;
    if (/function\s+KPICard\b/.test(text)) customKpiCardFile = rel;
    if (/export\s+function\s+(PageHeader|Select|Modal|Input|Textarea|Button|EmptyState)\b/.test(text)) {
      wrapperFiles.push(rel);
    }
    if (/<table\b/.test(text)) {
      tablePages.push(rel);
    }
  }

  const topHexColours = [...hexCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([hex, count]) => ({ hex, count, nearest: nearestToken(hex) }));

  const topPhysicalColours = [...physicalCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cls, count]) => ({ cls, count }));
  const topSemanticTokens = [...semanticCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cls, count]) => ({ cls, count }));
  const semanticAdoptionRate =
    totalPhysical + totalSemantic > 0
      ? Math.round((totalSemantic / (totalPhysical + totalSemantic)) * 1000) / 10
      : 100;

  const duplicateComponents = [];
  for (const file of tsFiles) {
    const rel = relative(cwd, file).split(sep).join("/");
    const stem = basename(file, extname(file));
    const src = readFileSync(file, "utf8");
    // A duplicate defines its own component. A file that imports the @semi/ui component it is named like composes it
    // (Header.tsx rendering <AppHeader> with the page's buttons), so it is not a copy (#16).
    if (!/export\s+(?:default\s+)?(?:function|const)\s+[A-Z]/.test(src) || !/<[A-Za-z]/.test(src)) continue;
    const fromSemi = semiImports(src);
    for (const item of SEMI_COMPONENT_MAP) {
      if (item.pattern.test(stem)) {
        if ((item.semi.match(/[A-Za-z_]+/g) || []).some((n) => fromSemi.has(n))) break;
        const lines = src.split(/\r?\n/).length;
        duplicateComponents.push({
          file: rel,
          name: stem,
          lines,
          importsCount: importUsage.get(stem) || 0,
          semiEquivalent: item.semi,
        });
        break;
      }
    }
  }
  duplicateComponents.sort((a, b) => b.importsCount - a.importsCount);

  // Route pages, judged on what they render (#285): a thin page.tsx that renders <OrdersView /> has its list there.
  // A list page has a StickyContextBar or SubpageToolbar (#115, #139), in the page, a file it renders or its layout.
  // The 1.6.0 verdict (page.tsx alone) is kept as a floor: a page it flagged stays flagged and blocking, whatever the
  // new exemptions (detail route, tool file, shared file, toolbar in a reached file) say; only the page itself or the
  // layout / template files of its own route segments (not the root layout) clear it.
  const graph = pageGraph(cwd, pageFiles);
  const relOf = (abs) => relative(cwd, abs).split(sep).join("/");
  const pages = graph.pages.map((p) => {
    const rendered = [...p.files.keys()];
    // the page and the files only it (or a few pages) renders; shared chrome neither makes a list nor clears one
    const own = rendered.filter((f) => f === p.abs || !graph.shared.has(f));
    const chrome = [...p.chrome.keys()].filter((f) => !graph.shared.has(f));
    // the page's header: AppHeader in the page or in a file it renders directly (not a layout, not shared)
    const header = own.some((f) => (f === p.abs || p.files.get(f).depth === 1) && /\bAppHeader\b/.test(graph.read(f)));
    const tool = [...own, ...chrome].some((f) => (f === p.abs ? isToolFile(graph.read(f), { page: true, header }) : isToolFile(graph.read(f))));
    let list = null;
    if (!isDetailRoute(p.abs) && !tool)
      for (const f of own) {
        if (f !== p.abs && (p.chrome.has(f) || isNavFile(f, graph.read(f)))) continue;
        const line = f === p.abs ? listLine(graph.read(f)) : listLineOutsideNav(graph.read(f));
        if (line) {
          list = { file: relOf(f), line };
          break;
        }
      }
    // the toolbar: in the page, a non-shared file it renders, or its route segments' layouts (not the root layout)
    const tb = [...new Set([...own, ...chrome.filter((f) => p.segmentChrome.has(f))])].find((f) => TOOLBAR_RX.test(graph.read(f)));
    const pageSrc = graph.read(p.abs);
    const legacyList = legacyIsListPage(pageSrc);
    // the 1.6.0 finding: page.tsx alone maps a list and has no toolbar, and neither have its route segments' own
    // layout / template files (the root layout does not count)
    const legacy = legacyList && ![p.abs, ...p.segmentLayouts].some((f) => TOOLBAR_RX.test(graph.read(f)));
    if (legacy && !list) list = { file: p.rel, line: listLine(pageSrc) || 0 };
    // #341: a form page is not a list page (non-legacy findings only), and an allow comment is a `keep` written in the file
    const listAbs = list ? (list.file === p.rel ? p.abs : join(cwd, list.file)) : null;
    const allow = list && (legacy || !tb) ? allowReason([pageSrc, ...(listAbs && listAbs !== p.abs ? [graph.read(listAbs)] : [])]) : null;
    const formPage = Boolean(list && !tb && !legacy && !allow && listAbs && hasFormSignal(graph.read(listAbs)));
    return {
      file: p.rel,
      files: rendered.length,
      list,
      toolbar: legacy ? null : tb ? relOf(tb) : null,
      // a finding 1.6.0 did not make is new and does not fail --ci in 1.x
      legacy,
      allow,
      formPage,
      unread: p.unread.map((u) => `${relOf(u.file)} (${u.spec})`),
    };
  });
  const listPages = pages.filter((p) => p.list);
  // Form pages and pages with an allow comment leave the question's counts and the subpage-toolbar issues; `list` /
  // `isList` stay (they gate app-shell, detail-header, list-filter-url, list-detail, loading) (#341).
  const exemptPages = listPages.filter((p) => !p.toolbar && (p.allow || p.formPage));
  const countedPages = listPages.filter((p) => !exemptPages.includes(p));
  const pagesWithoutToolbar = countedPages.filter((p) => !p.toolbar);
  const toolbarPagesCount = countedPages.length - pagesWithoutToolbar.length;
  // What the static audit cannot judge, said next to a clean result so it does not read as "the app follows Semi".
  const limits = [];
  const otherPages = tsFiles.map(relOf).filter((f) => /(?:^|\/)page\.(?:jsx|js)$/.test(f));
  if (otherPages.length) limits.push(`${otherPages.length} trang .jsx / .js (chỉ đọc page.tsx)`);
  const pagesRouter = tsFiles.map(relOf).filter((f) => /^(?:src\/)?pages\//.test(f));
  if (pagesRouter.length) limits.push(`thư mục pages/ (${pagesRouter.length} file: Pages Router / router khác không đánh giá cấu trúc)`);
  if (!pageFiles.length) limits.push("không có page.tsx: không đánh giá cấu trúc trang");
  const unread = [...new Set(pages.flatMap((p) => p.unread))];
  if (unread.length) limits.push(`màn hình nạp bằng import() tính lúc chạy (${unread.slice(0, 3).join(", ")}${unread.length > 3 ? ", …" : ""})`);

  const { hard, counts, hits, warnings } = runSemiLintScan(tsFiles, { ...lintCfg, scan: scanDirs }, cwd);
  // semi-lint warnings (#285): not issues and never in the --ci exit code, but listed in semi-check.md, so a clean
  // audit does not hide them.
  const warnRules = new Map();
  for (const w of warnings) {
    const r = warnRules.get(w.rule) || { rule: w.rule, count: 0, files: new Map(), message: w.message };
    r.count++;
    if (!r.files.has(w.file)) r.files.set(w.file, w.line);
    warnRules.set(w.rule, r);
  }
  const lintWarnings = {
    total: warnings.length,
    byRule: [...warnRules.values()]
      .sort((a, b) => b.count - a.count || a.rule.localeCompare(b.rule))
      .map((r) => ({ rule: r.rule, count: r.count, files: r.files.size, first: [...r.files].slice(0, 5).map(([f, l]) => `${f}:${l}`), message: r.message })),
  };
  const hardByRule = {};
  const hardByDir = {};
  for (const h of hard) {
    hardByRule[h.rule] = (hardByRule[h.rule] || 0) + 1;
    const topDir = h.file.split("/").slice(0, 2).join("/");
    hardByDir[topDir] = (hardByDir[topDir] || 0) + 1;
  }
  const ratchetByRule = {};
  for (const [rid, perFile] of Object.entries(counts)) {
    const sum = Object.values(perFile).reduce((a, b) => a + b, 0);
    if (sum > 0) ratchetByRule[rid] = sum;
  }

  const questions = [
    {
      id: "framework-versions",
      question: `Which version of Next.js and Tailwind CSS should we install in ${basename(cwd)} (currently next: ${nextVersion || "none"}, tailwindcss: ${twVersion || "none"})?`,
      options: [
        "(Recommended) Latest versions (next@latest + tailwindcss@latest)",
        ...(isTailwindV4 && nextVersion ? [`Keep current versions (next ${nextVersion}, tailwindcss ${twVersion})`] : []),
        "Specify custom Next.js / Tailwind CSS versions",
      ],
    },
  ];

  if (!usesAppShell || legacySidebarFile) {
    questions.push({
      id: "app-shell",
      question: `Layout shell (${legacySidebarFile || "layout.tsx"}) does not use @semi/ui's floating Bento AppShell + collapsible rail sidebar + MobileTabBar. Replace with AppShell?`,
      options: [
        "(Recommended) Replace layout with AppShell + RouteHeader + grouped sidebar sections + MobileTabBar",
        "Keep current layout shell",
      ],
    });
  }

  // Built from the same list pages as the subpage-toolbar issues (#285): one source for the verdict.
  if (wrapperFiles.length > 0 || pagesWithoutToolbar.length > 0) {
    questions.push({
      id: "page-headers-and-wrappers",
      question: `Found ${wrapperFiles.length ? `legacy UI wrapper file(s) (${wrapperFiles.join(", ")}) and ` : ""}${pagesWithoutToolbar.length}/${countedPages.length} list pages without SubpageToolbar / StickyContextBar. Refactor to Semi page structure?`,
      options: [
        "(Recommended) Remove ui.tsx wrappers and standardize all pages on Page + PageTitle + StickyContextBar / SubpageToolbar + Modal + FIELD_INPUT",
        "Keep local ui.tsx wrappers and only fix lint errors",
      ],
    });
  }

  if (tablePages.length > 0) {
    questions.push({
      id: "tables-vs-bento-cards",
      question: `Found ${tablePages.length} view(s) using HTML <table> (${tablePages.slice(0, 4).join(", ")}) and ${paginationPagesCount} using <Pagination>. How should we style list views?`,
      options: [
        "(Recommended) Convert entity overview grids to Bento CARDs (with IconTile/STATUS_DOT), keep dense transactional tables inside CARD with <Pagination> + tabular-nums",
        "Convert all list views to Bento CARD grids",
        "Keep existing tables and only add <Pagination> + SubpageToolbar",
      ],
    });
  }

  if (detectedLibs.length > 0) {
    const names = detectedLibs.map((d) => d.label).join(", ");
    questions.push({
      id: "third-party-ui",
      question: `Detected existing UI/icon libraries (${names}). How should we handle them?`,
      options: [
        "(Recommended) Replace all usages with @semi/ui components and remove the old libraries",
        "Keep alongside @semi/ui for now and migrate screen-by-screen",
      ],
    });
  }

  const customHex = topHexColours.filter((c) => c.nearest && c.nearest.distance > 18);
  if (customHex.length > 0) {
    const sample = customHex.slice(0, 4).map((c) => `${c.hex} (${c.count}x)`).join(", ");
    questions.push({
      id: "brand-colours",
      question: `Found custom hex colours off the default Semi palette: ${sample}. How should we map them?`,
      options: [
        "(Recommended) Map to the nearest Semi surface/status/primary tokens",
        "Configure primary (and optional secondary) in brand.json via /semi-brand",
      ],
    });
  }

  if (totalPhysical > 0) {
    const topSample = topPhysicalColours.slice(0, 4).map((c) => `${c.cls} (${c.count}x)`).join(", ");
    questions.push({
      id: "semantic-tokens-codemod",
      question: `Found ${totalPhysical} literal colour classes (${topSample}) that break Dark/Light theme switching. Run automated codemod to migrate them to Semantic Tokens?`,
      options: [
        "(Recommended) Automatically map to Semantic Tokens (bg-panel, bg-field, text-strong, text-body, text-muted, border-line)",
        "Keep literal classes and record in semi-lint-baseline.json",
      ],
    });
  }

  if (totalTonal > 0) {
    questions.push({
      id: "tonal-matching-codemod",
      question: `Found ${totalTonal} chromatic tonal class usages (cards, callouts, alert banners, rows, buttons, badges, chips) across ${tonalFilesByColor.size} color families. How should they be adapted?`,
      options: [
        "(Recommended) Automatically adapt to Semi Dual-Theme Tone Matching (bg-<color>-500/10 border-<color>-500/20 text-tone-<color>, hover:bg-<color>-500/15)",
        "Convert to neutral gray surfaces (bg-field border-line text-muted)",
        "Keep existing classes as-is",
      ],
    });
  }

  // Migration inventory: every file with colour / size debt, grouped by module, plus a coverage figure. The refactor
  // plan is built from this (one module per PR) and "done" means zero findings, not a frozen baseline.
  const modules = {};
  for (const f of inventoryFiles) {
    const mod = f.file.split("/").slice(0, f.file.split("/").length > 2 ? 2 : 1).join("/");
    const m = (modules[mod] ||= { files: 0, debtFiles: 0, findings: 0, semantic: 0 });
    m.files++;
    if (f.total) m.debtFiles++;
    m.findings += f.total;
    m.semantic += f.semantic;
  }
  const debtTotal = inventoryFiles.reduce((n, f) => n + f.total, 0);
  const inventory = {
    generatedBy: "semi-audit",
    coverage: {
      semanticTokens: totalSemantic,
      findings: debtTotal,
      percent: totalSemantic + debtTotal ? Math.round((totalSemantic / (totalSemantic + debtTotal)) * 1000) / 10 : 100,
    },
    modules: Object.fromEntries(Object.entries(modules).sort((a, b) => b[1].findings - a[1].findings)),
    files: inventoryFiles.filter((f) => f.total).sort((a, b) => b.total - a.total),
  };

  // Every issue, one entry each, for semi-check.md and /semi-check, in the order /semi-check works:
  //   phase "foundation": install and wire Semi (kind "setup": fix.mjs foundation does it; "manual": by hand)
  //   phase "tokens":     kind "auto", the token codemod rewrites it
  //   phase "lint":       kind "manual", a rule hit no codemod can fix safely
  //   phase "structure":  kind "decision", fix or keep (semi-lint.json "keep"), the team decides
  // The app's own theme (dark-first apps are common): from what its page paints, the class count only as a last resort.
  // "unknown" previews the light mapping; fix.mjs then asks for --theme instead of guessing.
  const themeSources = [...sources];
  for (const f of [relative(cwd, findGlobalsCss(cwd)), "app/layout.tsx", "src/app/layout.tsx", "app/layout.jsx", "src/app/layout.jsx"]) {
    const rel = f.split(sep).join("/");
    if (existsSync(join(cwd, f)) && !themeSources.some((x) => x.rel === rel)) themeSources.push({ rel, p: rel, src: readFileSync(join(cwd, f), "utf8"), css: f.endsWith(".css") });
  }
  const theme = detectTheme(themeSources.map((x) => ({ p: x.p ?? x.rel, src: x.src, css: x.css })));
  const mode = theme.theme === "dark" ? "dark" : "light";
  const keep = lintCfg.keep || {};
  const kept = [];
  const issues = [];
  // extra: { where } (the file:line a page's finding lives in, when not the page itself), { warnOnly } (#285: new in
  // 1.x, reported but left out of the --ci / --verify exit code until 2.0).
  const decide = (check, file, what, fix, extra = {}) => {
    const k = keep[check];
    if (k && (!Array.isArray(k) || k.some((prefix) => (file || "").startsWith(prefix)))) return kept.push({ check, file, reason: Array.isArray(k) ? "" : String(k) });
    issues.push({ phase: "structure", kind: "decision", check, file, what, fix, ...extra });
  };
  // a setup check the app's user asked to keep otherwise stands the same way (`keep` with the reason)
  const setup = (check, file, what, fix, kind = "setup", extra = {}) => {
    const k = keep[check];
    if (k && (!Array.isArray(k) || k.some((prefix) => (file || "").startsWith(prefix)))) return kept.push({ check, file, reason: Array.isArray(k) ? "" : String(k) });
    issues.push({ phase: "foundation", kind, check, file, what, fix, ...extra });
  };

  if (!hasSemiUi) setup("semi-ui", "package.json", "@semi/ui chưa được cài", "cài @semi/ui (giữ nguyên Next / Tailwind)");
  const semiUiVersion = installedVersion(cwd, deps);
  if (semiUiVersion && PLUGIN_VERSION && compareVersions(semiUiVersion, PLUGIN_VERSION) < 0)
    setup("semi-version", "package.json", `@semi/ui ${semiUiVersion} cũ hơn plugin ${PLUGIN_VERSION}: luật và kiểm tra của plugin là của bản mới`, "chạy /semi-sync (nâng @semi/ui, chạy migration)", "manual", { warnOnly: true });
  if (twVersion && !isTailwindV4) setup("tailwind-v4", "package.json", `Tailwind ${twVersion}, Semi cần v4`, "npx @tailwindcss/upgrade (công cụ chính thức), rồi kiểm tra giao diện", "manual");
  const nextConfig = ["next.config.ts", "next.config.mjs", "next.config.js"].find((f) => existsSync(join(cwd, f)));
  if (nextVersion && (!nextConfig || !readFileSync(join(cwd, nextConfig), "utf8").includes("@semi/ui")))
    setup("transpile", nextConfig || "next.config.ts", "chưa có @semi/ui trong transpilePackages", 'transpilePackages: ["@semi/ui"]');
  const cssPath = findGlobalsCss(cwd);
  const cssRel = relative(cwd, cssPath).split(sep).join("/");
  // Apps moving to Semi in stages (#184, docs/BRANDS.md "Migrating an app in stages") keep their own Tailwind build
  // and link Semi's CSS from a second file on the migrated routes only. That file must use the scoped entry: with
  // tokens.css / base.css next to its own `@import "tailwindcss"`, both builds write `@layer utilities` and the sheet
  // loaded later wins (AppShell's md: variants break, differently in dev and production).
  const cssFiles = sources.filter((s) => s.css);
  if (existsSync(cssPath) && !cssFiles.some((s) => s.rel === cssRel)) cssFiles.push({ rel: cssRel, src: readFileSync(cssPath, "utf8"), css: true });
  const TW_IMPORT = /@import\s+["']tailwindcss["']/;
  const SEMI_IMPORT = /@import\s+["'][^"']*@semi\/ui\/(?:tokens|base)\.css["']/;
  const SCOPED_IMPORT = /@import\s+["'][^"']*@semi\/ui\/scoped\.css["']/;
  const appBuilds = cssFiles.filter((s) => TW_IMPORT.test(s.src) && !SEMI_IMPORT.test(s.src) && !SCOPED_IMPORT.test(s.src));
  const semiSheets = cssFiles.filter((s) => s.rel !== cssRel && (SEMI_IMPORT.test(s.src) || SCOPED_IMPORT.test(s.src)));
  if (!semiSheets.length && (!existsSync(cssPath) || !readFileSync(cssPath, "utf8").includes("@semi/ui/tokens.css")))
    setup("semi-css", cssRel, "chưa import tokens.css + base.css của Semi", "khối semi-design-system trong globals.css (đổi giao diện: so ảnh trước / sau)");
  // A Semi sheet that an app build @imports is part of that one build (globals.css: `@import "tailwindcss";
  // @import "./semi.css";`), not a second build: follow the app builds' relative imports.
  const inAppBuild = new Set();
  const follow = (s) => {
    for (const m of s.src.matchAll(/@import\s+["'](\.{1,2}\/[^"']+\.css)["']/g)) {
      const rel = relative(cwd, join(cwd, dirname(s.rel), m[1])).split(sep).join("/");
      if (inAppBuild.has(rel)) continue;
      inAppBuild.add(rel);
      const next = cssFiles.find((x) => x.rel === rel);
      if (next) follow(next);
    }
  };
  appBuilds.forEach(follow);
  if (appBuilds.length)
    for (const s of semiSheets.filter((x) => !SCOPED_IMPORT.test(x.src) && !inAppBuild.has(x.rel)))
      setup(
        "second-build",
        s.rel,
        `second Tailwind build: Semi utilities share @layer utilities with the app's (${appBuilds.map((a) => a.rel).join(", ")}); sheet nào nạp sau thắng, nên md: của AppShell vỡ (dev khác production)`,
        `đổi ${s.rel} thành @import "@semi/ui/scoped.css" + @source các thư mục đã chuyển (docs/BRANDS.md "Migrating an app in stages"); chuyển xong màn cuối thì về một globals.css`,
        "manual",
      );
  if (!lintCfg._found) setup("semi-lint-config", "semi-lint.json", "chưa có semi-lint.json", "semi-lint.json + baseline lint");
  // The gate outside Claude Code: semi-lint in the lint script, and `semi-lint --ci` in any CI workflow (#231).
  {
    let lintScript = "";
    try {
      lintScript = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).scripts?.lint ?? "";
    } catch {}
    const wf = findSemiGate(cwd);
    if (!/\bsemi-lint\b/.test(lintScript) || !wf)
      setup("semi-gate", "package.json", `luật Semi chỉ được kiểm khi có plugin Claude Code: thiếu ${[!/\bsemi-lint\b/.test(lintScript) && "semi-lint trong script lint", !wf && "bước `semi-lint --ci` trong .github/workflows/*.yml"].filter(Boolean).join(", ")}`, "nối semi-lint vào lint + workflow CI (semi-lint --ci, tsc)");
  }
  // Agent rules: the Semi block in AGENTS.md, and CLAUDE.md importing it (Claude Code reads CLAUDE.md, not AGENTS.md).
  if (hasSemiUi) {
    const near = (f) => [cwd, dirname(cwd), dirname(dirname(cwd))].map((d) => join(d, f)).filter((p) => existsSync(p)).map((p) => readFileSync(p, "utf8"));
    const missingRules = [];
    if (!near("AGENTS.md").some((t) => t.includes("<!-- semi-design-system:start -->"))) missingRules.push("khối luật Semi trong AGENTS.md");
    if (!near("CLAUDE.md").some((t) => /^@AGENTS\.md\s*$/m.test(t))) missingRules.push("@AGENTS.md trong CLAUDE.md (Claude Code chỉ đọc CLAUDE.md)");
    if (missingRules.length) setup("agent-rules", "AGENTS.md", `agent chưa đọc được luật Semi: thiếu ${missingRules.join(", ")}`, "foundation (ghi luật và nối CLAUDE.md)");
  }
  const layout = ["app/layout.tsx", "src/app/layout.tsx", "app/layout.jsx", "src/app/layout.jsx"].find((f) => existsSync(join(cwd, f)));
  if (layout && !/\bThemeProvider\b/.test(readFileSync(join(cwd, layout), "utf8")))
    setup("providers", layout, "layout chưa có ThemeScript / ThemeProvider / ToastHost / ConfirmHost", theme.theme === "unknown" ? `bọc layout; chưa rõ app sáng hay tối (${theme.evidence}): hỏi người dùng, rồi foundation --theme dark|light` : `bọc layout, defaultTheme="${mode}" theo giao diện hiện tại (${theme.evidence})`, "manual");
  // Brand kit (docs/BRANDS.md): installed, 1.0 brand.json schema, its brand.css in the Semi CSS block, its rules in AGENTS.md.
  const brand = readBrand(cwd);
  const brandKit = brand?.kit ?? null;
  if (brand && !brandKit) setup("brand", "package.json", `brand kit ${brand.pkg} chưa cài`, "npm install, hoặc foundation --brand <github:owner/repo>");
  else if (brand) {
    const missing = [];
    // the brand's CSS sits next to Semi's: globals.css, or the scoped sheet of an app moving in stages (#184)
    const brandSheets = [...(existsSync(cssPath) ? [readFileSync(cssPath, "utf8")] : []), ...semiSheets.map((s) => s.src)];
    if (!brandSheets.some((t) => t.includes(`${brand.pkg}/dist/brand.css`))) missing.push(`brand.css trong ${semiSheets[0]?.rel ?? cssRel}`);
    const agents = [cwd, dirname(cwd), dirname(dirname(cwd))].map((d) => join(d, "AGENTS.md")).filter((p) => existsSync(p));
    if (!agents.some((p) => readFileSync(p, "utf8").includes("<!-- semi-brand:start -->"))) missing.push("luật brand trong AGENTS.md");
    if (missing.length) setup("brand", semiSheets[0]?.rel ?? cssRel, `chưa nối brand ${brandKit.name}: ${missing.join(", ")}`, "foundation (nối lại brand)");
    // 1.0 brand.json schema: primary (required), optional secondary, fonts (sans + optional display), logo, voice; no 0.x fields.
    const srcBrandPath = join(brand.dir, "brand.json");
    let srcBrand = null;
    if (existsSync(srcBrandPath)) {
      try {
        srcBrand = JSON.parse(readFileSync(srcBrandPath, "utf8"));
      } catch {}
    }
    const oldBrandKeys = new Set();
    for (const obj of [brandKit, srcBrand].filter(Boolean)) {
      for (const k of ["neutral", "primaryStyle", "styles", "accent", "color", "palettes"]) if (k in obj) oldBrandKeys.add(k);
      if (obj.fonts && !Array.isArray(obj.fonts) && "figure" in obj.fonts) oldBrandKeys.add("fonts.figure");
      if (Array.isArray(obj.fonts) && obj.fonts.some((f) => f.roles?.includes("figure"))) oldBrandKeys.add("fonts.figure");
    }
    const missingBrandKeys = [];
    if (!brandKit.primary) missingBrandKeys.push("primary");
    const hasSans = Array.isArray(brandKit.fonts) ? brandKit.fonts.some((f) => f.roles?.includes("sans")) : Boolean(brandKit.fonts?.sans);
    if (!hasSans) missingBrandKeys.push("fonts.sans");
    if (oldBrandKeys.size || missingBrandKeys.length) {
      const why = [
        oldBrandKeys.size && `field cũ 0.x: ${[...oldBrandKeys].join(", ")}`,
        missingBrandKeys.length && `thiếu: ${missingBrandKeys.join(", ")}`,
      ]
        .filter(Boolean)
        .join("; ");
      setup(
        "brand-schema",
        `${brand.pkg}/brand.json`,
        `brand kit ${brandKit.name || brand.pkg} chưa theo schema 1.0 (${why}; 1.0: primary, optional secondary, fonts.sans + optional display, logo, voice)`,
        "chạy /semi-brand update trong repo brand và phát hành bản 1.0 (docs/MIGRATION-1.0.md)",
        "manual",
      );
    }
  }

  // One look since 1.0: a "style" / "palette" left in semi-lint.json or on <html> is ignored by Semi; foundation removes it.
  const look = readLookState(cwd);
  if (look.legacyStyle || look.legacyPalette)
    setup("legacy-look", look.layout || "semi-lint.json", `còn ${look.legacyStyle ? `style "${look.legacyStyle}"` : `palette "${look.legacyPalette}"`} cũ (semi-lint.json / data-style): Semi 1.0 chỉ có một diện mạo`, "foundation (xoá)");
  const missingFontList = semiFonts(cwd) ? missingFonts(cwd) : [];
  if (missingFontList.length) setup("fonts", look.layout, `layout chưa tải font ${missingFontList.map((f) => f.family).join(", ")}${brandKit ? ` của brand ${brandKit.name}` : ""}`, "next/font như foundation in ra", "manual");

  const floorAppShell = !usesAppShell || Boolean(legacySidebarFile);
  if (floorAppShell)
    decide("app-shell", legacySidebarFile || layout || "layout.tsx", legacySidebarFile ? "sidebar cũ (aside border-r / drawer)" : "chưa có khung AppShell / AppHeader", "AppShell + MobileTabBar (app nhiều trang) hoặc AppHeader (app công cụ)");
  for (const f of wrapperFiles) decide("ui-wrappers", f, "file wrapper UI riêng che @semi/ui", "import thẳng từ @semi/ui, xoá wrapper");
  if (customKpiCardFile) decide("kpi-card", customKpiCardFile, "KPICard tự viết", "KpiCard");
  for (const p of exemptPages) if (p.allow) kept.push({ check: "subpage-toolbar", file: p.file, reason: p.allow, allow: true });
  for (const p of pagesWithoutToolbar)
    decide("subpage-toolbar", p.file, "trang danh sách không có SubpageToolbar / StickyContextBar", "PageTitle + SubpageToolbar, hoặc PageTitle actions + StickyContextBar (semi add list-page)", {
      ...(p.list.line ? { where: `${p.list.file}:${p.list.line}` } : {}),
      ...(p.legacy ? {} : { warnOnly: true }),
    });
  for (const f of tablePages) decide("tables", f, "bảng `<table>` HTML", "Table của @semi/ui, hoặc lưới Card cho danh sách thực thể");
  for (const d of duplicateComponents) if (!wrapperFiles.includes(d.file)) decide("duplicates", d.file, `component riêng ${d.name} (${d.importsCount} chỗ import)`, d.semiEquivalent);
  for (const l of detectedLibs) decide("third-party-ui", "package.json", `thư viện UI ${l.label}`, "thay bằng @semi/ui rồi gỡ thư viện");
  for (const s of standIns) decide("semi-pending", s.file, s.detail, "xoá stand-in và chuyển sang component / token 1.0 (xem docs/MIGRATION-1.0.md)");

  // ---- #304: structure checks on the resolved page (new in 1.x → warnOnly: true, never in --ci / --verify exit code) ----
  const cleanCache = new Map();
  const cleanOf = (abs) => {
    if (!cleanCache.has(abs)) cleanCache.set(abs, stripComments(graph.read(abs)));
    return cleanCache.get(abs);
  };
  const isStaticExport = Boolean(nextConfig && /\boutput\s*:\s*["']export["']/.test(stripComments(readFileSync(join(cwd, nextConfig), "utf8"))));
  const pageByRel = new Map(pages.map((x) => [x.file, x]));
  const pagesWithShell = graph.pages.filter((gp) => [...gp.files.keys(), ...gp.chrome.keys()].some((f) => /\b(?:AppShell|AppHeader)\b/.test(cleanOf(f))));
  const stateExts = [".tsx", ".ts", ".jsx", ".js"];
  const hasStateFile = (dir, kind) => stateExts.some((e) => existsSync(join(dir, `${kind}${e}`)));
  const appRoots = [join(cwd, "src", "app"), join(cwd, "app")].filter((d) => existsSync(d));
  const appRootOf = (abs) => appRoots.find((r) => abs === r || abs.startsWith(r + sep)) || appRoots[0] || cwd;
  const urlSegsOf = (pageAbs) =>
    relative(appRootOf(pageAbs), dirname(pageAbs))
      .split(sep)
      .filter((s) => s && s !== "." && !/^\([^.)][^/]*\)$/.test(s) && !s.startsWith("@"));
  const findGroupDir = (pageAbs) => {
    const rootDir = appRootOf(pageAbs);
    let dir = dirname(pageAbs);
    let group = null;
    while (!relative(rootDir, dir).split(sep).includes("..")) {
      const base = basename(dir);
      if (/^\([^.)][^/]*\)$/.test(base)) group = dir;
      if (dir === rootDir) break;
      dir = dirname(dir);
    }
    return group || rootDir;
  };
  const routeGroups = new Map(); // groupDir -> gp[] (list or detail pages)
  const reportedLoadingFiles = new Set();
  const VIEW_MODE_KEY_RX = /^(?:list|grid|table|cards|board|kanban|calendar|code|preview|visual|raw|json|split|day|week|month|year|loading|idle|error|done|empty)$/i;
  const SCREEN_IGNORE_VAR_RX =
    /^(?:loading|isLoading|status|error|busy|saving|open|dialog|modal|drawer|menu|popover|\w*(?:Tool|Mode)|layout|theme|locale|lang|hover\w*|focus\w*|selected\w*|checked\w*|page|pageSize|sort\w*|search|query|filter\w*)$/i;

  for (const gp of graph.pages) {
    const pInfo = pageByRel.get(gp.rel);
    const own = [...gp.files.keys()].filter((f) => f === gp.abs || !graph.shared.has(f));
    const pageOwn = own.filter((f) => f === gp.abs || !gp.chrome.has(f));
    const chrome = [...gp.chrome.keys()].filter((f) => !graph.shared.has(f));
    const segChrome = chrome.filter((f) => gp.segmentChrome.has(f));
    const allPageFiles = [...new Set([...gp.files.keys(), ...gp.chrome.keys()])];
    const pageCode = cleanOf(gp.abs);
    const redirectOnly = isRedirectOnlyPage(pageCode);
    const interceptOrSlot = isInterceptOrSlot(gp.rel);
    const isList = Boolean(pInfo?.list);

    // 10. app-shell per page (beyond the app-wide floor): a hand-made <aside> sidebar on one screen (when another page
    // uses AppHeader / AppShell), or a list page left outside the app's AppShell / AppHeader frame.
    if (!redirectOnly && !interceptOrSlot && !AUTH_OR_UTILITY_ROUTE_RX.test(gp.rel)) {
      let sidebarHit = null;
      for (const f of allPageFiles) {
        if (floorAppShell && relOf(f) === legacySidebarFile) continue;
        const ln = handmadeSidebarLine(graph.read(f), cleanOf(f));
        if (ln) {
          sidebarHit = { file: f, line: ln };
          break;
        }
      }
      const hasFrame = allPageFiles.some((f) => /\b(?:AppShell|AppHeader|MinimalHeader|ReaderHeader|WorkspaceHeader)\b/.test(cleanOf(f)));
      if (sidebarHit) {
        decide("app-shell", gp.rel, "màn hình tự dựng sidebar (<aside>) thay vì AppShell / SidePanel", "AppShell + MobileTabBar (app nhiều trang) hoặc AppHeader + SidePanel (app công cụ)", {
          where: `${relOf(sidebarHit.file)}:${sidebarHit.line}`,
          warnOnly: true,
        });
      } else if (!floorAppShell && pagesWithShell.length > 0 && !hasFrame && isList) {
        decide("app-shell", gp.rel, "trang danh sách nằm ngoài khung AppShell / AppHeader", "bọc route trong layout có AppShell hoặc AppHeader (§4)", { warnOnly: true });
      }
    }

    // 11. page-wrapper (#343): inside an AppShell (not AppHeader-only apps, §4b) every route view is a `Page`. A view that draws PageTitle /
    // SubpageToolbar by hand has no Page owning the card padding, and a kept-alive hidden Page (Next 16
    // cacheComponents / Activity) beside it used to strip that padding (fixed in 1.10.1; the mix is still wrong).
    if (!redirectOnly && !interceptOrSlot && !AUTH_OR_UTILITY_ROUTE_RX.test(gp.rel) && allPageFiles.some((f) => /\bAppShell\b/.test(cleanOf(f)))) {
      const codes = allPageFiles.map((f) => ({ f, code: cleanOf(f) }));
      const hasPage = codes.some(({ code }) => /<Page(?![A-Za-z0-9_$])/.test(code));
      const bare = hasPage ? null : codes.find(({ code }) => /<(?:PageTitle|SubpageToolbar)(?![A-Za-z0-9_$])/.test(code));
      if (bare) {
        decide("page-wrapper", gp.rel, "trang trong AppShell vẽ PageTitle / SubpageToolbar mà không có <Page>", "bọc view trong <Page> (Page lo padding và layout; không trộn PageTitle với div)", { where: relOf(bare.f), warnOnly: true });
      }
    }

    // 12. duplicate-breadcrumb (ds#344): AppShell's route header already shows the trail (useRecordCrumb), so a <Breadcrumb> in
    // the `left` of a page's <MinimalHeader> shows it twice. Not flagged: an AppShell without the trail (header={false}, or
    // `left` in its header: then the in-page Breadcrumb is the only trail) and a Breadcrumb outside MinimalHeader `left`.
    // Known misses: left={crumbs} / header={headerConfig} through a variable (`keep` covers it).
    if (!redirectOnly && !interceptOrSlot && !AUTH_OR_UTILITY_ROUTE_RX.test(gp.rel)) {
      const shellTags = allPageFiles.flatMap((f) => jsxOpenTags(cleanOf(f), "AppShell"));
      if (shellTags.length && shellTags.every((t) => shellShowsTrail(t.tag))) {
        let hit = null;
        for (const f of allPageFiles) {
          const code = cleanOf(f);
          for (const { tag, start } of jsxOpenTags(code, "MinimalHeader")) {
            const left = jsxAttrExpr(tag, "left");
            const b = left && /<Breadcrumb(?![A-Za-z0-9_$])/.exec(left.text);
            if (b) {
              const off = start + left.offset + b.index;
              hit = { f, line: code.slice(0, off).split("\n").length };
              break;
            }
          }
          if (hit) break;
        }
        if (hit) {
          decide("duplicate-breadcrumb", gp.rel, "MinimalHeader vẽ Breadcrumb trong AppShell: đường dẫn đã có ở header của route (hiện hai lần)", "bỏ `left` (đường dẫn lấy từ useRecordCrumb(tên bản ghi) ở header), hoặc đặt `left` là tiêu đề ngắn", { where: `${relOf(hit.f)}:${hit.line}`, warnOnly: true });
        }
      }
    }

    // 4. detail-header: dynamic last segment (not [locale]/[lang], and not a [category] list route per #285) or
    // static-export `?id=` detail view without a detail header.
    const parentSeg = basename(dirname(gp.abs));
    const isDynDetailSeg =
      /^\[[^\].]+\]$/.test(parentSeg) &&
      !/^\[(?:locale|lang|lng)\]$/i.test(parentSeg) &&
      (isDetailRoute(gp.abs) || !isList);
    const isStaticIdDetail =
      isStaticExport &&
      !AUTH_OR_UTILITY_ROUTE_RX.test(gp.rel) &&
      pageOwn.some((f) => /(?:\bsearchParams\b|\bURLSearchParams\b|\buseSearchParams\s*\(\s*\))[\s\S]{0,240}?\.get\(\s*["']id["']\s*\)/.test(cleanOf(f)));
    const isDetailForCheck = !redirectOnly && !interceptOrSlot && (isDynDetailSeg || isStaticIdDetail);
    if (isDetailForCheck && !allPageFiles.some((f) => DETAIL_HEADER_RX.test(cleanOf(f)))) {
      decide(
        "detail-header",
        gp.rel,
        "trang chi tiết chưa có DetailOverlay / MinimalHeader / ReaderHeader / WorkspaceHeader / AppHeader",
        "DetailOverlay với ?open= ngay trên trang danh sách (§4d: bản ghi của danh sách không mở trang riêng), hoặc MinimalHeader / ReaderHeader / WorkspaceHeader",
        { warnOnly: true },
      );
    }

    if (isList || isDetailForCheck) {
      const gDir = findGroupDir(gp.abs);
      if (!routeGroups.has(gDir)) routeGroups.set(gDir, []);
      routeGroups.get(gDir).push(gp);
    }

    // 1. list-filter-url: list page whose search / filter lives in useState passed to SearchInput / SearchPill /
    // FilterChipRow / FilterPanel, with no useFilterParams (bare useSearchParams does not count; pickers & Modals skipped).
    if (isList && ![...own, ...segChrome].some((f) => /\buseFilterParams\s*\(/.test(cleanOf(f)))) {
      const parentStates = new Set();
      for (const sm of pageCode.matchAll(/\bconst\s*\[\s*([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\s*\]\s*=\s*useState\b/g)) {
        if (sm[1]) parentStates.add(sm[1]);
        if (sm[2]) parentStates.add(sm[2]);
      }
      let filterHit = null;
      for (const f of pageOwn) {
        if (/(?:picker|chooser|selector|modal|dialog|drawer|command[-_]?palette)(?:\.[jt]sx?)$/i.test(basename(f))) continue;
        const src = graph.read(f);
        const code = cleanOf(f);
        const stateIds = new Set(f === gp.abs ? parentStates : []);
        for (const sm of code.matchAll(/\bconst\s*\[\s*([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?\s*\]\s*=\s*useState\b/g)) {
          if (sm[1]) stateIds.add(sm[1]);
          if (sm[2]) stateIds.add(sm[2]);
        }
        if (!stateIds.size) continue;
        const skip = [...jsxSpans(code, /^(?:Modal|Drawer|Popover|Dialog|CommandPalette)$/), ...overlayComponentSpans(code)];
        for (const m of code.matchAll(/<(?:SearchInput|SearchPill|FilterChipRow|FilterPanel)\b/g)) {
          if (inSpans(skip, m.index)) continue;
          const { attrs } = jsxOpenTag(code, m.index);
          // Strip UI drawer / action slot props (`open={…}`, `filtersOpen={…}`, `trailing={…}`, …) across their full span.
          const filterAttrs = stripJsxBraceProps(attrs, "open|onClose|filtersOpen|onOpenFilters|trailing");
          const defsRef = jsxBraceProp(filterAttrs, "filters|values");
          let defsBody = "";
          if (defsRef && /^[A-Za-z_$][\w$]*$/.test(defsRef)) {
            const dm = new RegExp(String.raw`\b(?:const|let|var)\s+${defsRef.replace(/\$/g, "\\$")}\b[^=]*=\s*(\[|\{)`).exec(code);
            if (dm) {
              const bStart = dm.index + dm[0].length - 1;
              const bEnd = scanBalanced(code, bStart, dm[1], dm[1] === "[" ? "]" : "}");
              if (bEnd > bStart) defsBody = code.slice(bStart, bEnd + 1);
            }
          }
          const targetText = `${filterAttrs}\n${defsBody}`;
          if ([...stateIds].some((id) => new RegExp(String.raw`\b${id.replace(/\$/g, "\\$")}\b`).test(targetText))) {
            filterHit = `${relOf(f)}:${lineAt(src, m.index)}`;
            break;
          }
        }
        if (filterHit) break;
      }
      if (filterHit) {
        decide("list-filter-url", gp.rel, "tìm kiếm / bộ lọc của danh sách giữ trong useState thay vì URL", "useFilterParams (§4d: đưa ?q= và bộ lọc lên URL để giữ khi tải lại và Back)", {
          where: filterHit,
          warnOnly: true,
        });
      }
    }

    // 2. tab-url: page-level PillTabs / TextTabs / Tabs with no useTabParam (Tabs inside Card / Modal / Drawer skipped;
    // href items and useFilterParams count as URL state).
    const tabScope = [...new Set([...pageOwn, ...gp.segmentLayouts])];
    const tabLookupFiles = [...new Set([...gp.files.keys(), ...gp.segmentChrome, ...gp.segmentLayouts])];
    // URL state in a file: a direct useTabParam / useFilterParams call, or one `use*` hook it imports whose body calls
    // one (the app's own wrapper, #341). One level: a wrapper of a wrapper is not followed, nor a name looked up project-wide.
    const callsUrlState = (f) =>
      URL_STATE_RX.test(cleanOf(f)) ||
      [...graph.hooksOf(f).values()].some((d) => URL_STATE_RX.test(hookBody(cleanOf(d.file), d.name)));
    if (![...own, ...segChrome].some(callsUrlState)) {
      const hasHrefItems = (id) => {
        const declRx = new RegExp(String.raw`\b(?:const|let|var)\s+${id.replace(/\$/g, "\\$")}\b(?:\s*:[^=;]+?)?\s*=`, "g");
        return tabLookupFiles.some((tf) => {
          const tc = cleanOf(tf);
          for (const dm of tc.matchAll(declRx)) {
            const init = rhsExprSlice(tc, dm.index + dm[0].length);
            if ((init.startsWith("[") || /^(?:React\s*\.\s*)?useMemo\b/.test(init) || /\.map\s*\(/.test(init)) && /\bhref\s*:/.test(init)) return true;
          }
          return false;
        });
      };
      let tabHit = null;
      let tabFile = null;
      for (const f of tabScope) {
        if (/(?:modal|dialog|drawer|picker)(?:\.[jt]sx?)$/i.test(basename(f))) continue;
        const src = graph.read(f);
        const code = cleanOf(f);
        const overlaySpans = [...jsxSpans(code, /^(?:Modal|Drawer|DetailOverlay|Popover|Dialog)$/), ...overlayComponentSpans(code)];
        const cardSpans = [...overlaySpans, ...jsxSpans(code, /^(?:Card)$/, { cardBoxes: true })];
        const isCardFile = /(?:Card|Detail)(?:\.[jt]sx?)$/i.test(basename(f));
        for (const m of code.matchAll(/<(PillTabs|TextTabs|PageTabsTitle|Tabs)\b/g)) {
          const tag = m[1];
          if (tag === "Tabs" ? isCardFile || inSpans(cardSpans, m.index) : inSpans(overlaySpans, m.index)) continue;
          const { attrs } = jsxOpenTag(code, m.index);
          if (/\bhref\s*:/.test(attrs)) continue;
          const itemsExpr = jsxBraceProp(attrs, "items|tabs");
          if (itemsExpr && (/\bhref\s*:/.test(itemsExpr) || (/^[A-Za-z_$][\w$]*$/.test(itemsExpr) && hasHrefItems(itemsExpr)))) continue;
          tabHit = `${relOf(f)}:${lineAt(src, m.index)}`;
          tabFile = f;
          break;
        }
        if (tabHit) break;
      }
      // the hook may sit in a file next to the tab strip's that the page renders (a shared view's sibling): a file of
      // this page's graph in the same folder, never a file nothing imports
      if (tabHit && [...gp.files.keys()].some((f) => f !== tabFile && dirname(f) === dirname(tabFile) && callsUrlState(f))) tabHit = null;
      if (tabHit) {
        decide("tab-url", gp.rel, "tab cấp trang không gắn trạng thái URL (?tab=)", "useTabParam (hoặc item có href / useFilterParams, §4h)", {
          where: tabHit,
          warnOnly: true,
        });
      }
    }

    // 3. table-fold: DataTable with ≥ 6 columns (1.6.0 dense) or an action button / PageActions column and no `priority`.
    // Skipped when `columns` is imported or computed in `useMemo`.
    {
      let foldHit = null;
      for (const f of pageOwn) {
        const src = graph.read(f);
        const code = cleanOf(f);
        for (const m of code.matchAll(/<DataTable\b/g)) {
          const { attrs } = jsxOpenTag(code, m.index);
          const colExpr = jsxBraceProp(attrs, "columns");
          if (!colExpr) continue;
          let arrText = null;
          if (colExpr.startsWith("[")) {
            const end = scanBalanced(colExpr, 0, "[", "]");
            if (end > 0) arrText = colExpr.slice(0, end + 1);
          } else if (/^[A-Za-z_$][\w$]*$/.test(colExpr)) {
            const dm = new RegExp(String.raw`\b(?:const|let|var)\s+${colExpr.replace(/\$/g, "\\$")}\b(?:\s*:[^=]+?)?\s*=\s*\[`).exec(code);
            if (dm) {
              const bStart = dm.index + dm[0].length - 1;
              const bEnd = scanBalanced(code, bStart, "[", "]");
              if (bEnd > bStart) arrText = code.slice(bStart, bEnd + 1);
            }
          }
          if (!arrText) continue;
          const cols = splitTopLevelArray(arrText.slice(1, -1));
          if (!cols.length || cols.some((c) => !c.startsWith("{"))) continue;
          if (cols.some((c) => /\bpriority\s*:/.test(c))) continue;
          if (cols.length >= TABLE_FOLD_MIN_COLUMNS || cols.some((c) => TABLE_ACTION_CELL_RX.test(c))) {
            foldHit = `${relOf(f)}:${lineAt(src, m.index)}`;
            break;
          }
        }
        if (foldHit) break;
      }
      if (foldHit) {
        decide("table-fold", gp.rel, `DataTable ≥ ${TABLE_FOLD_MIN_COLUMNS} cột hoặc có cột nút hành động nhưng chưa đặt priority`, "thêm priority (1–3) cho cột phụ trên DataTable để gập dưới 820px (§4d)", {
          where: foldHit,
          warnOnly: true,
        });
      }
    }

    // 5. record-overlay: a record of a list opened in a Drawer, Modal or its own page instead of DetailOverlay with ?open=.
    if (isList && ![...own, ...segChrome].some((f) => /\b(?:DetailOverlay|ListReaderLayout|useDetailParam)\b/.test(cleanOf(f)))) {
      const gpSegs = urlSegsOf(gp.abs);
      const isWorkspaceChild = (q) => {
        if (isInterceptOrSlot(q.rel) || isRedirectOnlyPage(cleanOf(q.abs))) return false;
        const sameFsParent = dirname(dirname(q.abs)) === dirname(gp.abs) && isDetailRoute(q.abs);
        const qSegs = urlSegsOf(q.abs);
        const sameUrlParent =
          qSegs.length === gpSegs.length + 1 &&
          gpSegs.every((s, idx) => qSegs[idx] === s) &&
          /^\[[^\].]+\]$/.test(qSegs[qSegs.length - 1]) &&
          !/^\[(?:locale|lang|lng)\]$/i.test(qSegs[qSegs.length - 1]);
        return (
          (sameFsParent || sameUrlParent) &&
          [...q.files.keys(), ...q.chrome.keys()].some((qf) => /\b(?:WorkspaceHeader|WorkspaceLayout|AppHeader)\b/.test(cleanOf(qf)))
        );
      };
      const hasWorkspaceChildDetail = graph.pages.some(isWorkspaceChild);
      const hasNonFormRecordOverlay = pageOwn.some((pf) => {
        if (/(?:picker|chooser|selector)(?:\.[jt]sx?)$/i.test(basename(pf))) return false;
        if (/^(?:Create|Add|New|Import|Export|Delete|Remove|Confirm|Invite|Share|Upload|Filter)\w*(?:Modal|Dialog|Drawer)\.[jt]sx?$/i.test(basename(pf))) return false;
        const pCode = cleanOf(pf);
        const pickerSpans = [
          ...jsxSpans(pCode, /^\w*(?:Picker|Chooser|Selector)$/),
          ...overlayComponentSpans(pCode, /(?:Picker|Chooser|Selector)$/),
        ];
        for (const tag of ["Drawer", "Modal"]) {
          for (const [sStart, sEnd] of jsxSpans(pCode, new RegExp(`^${tag}$`))) {
            if (inSpans(pickerSpans, sStart)) continue;
            const { attrs: oAttrs } = jsxOpenTag(pCode, sStart);
            const body = pCode.slice(sStart, sEnd);
            if (/\brole\s*=\s*\{?["']alertdialog["']|\bFilterPanel\b/.test(oAttrs) || /\bFilterPanel\b/.test(body)) continue;
            if (tag === "Drawer" && /\bside\s*=\s*["']bottom["']/.test(oAttrs) && /\bdetents\b/.test(oAttrs)) continue;
            if (/<(?:form|FormActions)\b/.test(body)) continue;
            const openExpr = jsxBraceProp(oAttrs, "open");
            if (openExpr && /\b(?:create|add|new|import|export|delete|remove|confirm|archive|cancel|invite|share|upload|filter|picker|sync|menu|nav|sidebar|outline|history)\w*\b/i.test(openExpr)) continue;
            return true;
          }
        }
        return false;
      });
      let overlayHit = null;
      for (const f of pageOwn) {
        if (/(?:picker|chooser|selector)(?:\.[jt]sx?)$/i.test(basename(f))) continue;
        const src = graph.read(f);
        const code = cleanOf(f);
        const inOverlay = [...jsxSpans(code, /^(?:Modal|Drawer|Popover|Dialog)$/), ...overlayComponentSpans(code)];
        for (const m of code.matchAll(/<DataTable\b/g)) {
          if (inSpans(inOverlay, m.index)) continue;
          const { attrs } = jsxOpenTag(code, m.index);
          const rowClick = jsxBraceProp(attrs, "onRowClick");
          if (!rowClick) continue;
          if ((/\brouter\.push\s*\(/.test(rowClick) && !hasWorkspaceChildDetail) || hasNonFormRecordOverlay) {
            overlayHit = `${relOf(f)}:${lineAt(src, m.index)}`;
            break;
          }
        }
        if (overlayHit) break;
        const spansByTag = (tag) => jsxSpans(code, new RegExp(`^${tag}$`));
        for (const tag of ["Drawer", "Modal"]) {
          for (const [sStart, sEnd] of spansByTag(tag)) {
            const { attrs } = jsxOpenTag(code, sStart);
            const body = code.slice(sStart, sEnd);
            if (/\brole\s*=\s*\{?["']alertdialog["']|\bFilterPanel\b/.test(attrs) || /\bFilterPanel\b/.test(body)) continue;
            if (tag === "Drawer" && /\bside\s*=\s*["']bottom["']/.test(attrs) && /\bdetents\b/.test(attrs)) continue;
            const openExpr = jsxBraceProp(attrs, "open");
            if (!openExpr) continue;
            if (/\b(?:create|add|new|import|export|delete|remove|confirm|archive|cancel|invite|share|upload|filter|picker|sync|menu|nav|sidebar|outline|history)\w*\b/i.test(openExpr)) continue;
            if (tag === "Modal") {
              if (/<(?:form|FormActions)\b/.test(body)) continue;
              if (!/\b(?:detail|view|viewing|selected|openItem|openRecord|activeItem|activeRecord|inspect)\w*\b/i.test(openExpr)) continue;
            } else {
              if (/<form\b/.test(body) && /\bcreate\b/i.test(body)) continue;
              if (!/(?:!==?\s*(?:null|undefined)|!!\s*[A-Za-z_$]|\bBoolean\s*\(|\b(?:detail|view|viewing|selected|openItem|openRecord|activeItem|activeRecord)\w*\b)/i.test(openExpr)) continue;
            }
            overlayHit = `${relOf(f)}:${lineAt(src, sStart)}`;
            break;
          }
          if (overlayHit) break;
        }
        if (overlayHit) break;
      }
      if (!overlayHit) {
        const childDetail = graph.pages.find(
          (q) =>
            dirname(dirname(q.abs)) === dirname(gp.abs) &&
            isDetailRoute(q.abs) &&
            !isInterceptOrSlot(q.rel) &&
            !isRedirectOnlyPage(cleanOf(q.abs)) &&
            ![...q.files.keys(), ...q.chrome.keys()].some((qf) => /\b(?:WorkspaceHeader|WorkspaceLayout|AppHeader)\b/.test(cleanOf(qf))),
        );
        if (childDetail) overlayHit = `${childDetail.rel}:1`;
      }
      if (overlayHit) {
        decide("record-overlay", gp.rel, "mở bản ghi của danh sách bằng Drawer / Modal / trang riêng thay vì DetailOverlay", "DetailOverlay + useDetailParam (?open=<id>) ngay trên trang danh sách (§4d)", {
          where: overlayHit,
          warnOnly: true,
        });
      }
    }

    // 7. screen-state: whole screens switched with useState instead of routes.
    {
      let screenHit = null;
      for (const f of pageOwn) {
        if (/(?:modal|dialog|drawer|picker)(?:\.[jt]sx?)$/i.test(basename(f))) continue;
        const src = graph.read(f);
        const code = cleanOf(f);
        const skip = [...jsxSpans(code, /^(?:Modal|Drawer|Popover|Dialog|form)$/), ...overlayComponentSpans(code)];
        const states = [];
        for (const sm of code.matchAll(/\bconst\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*([A-Za-z_$][\w$]*)\s*\]\s*=\s*useState\b/g)) {
          if (!inSpans(skip, sm.index)) states.push({ v: sm[1], set: sm[2], idx: sm.index });
        }
        if (!states.length) continue;
        // Nav / MobileTabBar / SubNav driven by useState (`activeId={tab}`) without pathname / router navigation
        for (const nm of code.matchAll(/<(?:AppShell|MobileTabBar|SubNav)\b/g)) {
          const { attrs } = jsxOpenTag(code, nm.index);
          const activeProp = jsxBraceProp(attrs, "activeId|active");
          const selectProp = jsxBraceProp(attrs, "onSelect");
          const stateMatch = states.find(
            (s) =>
              activeProp &&
              new RegExp(String.raw`^${s.v.replace(/\$/g, "\\$")}$`).test(activeProp) &&
              !/\busePathname\s*\(/.test(code) &&
              !(selectProp && /\brouter\.(?:push|replace)\s*\(/.test(selectProp)),
          );
          if (stateMatch) {
            screenHit = `${relOf(f)}:${lineAt(src, nm.index)}`;
            break;
          }
        }
        if (screenHit) break;
        // Multiple whole-screen components switched by useState (excluding Tabs/PillTabs/TextTabs and view-mode toggles)
        if (!/<(?:PillTabs|TextTabs|PageTabsTitle|Tabs)\b/.test(code)) {
          for (const s of states) {
            if (SCREEN_IGNORE_VAR_RX.test(s.v)) continue;
            const esc = s.v.replace(/\$/g, "\\$");
            const screenBranches = new Set();
            const brRx = new RegExp(String.raw`(?:\b${esc}\s*===\s*["'\`]([\w-]+)["'\`]|\bcase\s+["'\`]([\w-]+)["'\`]\s*:)[\s\S]{0,240}?<([A-Z]\w*(?:Screen|Page|View|Dashboard|Workspace|Module))\b`, "g");
            for (const bm of code.matchAll(brRx)) {
              const key = bm[1] || bm[2];
              if (!VIEW_MODE_KEY_RX.test(key)) screenBranches.add(key);
            }
            if (screenBranches.size >= 2) {
              screenHit = `${relOf(f)}:${lineAt(src, s.idx)}`;
              break;
            }
          }
        }
        if (screenHit) break;
      }
      if (screenHit) {
        decide("screen-state", gp.rel, "chuyển toàn màn hình bằng useState thay vì route riêng", "tách mỗi màn hình thành route có href (next/link) thay vì giữ trong useState (§4)", {
          where: screenHit,
          warnOnly: true,
        });
      }
    }

    // 9. loading-shape: loading drawn as a plain grey block instead of the list's / record's skeleton shape.
    {
      let loadHit = null;
      for (const f of pageOwn) {
        const src = graph.read(f);
        const code = cleanOf(f);
        if (!/\b(?:loading|isLoading|pending|isPending)\b/.test(code) || SHAPED_SKELETON_RX.test(code)) continue;
        for (const sm of code.matchAll(/<Skeleton\b(?![A-Za-z])/g)) {
          const { attrs } = jsxOpenTag(code, sm.index);
          if (/\bh-(?:1[6-9]|[2-9]\d|\d{3,}|full|screen|dvh|\[(?:[6-9]\d|\d{3,})px\]|\[\d+(?:rem|vh|dvh)\])\b/.test(attrs)) {
            loadHit = `${relOf(f)}:${lineAt(src, sm.index)}`;
            break;
          }
        }
        if (!loadHit && isList) {
          const mappedBar = /\.map\([^)]*\)\s*=>\s*\(?\s*<Skeleton\b(?![A-Za-z])/.exec(code);
          if (mappedBar) loadHit = `${relOf(f)}:${lineAt(src, mappedBar.index)}`;
        }
        if (!loadHit) {
          for (const dm of code.matchAll(/<(?:div|section|li|article)\b/g)) {
            const { attrs } = jsxOpenTag(code, dm.index);
            if (
              /\b(?:animate-pulse|shimmer)\b/.test(attrs) &&
              /\bbg-(?:field|card|card-field|panel|raised|raised-2|subtle-button|zinc-\d+|slate-\d+|gray-\d+|neutral-\d+|stone-\d+|white\/|black\/)\b/.test(attrs)
            ) {
              loadHit = `${relOf(f)}:${lineAt(src, dm.index)}`;
              break;
            }
          }
        }
        if (loadHit) break;
      }
      if (loadHit) {
        decide("loading-shape", gp.rel, "loading vẽ khối xám phẳng thay vì skeleton theo hình dáng nội dung", "dùng SkeletonList / SkeletonTable / SkeletonDetail / SkeletonRows / SkeletonGrid / PageSkeleton (§13b)", {
          where: loadHit,
          warnOnly: true,
        });
      }
    }
  }

  // Also check route `loading.tsx` files themselves for plain grey blocks (#304 item 9).
  for (const lf of tsFiles.filter((f) => /(?:^|\/)loading\.[jt]sx?$/.test(relOf(f)))) {
    const rel = relOf(lf);
    if (reportedLoadingFiles.has(rel)) continue;
    const src = readFileSync(lf, "utf8");
    const code = stripComments(src);
    if (SHAPED_SKELETON_RX.test(code)) continue;
    let line = 0;
    for (const sm of code.matchAll(/<Skeleton\b(?![A-Za-z])/g)) {
      const { attrs } = jsxOpenTag(code, sm.index);
      if (/\bh-(?:1[6-9]|[2-9]\d|\d{3,}|full|screen|dvh|\[(?:[6-9]\d|\d{3,})px\]|\[\d+(?:rem|vh|dvh)\])\b/.test(attrs)) {
        line = lineAt(src, sm.index);
        break;
      }
    }
    if (!line) {
      for (const dm of code.matchAll(/<(?:div|section|li|article)\b/g)) {
        const { attrs } = jsxOpenTag(code, dm.index);
        if (
          /\b(?:animate-pulse|shimmer)\b/.test(attrs) &&
          /\bbg-(?:field|card|card-field|panel|raised|raised-2|subtle-button|zinc-\d+|slate-\d+|gray-\d+|neutral-\d+|stone-\d+|white\/|black\/)\b/.test(attrs)
        ) {
          line = lineAt(src, dm.index);
          break;
        }
      }
    }
    if (line) {
      reportedLoadingFiles.add(rel);
      decide("loading-shape", rel, "loading.tsx vẽ khối xám phẳng thay vì PageSkeleton", "PageSkeleton inShell với shape phù hợp (list / cards / detail / workspace, §13b–13c)", {
        where: `${rel}:${line}`,
        warnOnly: true,
      });
    }
  }

  // 8. route-states: a route group with list or detail pages and missing loading.tsx / error.tsx / not-found.tsx.
  for (const [gDir, groupPages] of routeGroups) {
    const coveredForAll = (kind) =>
      hasStateFile(gDir, kind) ||
      groupPages.every((gp) => {
        const rootDir = appRootOf(gp.abs);
        const stopDir = gp.shellLayoutDir || rootDir;
        let d = dirname(gp.abs);
        while (!relative(rootDir, d).split(sep).includes("..")) {
          if (hasStateFile(d, kind)) return true;
          if (d === stopDir || d === rootDir) break;
          d = dirname(d);
        }
        return false;
      });
    const missing = ["loading", "error", "not-found"].filter((k) => !coveredForAll(k));
    if (!missing.length) continue;
    const groupLayout = stateExts.map((e) => join(gDir, `layout${e}`)).find((p) => existsSync(p));
    const targetFile = groupLayout ? relOf(groupLayout) : groupPages[0].rel;
    decide(
      "route-states",
      targetFile,
      `nhóm route có trang danh sách / chi tiết nhưng thiếu ${missing.map((m) => `${m}.tsx`).join(", ")}`,
      "thêm loading.tsx (PageSkeleton inShell), error.tsx (ErrorState onRetry) và not-found.tsx (NotFound) cạnh layout.tsx (§13c)",
      { warnOnly: true },
    );
  }

  // 6. nav-account (and screen-state on layout / shared shell files): account menu or theme switch in AppShell footer /
  // nav items instead of header.account (AccountMenu).
  const shellFiles = [...new Set([...tsFiles, ...graph.all])];
  for (const sf of shellFiles) {
    const src = existsSync(sf) ? readFileSync(sf, "utf8") : "";
    const hasAppShellTag = /<AppShell\b/.test(src);
    if (!hasAppShellTag && (!graph.all.has(sf) || !/\buseState\b/.test(src))) continue;
    const code = stripComments(src);
    const sfRel = relOf(sf);
    // Attribute to the layout / page that mounts this shell so `keep` path prefixes on app/ match cleanly.
    const hostPage = graph.pages.find((gp) => gp.chrome.has(sf) || gp.files.has(sf));
    const hostLayout = hostPage?.layouts.find((l) => l === sf || graph.pages.some((gp) => gp.layouts.includes(l) && gp.chrome.has(sf)));
    const targetFile = /(?:^|\/)(?:layout|page)\.[jt]sx?$/.test(sfRel) ? sfRel : hostLayout ? relOf(hostLayout) : hostPage ? hostPage.rel : sfRel;

    if (hasAppShellTag) {
      for (const m of code.matchAll(/<AppShell\b/g)) {
        const { attrs } = jsxOpenTag(code, m.index);
        const footerExpr = jsxBraceProp(attrs, "navFooter|footer");
        let navAccountLine = 0;
        if (
          footerExpr &&
          (/\b(?:AccountMenu|ThemeToggle|ThemeSwitcher|useTheme|useThemeUtility|setTheme|toggleTheme|onSignOut|signOut|logout|Logout\w*|SignOut\w*)\b|Đăng xuất|Tài khoản|Chế độ (?:tối|sáng)|\.email\b|\.display_name\b/.test(
            footerExpr,
          ) ||
            ([...footerExpr.matchAll(/<([A-Z]\w*)\b/g)].some((cm) =>
              new RegExp(String.raw`\bfunction\s+${cm[1]}\b[\s\S]{0,800}?(?:useTheme|setTheme|toggleTheme|signOut|logout|Đăng xuất)`, "i").test(code),
            )))
        ) {
          navAccountLine = lineAt(src, m.index);
        }
        if (!navAccountLine) {
          for (const propName of ["sections", "pinned", "tools", "toolsMenu"]) {
            const expr = jsxBraceProp(attrs, propName);
            if (!expr) continue;
            let inspectText = expr;
            if (/^[A-Za-z_$][\w$]*$/.test(expr)) {
              const dm = new RegExp(String.raw`\b(?:const|let|var)\s+${expr.replace(/\$/g, "\\$")}\b[^=]*=\s*(\[|\{)`).exec(code);
              if (dm) {
                const openCh = dm[1];
                const bStart = dm.index + dm[0].length - 1;
                const bEnd = scanBalanced(code, bStart, openCh, openCh === "[" ? "]" : "}");
                if (bEnd > bStart) inspectText = code.slice(bStart, bEnd + 1);
              }
            }
            if (
              /\b(?:AccountMenu|ThemeToggle|ThemeSwitcher|useThemeUtility|setTheme|toggleTheme|onSignOut|signOut|logout)\b/.test(inspectText) ||
              /\bid\s*:\s*["'](?:account|profile|theme|dark-mode|logout|sign-?out)["']|\bhref\s*:\s*["']\/(?:account|profile|tai-khoan|ho-so|logout|sign-?out)(?:["'/])|\blabel\s*:\s*["'](?:Tài khoản|Hồ sơ cá nhân|Đăng xuất|Giao diện|Chế độ (?:sáng|tối)|Account|Profile|Sign out|Log out|Theme)["']/.test(
                inspectText,
              )
            ) {
              navAccountLine = lineAt(src, m.index);
              break;
            }
          }
        }
        if (navAccountLine) {
          decide("nav-account", targetFile, "menu tài khoản / nút chuyển giao diện đặt trong nav thay vì AccountMenu", "đưa tài khoản, sáng/tối và đăng xuất lên header.account (AccountMenu, §4)", {
            where: `${sfRel}:${navAccountLine}`,
            warnOnly: true,
          });
          break;
        }
      }
    }

    // Layout-mounted or shared shell switching whole screens via useState instead of routes (#304 item 7).
    const inAnyPageOwn =
      !/(?:modal|dialog|drawer|picker)(?:\.[jt]sx?)$/i.test(basename(sf)) &&
      graph.pages.some((gp) => gp.files.has(sf) && (sf === gp.abs || (!graph.shared.has(sf) && !gp.chrome.has(sf))));
    if (!inAnyPageOwn && !/(?:modal|dialog|drawer|picker)(?:\.[jt]sx?)$/i.test(basename(sf))) {
      const skip = [...jsxSpans(code, /^(?:Modal|Drawer|Popover|Dialog|form)$/), ...overlayComponentSpans(code)];
      const states = [...code.matchAll(/\bconst\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*([A-Za-z_$][\w$]*)\s*\]\s*=\s*useState\b/g)]
        .filter((sm) => !inSpans(skip, sm.index))
        .map((sm) => ({ v: sm[1], set: sm[2], idx: sm.index }));
      if (states.length) {
        let shellScreenLine = 0;
        for (const m of code.matchAll(/<(?:AppShell|MobileTabBar|SubNav)\b/g)) {
          const { attrs } = jsxOpenTag(code, m.index);
          const activeProp = jsxBraceProp(attrs, "activeId|active");
          const selectProp = jsxBraceProp(attrs, "onSelect");
          if (
            states.some(
              (s) =>
                activeProp &&
                new RegExp(String.raw`^${s.v.replace(/\$/g, "\\$")}$`).test(activeProp) &&
                !/\busePathname\s*\(/.test(code) &&
                !(selectProp && /\brouter\.(?:push|replace)\s*\(/.test(selectProp)),
            )
          ) {
            shellScreenLine = lineAt(src, m.index);
            break;
          }
        }
        if (!shellScreenLine && !/<(?:PillTabs|TextTabs|PageTabsTitle|Tabs)\b/.test(code)) {
          for (const s of states) {
            if (SCREEN_IGNORE_VAR_RX.test(s.v)) continue;
            const esc = s.v.replace(/\$/g, "\\$");
            const screenBranches = new Set();
            const brRx = new RegExp(String.raw`(?:\b${esc}\s*===\s*["'\`]([\w-]+)["'\`]|\bcase\s+["'\`]([\w-]+)["'\`]\s*:)[\s\S]{0,240}?<([A-Z]\w*(?:Screen|Page|View|Dashboard|Workspace|Module))\b`, "g");
            for (const bm of code.matchAll(brRx)) {
              const key = bm[1] || bm[2];
              if (!VIEW_MODE_KEY_RX.test(key)) screenBranches.add(key);
            }
            if (screenBranches.size >= 2) {
              shellScreenLine = lineAt(src, s.idx);
              break;
            }
          }
        }
        if (shellScreenLine) {
          decide("screen-state", targetFile, "AppShell đổi màn hình bằng useState thay vì route riêng", "cho mỗi mục nav một href (next/link) và đọc activeId từ usePathname (§4)", {
            where: `${sfRel}:${shellScreenLine}`,
            warnOnly: true,
          });
        }
      }
    }
  }

  for (const h of hard) issues.push({ phase: "lint", kind: "manual", rule: h.rule, file: h.file, line: h.line, text: h.text });
  // Class-token findings: what the codemod rewrites is "auto", what it cannot map is "manual".
  const autoAt = new Set();
  for (const { rel, src, css } of sources) {
    if (isSkipped(lintCfg, "no-literal-palette", rel)) continue; // illustration / data colours: the codemod leaves them
    for (const c of migrateSource(src, { css, mode }).changes) {
      issues.push({ phase: "tokens", kind: "auto", file: rel, line: c.line, from: c.from, to: c.to });
      autoAt.add(`${rel}:${c.line}:${c.from}`);
    }
  }
  // An HTML table the team decided to keep ("keep": { "tables": … }, e.g. a report) is not a raw control to fix.
  const keptTables = Boolean(keep.tables);
  const isTableLine = (h) => {
    try {
      return /<table\b/.test(readFileSync(join(cwd, h.file), "utf8").split("\n")[h.line - 1] ?? "");
    } catch {
      return false;
    }
  };
  for (const h of hits) {
    if (h.token && autoAt.has(`${h.file}:${h.line}:${h.token}`)) continue;
    if (h.rule === "raw-control" && keptTables && isTableLine(h)) continue;
    issues.push({ phase: "lint", kind: "manual", rule: h.rule, file: h.file, line: h.line, token: h.token });
  }
  // CSS files are not linted by semi-lint; their @apply findings still count.
  for (const { rel, src, css } of sources) {
    if (!css) continue;
    for (const f of analyse(src, { css: true })) if (!autoAt.has(`${rel}:${f.line}:${f.token}`)) issues.push({ phase: "lint", kind: "manual", rule: f.rule, file: rel, line: f.line, token: f.token });
  }
  const STEP = ["semi-ui", "semi-version", "tailwind-v4", "transpile", "semi-css", "second-build", "semi-lint-config", "semi-gate", "providers", "brand", "brand-schema", "legacy-look", "fonts"];
  issues.sort(
    (a, b) =>
      PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase) ||
      (a.phase === "foundation" ? STEP.indexOf(a.check) - STEP.indexOf(b.check) : 0) ||
      (a.file || "").localeCompare(b.file || "") ||
      (a.line || 0) - (b.line || 0),
  );

  return {
    exists: true,
    cwd,
    issues,
    kept,
    content: skipReasons(lintCfg),
    legacyMode: mode,
    theme,
    inventory,
    stack: {
      nextVersion,
      reactVersion,
      tailwindVersion: twVersion,
      isTailwindV4,
      hasSemiUi,
      brand: brand?.pkg ?? null,
      semiUiVersion,
      pluginVersion: PLUGIN_VERSION,
      detectedLibs,
      uiLanguage: vnStringHits >= enStringHits ? "Vietnamese" : "Mixed / English",
      tsFileCount: tsFiles.length,
      pageFileCount: pageFiles.length,
      scanDirs,
    },
    structure: {
      usesAppShell,
      legacySidebarFile,
      toolbarPagesCount,
      listPagesCount: listPages.length,
      // list pages whose list lives in another file than page.tsx (a view, found by following imports)
      listInViewCount: listPages.filter((p) => p.list.file !== p.file).length,
      pages,
      limits,
      pageFileCount: pageFiles.length,
      paginationPagesCount,
      usesKpiCard,
      customKpiCardFile,
      wrapperFiles,
      tablePages,
    },
    colours: {
      topHexColours,
      offPaletteCount: customHex.length,
      physicalColours: {
        total: totalPhysical,
        topClasses: topPhysicalColours.slice(0, 10),
      },
      semanticTokens: {
        total: totalSemantic,
        topClasses: topSemanticTokens.slice(0, 10),
      },
      totalTonal,
      tonalColors: [...tonalFilesByColor.entries()]
        .map(([color, filesSet]) => {
          const sampleClasses = [...tonalCounts.entries()]
            .filter(([cls]) => cls.includes(`-${color}-`))
            .map(([cls, cnt]) => `${cls} (${cnt}x)`)
            .slice(0, 4);
          const count = [...tonalCounts.entries()]
            .filter(([cls]) => cls.includes(`-${color}-`))
            .reduce((sum, [, cnt]) => sum + cnt, 0);
          return {
            color,
            count,
            files: [...filesSet].slice(0, 5),
            sampleClasses,
          };
        })
        .sort((a, b) => b.count - a.count),
      semanticAdoptionRate,
    },
    duplicateComponents,
    standIns,
    lint: {
      hardTotal: hard.length,
      hardByRule,
      hardByDir,
      ratchetByRule,
      ratchetTotal: Object.values(ratchetByRule).reduce((a, b) => a + b, 0),
      warnings: lintWarnings,
    },
    questions,
  };
}

export function auditProject(rawCwd = process.cwd(), { include = [] } = {}) {
  const apps = discoverFrontendApps(rawCwd, { include });
  const skipped = apps.skipped;
  if (apps.length === 0) {
    return { exists: false, cwd: resolve(rawCwd), apps: [], skipped, message: "No package.json found — treat as a new project." };
  }
  const reports = apps.map((dir) => auditSingleApp(dir));
  if (reports.length === 1) {
    return { ...reports[0], root: resolve(rawCwd), apps: reports, skipped };
  }
  const multiAppQuestion = {
    id: "monorepo-target-apps",
    question: `Detected ${reports.length} frontend apps in this repository (${reports.map((r) => relative(resolve(rawCwd), r.cwd)).join(", ")}). Which app(s) should we refactor to the Semi Design System?`,
    options: [
      `(Recommended) All ${reports.length} frontend apps (${reports.map((r) => basename(r.cwd)).join(" + ")})`,
      ...reports.map((r) => `Only ${relative(resolve(rawCwd), r.cwd)}`),
    ],
  };
  return {
    exists: true,
    isMonorepo: true,
    cwd: resolve(rawCwd),
    root: resolve(rawCwd),
    apps: reports,
    skipped,
    questions: [multiAppQuestion, ...reports.flatMap((r) => r.questions)],
  };
}

/**
 * ds#344: the opening tag of `<Name ...>` starting at `from` (JSX-aware enough: braces and quotes balanced), or null.
 * Returns { tag, start } where start is the offset of `<Name`.
 */
function jsxOpenTags(code, name) {
  const out = [];
  const rx = new RegExp(`<${name}(?![A-Za-z0-9_$])`, "g");
  let m;
  while ((m = rx.exec(code))) {
    let depth = 0;
    let quote = "";
    let i = m.index + m[0].length;
    for (; i < code.length; i++) {
      const c = code[i];
      if (quote) {
        if (c === quote && code[i - 1] !== "\\") quote = "";
      } else if (depth === 0 && (c === '"' || c === "'")) quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    out.push({ tag: code.slice(m.index, i + 1), start: m.index });
  }
  return out;
}
/** The balanced `{ ... }` expression of attribute `attr` inside a tag: { text, offset } (offset inside the tag) or null. */
function jsxAttrExpr(tag, attr) {
  const m = new RegExp(`\\b${attr}=\\{`).exec(tag);
  if (!m) return null;
  const open = m.index + m[0].length;
  let depth = 1;
  let i = open;
  for (; i < tag.length && depth > 0; i++) {
    if (tag[i] === "{") depth++;
    else if (tag[i] === "}") depth--;
  }
  return { text: tag.slice(open, i - 1), offset: open };
}
/** ds#344: does this AppShell tag render the trail in its route header? (no `header={false}`, no `left` in an inline `header`) */
function shellShowsTrail(tag) {
  const h = jsxAttrExpr(tag, "header");
  if (!h) return true;
  const t = h.text.trim();
  if (t === "false") return false;
  if (t.startsWith("{")) return !/\bleft\s*:/.test(t);
  return true; // header={headerConfig}: unknown, assume the trail is shown (known miss, `keep` covers it)
}

const RULE_HINTS = Object.fromEntries([...HARD, ...RATCHET].map(([id, , msg]) => [id, msg]));
const CHECK_NAMES = {
  "app-shell": "khung AppShell",
  "ui-wrappers": "wrapper UI riêng",
  "kpi-card": "KPICard riêng",
  "subpage-toolbar": "trang thiếu SubpageToolbar / StickyContextBar",
  "page-wrapper": "trang trong AppShell không bọc <Page>",
  "duplicate-breadcrumb": "Breadcrumb hiện hai lần (MinimalHeader trong AppShell)",
  "list-filter-url": "lọc / tìm kiếm giữ trong useState thay vì URL",
  "tab-url": "tab trang không gắn URL (?tab=)",
  "table-fold": "DataTable nhiều cột chưa đặt priority gập cột",
  "detail-header": "trang chi tiết thiếu header chuẩn / DetailOverlay",
  "record-overlay": "mở bản ghi bằng Drawer / Modal / trang riêng thay vì DetailOverlay",
  "nav-account": "tài khoản / giao diện đặt trong nav thay vì AccountMenu",
  "screen-state": "chuyển cả màn hình bằng useState thay vì route",
  "route-states": "nhóm route thiếu loading / error / not-found",
  "loading-shape": "loading vẽ khối xám phẳng thay vì skeleton đúng hình dáng",
  tables: "bảng HTML",
  duplicates: "component trùng @semi/ui",
  "third-party-ui": "thư viện UI khác",
  "semi-pending": "stand-in tạm (docs/MIGRATION-1.0.md)",
  "semi-version": "@semi/ui cũ hơn plugin (/semi-sync)",
};
const PHASE_NAMES = { foundation: "Nền móng", tokens: "Token (codemod)", lint: "Sửa tay", structure: "Cấu trúc (cần quyết định)" };
const SETUP_NAMES = {
  "semi-ui": "cài @semi/ui",
  "semi-version": "@semi/ui cũ (/semi-sync)",
  "tailwind-v4": "Tailwind v4",
  transpile: "transpilePackages",
  "semi-css": "CSS của Semi",
  "second-build": "Tailwind thứ hai (scoped.css)",
  "semi-lint-config": "semi-lint.json",
  "semi-gate": "semi-lint trong lint + CI",
  providers: "provider trong layout",
  brand: "brand kit",
  "brand-schema": "brand.json schema 1.0",
  "legacy-look": "style / palette cũ",
  fonts: "font trong layout",
};
const appsOf = (r) => (r.apps?.length ? r.apps : r.exists ? [r] : []);
const rootOf = (r) => r.root || r.cwd;
const nameOf = (r, a) => relative(rootOf(r), a.cwd) || basename(a.cwd);
const countBy = (list, key) => {
  const m = new Map();
  for (const x of list) m.set(x[key], (m.get(x[key]) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const phaseOf = (a) => PHASES.find((ph) => a.issues.some((i) => i.phase === ph)) || null;
/**
 * Issue counts. `blocking` is what the --ci / --verify exit code counts: a finding marked warnOnly (a check or a page
 * resolution new in 1.x, #285) is reported but does not fail CI until 2.0. `warnings`: semi-lint warnings, never issues.
 */
export function totals(r) {
  const all = appsOf(r).flatMap((a) => a.issues);
  return {
    total: all.length,
    blocking: all.filter((i) => !i.warnOnly).length,
    warnOnly: all.filter((i) => i.warnOnly).length,
    warnings: appsOf(r).reduce((n, a) => n + (a.lint?.warnings?.total || 0), 0),
    ...Object.fromEntries(PHASES.map((ph) => [ph, all.filter((i) => i.phase === ph).length])),
  };
}
/** What the static audit leaves to the agent: the screen review (4b), density (5) and accessibility (6) (#285). */
export const NOT_CHECKED = "Chưa kiểm: rà màn hình (4b), mật độ (5), tiếp cận (6)";

/** One line per phase that has issues, for the summary. */
function phaseLines(a) {
  const of = (ph) => a.issues.filter((i) => i.phase === ph);
  const out = [];
  const f = of("foundation");
  if (f.length) out.push(`nền móng: ${f.map((i) => SETUP_NAMES[i.check] || i.check).join(", ")}`);
  const t = of("tokens");
  if (t.length) out.push(`token: ${t.length} class trong ${new Set(t.map((i) => i.file)).size} file (codemod)`);
  const l = of("lint");
  if (l.length) {
    const by = countBy(l, "rule");
    out.push(`sửa tay: ${by.slice(0, 5).map(([c, n]) => `\`${c}\` ×${n}`).join(", ")}${by.length > 5 ? ", …" : ""}`);
  }
  const d = of("structure");
  if (d.length) out.push(`cần quyết định: ${countBy(d, "check").map(([c, n]) => `${CHECK_NAMES[c] || c}${n > 1 ? ` ×${n}` : ""}`).join(", ")}`);
  return out;
}

/** Short Vietnamese summary for the chat: one table, the next command, then the issues grouped in a few lines. */
export function formatSummary(r, reportPath = REPORT_FILE) {
  if (!r.exists) return `# Semi audit\n\nKhông thấy app Next.js / React nào. App mới: chạy **/semi-new-app**.\n`;
  const apps = appsOf(r);
  const t = totals(r);
  const stage = (a) => {
    const ph = phaseOf(a);
    return ph ? `${PHASES.indexOf(ph) + 1}/4 ${PHASE_NAMES[ph]}` : "tĩnh xong, còn 4b–6";
  };
  const lines = [
    `# Semi audit`,
    ``,
    `| App | @semi/ui | Next · Tailwind | Token | Giai đoạn | Vấn đề |`,
    `|---|---|---|---:|---|---:|`,
    ...apps.map(
      (a) =>
        `| \`${nameOf(r, a)}\` | ${a.stack.semiUiVersion || (a.stack.hasSemiUi ? "có" : "chưa cài")} | ${a.stack.nextVersion || "—"} · ${a.stack.tailwindVersion || "—"} | ${a.inventory.coverage.percent}% | ${stage(a)} | ${a.issues.length} |`,
    ),
    ``,
  ];
  // A clean static audit is not a clean app (#285): say what is still to check.
  if (!t.total) lines.push(`Kiểm tra tĩnh: 0 vấn đề. ${NOT_CHECKED}.`);
  else {
    lines.push(
      `**${t.total} vấn đề:** ${PHASES.filter((ph) => t[ph]).map((ph) => `${t[ph]} ${PHASE_NAMES[ph].toLowerCase()}`).join(" · ")}${t.warnOnly ? ` (${t.warnOnly} mới từ 1.7, chưa tính vào --ci)` : ""}. Chi tiết: \`${reportPath}\`.`,
      ``,
      `**Tiếp theo:** đồng ý để /semi-check sửa theo từng giai đoạn.`,
      ``,
      `## Vấn đề`,
    );
    for (const a of apps) if (a.issues.length) lines.push(`- **\`${nameOf(r, a)}\`**`, ...phaseLines(a).map((p) => `  - ${p}`));
  }
  const limits = apps.flatMap((a) => (a.structure?.limits || []).map((l) => (apps.length > 1 ? `\`${nameOf(r, a)}\`: ${l}` : l)));
  if (limits.length) lines.push(``, `Audit không đọc được: ${limits.join("; ")}.`);
  if (t.warnings) lines.push(``, `Cảnh báo semi-lint: ${t.warnings} (không tính là vấn đề, không đổi --ci; danh sách theo luật trong \`${reportPath}\`).`);
  const kept = apps.flatMap((a) => a.kept);
  const keptByConfig = kept.filter((k) => !k.allow);
  if (keptByConfig.length) lines.push(``, `Giữ nguyên theo \`keep\` trong semi-lint.json: ${countBy(keptByConfig, "check").map(([c, n]) => `${CHECK_NAMES[c] || c} ×${n}`).join(", ")}.`);
  // `// semi-check-allow <check>: <reason>` in the code (#341): each one with its reason, so it stays visible
  for (const k of kept.filter((x) => x.allow)) lines.push(``, `Giữ nguyên theo \`// semi-check-allow ${k.check}\` trong code: \`${k.file}\` (${k.reason}).`);
  lines.push(...contentLines(r));
  lines.push(...skippedLines(r));
  return lines.join("\n") + "\n";
}

/** One line per file `skip` names with a reason (illustration / data colours), so it stays visible, not baselined. */
function contentLines(r) {
  const list = appsOf(r).flatMap((a) => (a.content || []).map((c) => ({ ...c, app: nameOf(r, a) })));
  if (!list.length) return [];
  const multi = appsOf(r).length > 1;
  return ["", ...list.map((c) => `Minh hoạ / màu dữ liệu: \`${multi ? `${c.app}/` : ""}${c.path}\` (\`${c.rule}\`): ${c.reason}`)];
}

/** One line per app folder the audit left out (git-ignored, nested repository); --include <dir> checks it. */
function skippedLines(r) {
  if (!r.skipped?.length) return [];
  const why = { "git-ignored": "Bỏ qua thư mục git bỏ qua", "nested-repo": "Bỏ qua repo con" };
  return ["", ...r.skipped.map((x) => `${why[x.reason]}: \`${x.dir}\``), "(Muốn kiểm tra: --include <thư mục>.)"];
}

/** semi-check.md: every issue by phase with file:line and what to do, plus a meta line /semi-check uses to detect a stale file. */
export function formatDetails(r) {
  const apps = appsOf(r);
  const t = totals(r);
  const meta = { generatedAt: new Date().toISOString(), apps: apps.map((a) => ({ cwd: relative(rootOf(r), a.cwd) || ".", fingerprint: fingerprint(a.cwd) })) };
  // a page's finding: `page.tsx:12`, or `page.tsx` (ở `components/OrdersView.tsx:12`) when the list is in a view
  const at = (i) => {
    const cut = i.where ? i.where.lastIndexOf(":") : -1;
    const where = cut < 0 ? "" : i.where.slice(0, cut) === i.file ? `\`${i.where}\`` : `\`${i.file}\` (ở \`${i.where}\`)`;
    return `${where || `\`${i.file}${i.line ? `:${i.line}` : ""}\``}${i.warnOnly ? " *(mới, chưa tính --ci)*" : ""}`;
  };
  const lines = [
    `<!-- semi-audit ${JSON.stringify(meta)} -->`,
    `# Semi audit: chi tiết`,
    ``,
    `Sinh bởi /semi-check; lệnh này cũng sửa theo đó, từng giai đoạn một (mỗi giai đoạn xong app vẫn build được). Đừng sửa tay: chạy lại /semi-check sau khi đổi code. File được xoá khi audit không còn vấn đề và không còn cảnh báo semi-lint.`,
    ``,
    t.total
      ? `**${t.total} vấn đề:** ${PHASES.filter((ph) => t[ph]).map((ph) => `${t[ph]} ${PHASE_NAMES[ph].toLowerCase()}`).join(" · ")}${t.warnOnly ? ` (${t.warnOnly} mới từ 1.7, chưa tính vào --ci)` : ""}`
      : `Kiểm tra tĩnh: 0 vấn đề. ${NOT_CHECKED}.`,
  ];
  const usedRules = new Set();
  const HOW = {
    foundation: "`fix.mjs foundation` làm các mục *tự động*; mục *tay* làm theo đề xuất. Giai đoạn này đổi giao diện: chụp vài trang trước và sau.",
    tokens: "`fix.mjs tokens` (thêm `--only <thư mục>` để làm từng module) đổi hết các dòng này; xem lại diff.",
    lint: "Sửa theo luật ở cuối file; không thêm `skip`, không nâng baseline.",
    structure: 'Sửa theo đề xuất, hoặc giữ nguyên: thêm `"keep": { "<check>": "lý do" }` (hoặc mảng đường dẫn) vào `semi-lint.json`.',
  };
  for (const a of apps) {
    const warns = a.lint?.warnings?.byRule || [];
    const allowed = (a.kept || []).filter((k) => k.allow);
    if (!a.issues.length && !warns.length && !allowed.length) continue;
    lines.push(``, `## App \`${nameOf(r, a)}\``);
    PHASES.forEach((ph, n) => {
      const list = a.issues.filter((i) => i.phase === ph);
      if (!list.length) return;
      lines.push(``, `### ${n + 1}. ${PHASE_NAMES[ph]} (${list.length})`, ``, HOW[ph]);
      if (ph === "foundation" || ph === "structure") {
        lines.push(``);
        list.forEach((i, k) =>
          lines.push(`- [ ] ${ph === "structure" ? `D${k + 1}` : `F${k + 1}`} \`${i.check}\` ${at(i)}${ph === "foundation" ? ` (${i.kind === "setup" ? "tự động" : "tay"})` : ""}: ${i.what} → ${i.fix}`),
        );
        return;
      }
      let file = null;
      for (const i of list) {
        if (i.file !== file) lines.push(``, `#### \`${(file = i.file)}\``);
        if (ph === "tokens") lines.push(`- [ ] L${i.line} \`${i.from}\` → ${i.to ? `\`${i.to}\`` : "bỏ (token gốc đã đổi theo theme)"}`);
        else {
          usedRules.add(i.rule);
          lines.push(`- [ ] L${i.line} \`${i.rule}\`${i.token ? ` \`${i.token}\`` : ""}${i.text ? `: \`${i.text.replace(/`/g, "'")}\`` : ""}`);
        }
      }
    });
    if (allowed.length) {
      lines.push(``, `### Giữ nguyên theo \`// semi-check-allow\` (${allowed.length}, không tính là vấn đề)`, ``);
      for (const k of allowed) lines.push(`- \`${k.check}\` \`${k.file}\`: ${k.reason}`);
    }
    if (warns.length) {
      lines.push(``, `### Cảnh báo semi-lint (${a.lint.warnings.total}, không tính là vấn đề)`, ``, "Không đổi exit code của `--ci` / `--verify`. Mỗi luật: số lần, số file, vài chỗ đầu tiên.", ``);
      for (const w of warns) lines.push(`- \`${w.rule}\` ×${w.count} trong ${w.files} file: ${w.first.map((f) => `\`${f}\``).join(", ")}${w.files > w.first.length ? ", …" : ""}. ${String(w.message || "").split(/(?<=\.)\s/)[0].slice(0, 220)}`);
    }
  }
  if (usedRules.size) {
    lines.push(``, `## Luật`, ``);
    for (const id of [...usedRules].sort()) lines.push(`- \`${id}\`: ${RULE_HINTS[id] || ""}`);
  }
  return lines.join("\n") + "\n";
}

/**
 * Write semi-check.md under root, or delete it when the audit found nothing (no issue and no semi-lint warning).
 * Returns the path, or null when clean.
 */
export function writeAuditFile(r, root = rootOf(r)) {
  const path = join(root, REPORT_FILE);
  const t = r.exists ? totals(r) : null;
  if (!r.exists || (!t.total && !t.warnings)) {
    rmSync(path, { force: true });
    return null;
  }
  writeFileSync(path, formatDetails(r));
  return path;
}

/** Meta line of an existing semi-check.md (null when missing), and whether every app still has the same sources. */
export function auditFileState(root) {
  const path = join(root, REPORT_FILE);
  if (!existsSync(path)) return { path, exists: false, fresh: false };
  const m = readFileSync(path, "utf8").match(/^<!-- semi-audit (.*) -->/);
  let meta = null;
  try {
    meta = m ? JSON.parse(m[1]) : null;
  } catch {
    meta = null;
  }
  const fresh = Boolean(meta?.apps?.length) && meta.apps.every((a) => existsSync(join(root, a.cwd)) && fingerprint(join(root, a.cwd)) === a.fingerprint);
  return { path, exists: true, fresh, meta };
}

const isMain = process.argv[1] && resolve(process.argv[1]).endsWith("audit.mjs");
if (isMain) {
  let cwd = process.cwd();
  let asJson = false;
  let write = true;
  let ci = false;
  let inventoryPath = null;
  const include = [];
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--cwd" && argv[i + 1]) cwd = argv[++i];
    else if (argv[i] === "--json") asJson = true;
    else if (argv[i] === "--no-write") write = false;
    else if (argv[i] === "--ci") {
      ci = true;
      write = false;
    }
    else if (argv[i] === "--inventory" && argv[i + 1]) inventoryPath = argv[++i];
    else if (argv[i] === "--include" && argv[i + 1]) include.push(argv[++i]);
  }
  const report = auditProject(cwd, { include });
  if (inventoryPath) {
    const apps = report.apps?.length ? report.apps : [report];
    writeFileSync(inventoryPath, JSON.stringify({ apps: apps.map((a) => ({ cwd: a.cwd, ...a.inventory })) }, null, 2) + "\n");
  }
  const written = write ? writeAuditFile(report, resolve(cwd)) : null;
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    const rel = written ? relative(process.cwd(), written) : REPORT_FILE;
    process.stdout.write(formatSummary(report, rel && !rel.startsWith("..") ? rel : written));
  }
  // --ci: summary only, exit 1 while anything is left (a periodic check in the app's CI). Findings new in 1.x
  // (warnOnly) and semi-lint warnings do not count (#285).
  if (ci && totals(report).blocking) process.exitCode = 1;
}
