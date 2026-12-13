// node --test lint/test — every rule is a default: `semi-lint-allow <rule>: <reason>` stands at any tier, and the token
// codemod leaves an allowed line as the user asked for it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig, scan } from "../semi-lint.mjs";
import { migrateSource } from "../codemod.mjs";

const run = (src) => {
  const dir = mkdtempSync(join(tmpdir(), "semi-allow-"));
  try {
    const file = join(dir, "page.tsx");
    writeFileSync(file, src);
    const r = scan([file], loadConfig(dir), dir);
    return { hard: r.hard.map((h) => h.rule), ratchet: r.hits.map((h) => h.rule) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("a recorded exception passes a ratchet rule and a hard rule; without a reason or for another rule it does not", () => {
  const line = `export const A = () => <div className="bg-slate-900 rounded-lg" />;`;
  const bare = run(line);
  assert.ok(bare.ratchet.includes("no-literal-palette"), JSON.stringify(bare));
  const allows = [...new Set([...bare.hard, ...bare.ratchet])];
  // the comment counts on the same or the previous line: one rule, one line
  for (const rule of allows) {
    const got = run(`// semi-lint-allow ${rule}: the user asked for it\n${line}`);
    assert.ok(![...got.hard, ...got.ratchet].includes(rule), `${rule} still hits: ${JSON.stringify(got)}`);
  }
  assert.ok(run(`// semi-lint-allow no-literal-palette:\n${line}`).ratchet.includes("no-literal-palette"));
  assert.ok(run(`// semi-lint-allow motion-raw: other\n${line}`).ratchet.includes("no-literal-palette"));
  const overlay = `export const B = () => <CardActions />;`;
  assert.deepEqual(run(overlay).hard, ["card-hover-actions-touch"]);
  assert.deepEqual(run(`// semi-lint-allow card-hover-actions-touch: the user asked for it\n${overlay}`).hard, []);
});

test("the token codemod keeps a line with a recorded exception", () => {
  const kept = `// semi-lint-allow radius-token: the user asked for square corners\nexport const A = () => <div className="rounded-lg" />;\n`;
  assert.equal(migrateSource(kept).code, kept);
  assert.deepEqual(migrateSource(kept).changes, []);
  assert.ok(migrateSource(`export const A = () => <div className="rounded-lg" />;\n`).changes.length > 0);
});
