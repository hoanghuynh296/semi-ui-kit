// node --test lint/test — the attention mark of a navigation item (src/navMark.tsx): a count, a dot, nothing at 0, a dot
// for what is not on screen, and its words in the item's accessible name (the browser half: tests/storybook.spec.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { createElement: h } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const loadTsx = (file, stubs) => {
  const code = ts.transpileModule(readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = {};
  new Function("exports", "require", code)(mod, (id) => stubs[id] ?? require(id));
  return mod;
};
const { navMark, NavMark } = loadTsx("src/navMark.tsx", {
  "./CountBadge": { CountBadge: ({ count }) => h("span", { "data-count": "" }, count > 99 ? "99+" : count) },
  "./locale": { useSemiLocale: () => ({ hasNew: "Có mới" }) },
  "../styles/utils": { cn: (...a) => a.filter(Boolean).join(" ") },
});

test("navMark: a count wins over a dot; nothing at 0; a dot speaks for what is below, never a sum", () => {
  assert.deepEqual(navMark({ count: 3, dot: true }), { count: 3 });
  assert.equal(navMark({ count: 0 }), null);
  assert.equal(navMark({}), null);
  assert.deepEqual(navMark({ count: 0, dot: true }), { dot: true });
  assert.deepEqual(navMark({}, [{ count: 2 }, { count: 7 }]), { dot: true });
  assert.equal(navMark({}, [{ count: 0 }, {}]), null);
  assert.deepEqual(navMark({ count: 4 }, [{ count: 2 }]), { count: 4 });
});

test("NavMark: the count is its own name, the dot says it in words, no mark draws nothing", () => {
  const draw = (mark) => renderToStaticMarkup(h(NavMark, { mark }));
  assert.equal(draw(null), "");
  assert.match(draw({ count: 120 }), /^ <span data-count="">99\+<\/span>$/);
  assert.match(draw({ dot: true }), /data-nav-mark="dot"[^>]*><span class="sr-only">Có mới<\/span>/);
});
