// node --test lint/test — dense by default (1.6.0, #289): the plugin's text size helpers (/semi-new-app, look.mjs,
// /semi-sync) on a 1.5.x install and on this version, and the 1.6.0 release migration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { denseByDefault, knowsTextSize, readLookState, supportedTextSize, textSizeDefaultNote, textSizeLabel, wireProductLook } from "../../plugin/skills/semi-new-app/scripts/setup.mjs";
import migrate, { textSizeFlags } from "../../migrations/1.6.0-text-size-default.mjs";

const repoCss = readFileSync(new URL("../../tokens/tokens.css", import.meta.url), "utf8");
// What a 1.5.x tokens.css names: dense / standard on <html> or a wrapper, never the opt-out.
const css15 = ':root { --text-ui: 0.875rem; }\n:where([data-text-size="dense"], [data-text-size="standard"]) { --semi-touch-target: 2.75rem; }\n';

/** An app with @semi/ui's tokens.css (null: none installed), a root layout and a semi-lint.json. */
function app(css, { html = '<html lang="vi">', cfg = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "semi-text-size-"));
  if (css !== null) {
    mkdirSync(join(dir, "node_modules/@semi/ui/tokens"), { recursive: true });
    writeFileSync(join(dir, "node_modules/@semi/ui/tokens/tokens.css"), css);
  }
  mkdirSync(join(dir, "app"));
  writeFileSync(join(dir, "app/layout.tsx"), `export default ({ children }) => (\n  ${html}\n    <body>{children}</body>\n  </html>\n);\n`);
  writeFileSync(join(dir, "semi-lint.json"), JSON.stringify(cfg));
  return dir;
}
const read = (dir, f) => readFileSync(join(dir, f), "utf8");

test("this version: nothing set is dense, it knows the opt-out, and none / legacy write legacy", () => {
  assert.match(repoCss, /\[data-text-size="legacy"\]/);
  const dir = app(repoCss);
  assert.ok(knowsTextSize(dir) && knowsTextSize(dir, "legacy") && denseByDefault(dir));
  for (const size of ["none", "legacy"]) assert.equal(supportedTextSize(dir, size), "legacy");
  for (const size of ["dense", "standard"]) assert.equal(supportedTextSize(dir, size), size);
  assert.equal(supportedTextSize(dir, null), null); // nothing asked: nothing written
  assert.match(textSizeLabel(dir, undefined), /= dense/);
  assert.equal(wireProductLook(dir, { textSize: supportedTextSize(dir, "none") }).ok, true);
  assert.match(read(dir, "app/layout.tsx"), /<html data-text-size="legacy" lang="vi">/);
  assert.equal(JSON.parse(read(dir, "semi-lint.json")).textSize, "legacy");
  wireProductLook(dir, { textSize: "dense" }); // and back: replaced, never doubled
  assert.equal((read(dir, "app/layout.tsx").match(/data-text-size/g) ?? []).length, 1);
  assert.equal(JSON.parse(read(dir, "semi-lint.json")).textSize, "dense");
  rmSync(dir, { recursive: true });
});

test("a 1.5.x install knows dense / standard but never gets legacy written: none / legacy write no attribute", () => {
  const dir = app(css15);
  assert.ok(knowsTextSize(dir));
  assert.ok(!knowsTextSize(dir, "legacy") && !denseByDefault(dir));
  for (const size of ["none", "legacy"]) assert.equal(supportedTextSize(dir, size), "none");
  for (const size of ["dense", "standard"]) assert.equal(supportedTextSize(dir, size), size);
  assert.match(textSizeLabel(dir, undefined), /1\.4\.0/);
  writeFileSync(join(dir, "app/layout.tsx"), '<html data-text-size="dense" lang="vi">\n');
  assert.equal(wireProductLook(dir, { textSize: supportedTextSize(dir, "legacy") }).ok, true);
  assert.doesNotMatch(read(dir, "app/layout.tsx"), /data-text-size/);
  assert.ok(!("textSize" in JSON.parse(read(dir, "semi-lint.json"))));
  rmSync(dir, { recursive: true });
  // before 1.5.0, or nothing installed: no text size at all
  for (const css of [null, '[data-density="compact"] { --semi-spacing: 0.225rem; }\n']) {
    const old = app(css);
    for (const size of ["dense", "standard", "none", "legacy"]) assert.equal(supportedTextSize(old, size), "none");
    rmSync(old, { recursive: true });
  }
});

test("/semi-sync: crossing 1.6.0 with nothing set prints the change and the one opt-out command", () => {
  const dir = app(repoCss);
  const note = textSizeDefaultNote(dir, "1.5.1", "app/layout.tsx");
  assert.match(note, /dense/);
  assert.match(note, /look\.mjs" --cwd ".*" --text-size legacy/);
  assert.ok(textSizeDefaultNote(dir, null, "app/layout.tsx"), "an unknown old version is told too");
  assert.equal(textSizeDefaultNote(dir, "1.6.0", "app/layout.tsx"), null); // already there
  rmSync(dir, { recursive: true });
  for (const opts of [{ cfg: { textSize: "standard" } }, { html: '<html data-text-size={size}>' }, { html: '<html data-text-size="legacy">' }]) {
    const own = app(repoCss, opts); // the app chose a text size itself: nothing to say
    assert.equal(textSizeDefaultNote(own, "1.5.1", "app/layout.tsx"), null, JSON.stringify(opts));
    rmSync(own, { recursive: true });
  }
  const old = app(css15); // the install does not make dense the default
  assert.equal(textSizeDefaultNote(old, "1.4.0", "app/layout.tsx"), null);
  rmSync(old, { recursive: true });
  // <html {...props}>: wireProductLook would refuse the tag, so no command, a hand fix instead
  const spread = app(repoCss, { html: '<html lang="vi" {...rootProps}>' });
  const hand = textSizeDefaultNote(spread, "1.5.1", "app/layout.tsx");
  assert.match(hand, /dense/);
  assert.match(hand, /tự thêm data-text-size="legacy"/);
  assert.doesNotMatch(hand, /look\.mjs/);
  assert.equal(wireProductLook(spread, { textSize: "legacy" }).ok, false, "the command would have been refused");
  rmSync(spread, { recursive: true });
});

test("/semi-sync wiring: update.mjs passes the version installed before the upgrade and readLookState's layout", () => {
  const update = readFileSync(new URL("../../plugin/skills/semi-sync/scripts/update.mjs", import.meta.url), "utf8");
  const from = update.indexOf("const [have, asked] = [installedSemiVersion(dir), askedSemiVersion(dir)];");
  const install = update.indexOf("const step = installLatest(appDir, name, kit, from,");
  // begin: where the upgrade started, also when an earlier run stopped after its install
  const call = update.indexOf("textSizeDefaultNote(appDir, begin, look.layout)");
  assert.ok(from > 0 && install > from && call > install, "from is read before the install, the note after it");
  assert.ok(update.lastIndexOf("const look = readLookState(appDir);", call) > install);
  const dir = app(repoCss); // what update.mjs hands over for an app that sets nothing
  assert.equal(readLookState(dir).layout, "app/layout.tsx");
  assert.match(textSizeDefaultNote(dir, "1.5.1", readLookState(dir).layout), /--text-size legacy/);
  rmSync(dir, { recursive: true });
});

test("1.6.0 migration: changes nothing, flags computed values (an undefined branch is now dense), late sets and a wrapper legacy", () => {
  const src = [
    '<html lang="vi" data-text-size={big ? "standard" : undefined}>',
    "<div data-text-size={size}><section data-text-size=\"legacy\" /></div>",
    'const look = { "data-text-size": wide && "dense" };',
    'document.documentElement.setAttribute("data-text-size", v);',
    '<html data-text-size={"dense"} data-density="compact">',
    '<main data-text-size="dense" />',
  ].join("\n");
  const flags = textSizeFlags(src);
  assert.equal(flags.length, 5, flags.join("\n"));
  // review of #291: a `>` in an arrow prop does not end the tag; removes and dataset["textSize"] are late changes too
  const more = textSizeFlags(
    [
      '<div onClick={() => setOpen(x > 1)} data-text-size="legacy">',
      'document.documentElement.removeAttribute("data-text-size");',
      "delete document.documentElement.dataset.textSize;",
      'root.dataset["textSize"] = size;',
      'if (el.dataset.textSize === "dense") go();',
      '<html data-text-size="legacy" onLoad={() => a > b}>',
    ].join("\n"),
  );
  assert.equal(more.length, 4, more.join("\n"));
  assert.match(more.find((f) => f.startsWith("dòng 4:")), /sau khi tải \(`size`\)/);
  assert.match(more.find((f) => f.startsWith("dòng 2:")), /bị bỏ sau khi tải.*dense/);
  assert.match(more.find((f) => f.startsWith("dòng 3:")), /bị bỏ sau khi tải/);
  assert.match(more.find((f) => f.startsWith("dòng 1:")), /legacy.*<div>.*<html>/);
  assert.match(flags[0], /^dòng 1: .*big \? "standard" : undefined.*giờ là dense/);
  assert.match(flags[1], /^dòng 2: .*`size`: kiểm tra/);
  assert.match(flags[2], /^dòng 3: .*props.*giờ là dense/);
  assert.match(flags[3], /^dòng 4: .*sau khi tải/);
  assert.match(flags[4], /^dòng 2: .*legacy.*<section>.*<html>/);
  assert.deepEqual(textSizeFlags('<html data-text-size="legacy">\n<html data-text-size={"dense"}>'), []); // literals: nothing to flag
  const written = [];
  const flagged = [];
  migrate({ files: ["/x/layout.tsx", "/x/a.css"], read: () => src, write: (f, t) => written.push(f, t), flag: (f, m) => flagged.push(f, m) });
  assert.deepEqual(written, []);
  assert.equal(flagged.length, 10); // the .tsx file only
});
