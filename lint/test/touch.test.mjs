// node --test lint/test — one definition of a touch device (round 114a, C-159): src/touch.ts. Nothing else in src/ decides
// "is this a touch screen" with its own media query, touch-point count or touch event.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const src = fileURLToPath(new URL("../../src/", import.meta.url));
const files = readdirSync(src).filter((f) => /\.(ts|tsx)$/.test(f));

// where `(pointer: coarse)` may be written: the definition, a module with no imports (tests run it against a fake window),
// and the 44px size rule of a touch phone (a width AND a pointer, not "is this a touch device")
const ALLOWED = new Set(["touch.ts", "historyLayerCore.ts", "Pagination.tsx"]);

test("no own touch test in src/: not a matchMedia of the pointer, not maxTouchPoints, not ontouchstart", () => {
  const bad = [];
  for (const f of files) {
    const text = readFileSync(src + f, "utf8").replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");
    if (!ALLOWED.has(f) && /matchMedia\([^)]*pointer\s*:\s*coarse/.test(text)) bad.push(`${f}: matchMedia of pointer coarse`);
    if (/maxTouchPoints|ontouchstart/.test(text)) bad.push(`${f}: touch points / touch event test`);
  }
  assert.deepEqual(bad, [], "ask useTouchDevice() / isTouchDevice() from src/touch.ts");
});

test("the paging code and the toast ask the one touch definition", () => {
  for (const f of ["paging.ts", "Toast.tsx", "NumberInput.tsx", "Chat.tsx"]) {
    assert.match(readFileSync(src + f, "utf8"), /from "\.\/(touch|NumPadPopup)"|useTouchDevice|isTouchDevice|from "\.\/touch"/, f);
  }
});

test("useTouchDevice and isTouchDevice: a coarse primary pointer, false without matchMedia", () => {
  const code = ts.transpileModule(readFileSync(src + "touch.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const react = { useSyncExternalStore: (subscribe, get) => (subscribe(() => {})(), get()) };
  const load = () => {
    const mod = { exports: {} };
    new Function("require", "exports", "module", code)((id) => (id === "react" ? react : {}), mod.exports, mod);
    return mod.exports;
  };
  try {
    globalThis.window = {};
    let t = load();
    assert.equal(t.isTouchDevice(), false);
    assert.equal(t.useTouchDevice(), false);
    const queries = [];
    globalThis.window = { matchMedia: (q) => (queries.push(q), { matches: true, addEventListener() {}, removeEventListener() {} }) };
    t = load();
    assert.equal(t.useTouchDevice(), true);
    assert.deepEqual([...new Set(queries)], ["(pointer: coarse)"]);
    assert.equal(t.isTouchDevice({ matchMedia: () => ({ matches: false }) }), false);
  } finally {
    delete globalThis.window;
  }
});
