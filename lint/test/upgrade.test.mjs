// node --test lint/test — an upgrade is done by the release it installs, and is over when semi-upgrade.md is answered.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HANDOVER_SINCE, resolveTargetSpec, wireAgentsMd } from "../../plugin/skills/semi-new-app/scripts/setup.mjs";
import { changelogVersion, cmpVersion } from "../../plugin/skills/semi-sync/scripts/migrate.mjs";
import { answersForPr, collectItems, noteItems, openPoints, openTags, parseWorklist, propsOf, renderWorklist, writeWorklist } from "../../plugin/skills/semi-sync/scripts/worklist.mjs";
import { namedPage, pageName, pairs } from "../shots.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const CHANGELOG = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), "semi-upgrade-")));
const write = (p, text) => (mkdirSync(dirname(p), { recursive: true }), writeFileSync(p, text));
const json = (v) => JSON.stringify(v, null, 2) + "\n";
const win = process.platform === "win32";

test("every numbered hand item of a release since 1.9.1 has an entry in migrations/checks (a search, or null: only a look can tell)", async () => {
  for (const section of CHANGELOG.split(/^(?=## )/m)) {
    const v = changelogVersion(section);
    if (!v || cmpVersion(v, "1.9.1") < 0) continue;
    const items = noteItems(section).filter((i) => i.n);
    if (!items.length) continue;
    const { checks } = await import(new URL(`../../migrations/checks/${v}.mjs`, import.meta.url));
    assert.deepEqual(Object.keys(checks).map(Number).sort((a, b) => a - b), items.map((i) => i.n), `migrations/checks/${v}.mjs`);
  }
});

test("noteItems: numbered items whole, a paragraph as item 0, nothing asked as none", () => {
  const items = noteItems("## 1.2.0\n\n**What apps must do.** Run it.\n1. **A:** do\n   this.\n2. B.\n\n**Verified.** 1. no\n");
  assert.deepEqual(items, [{ n: 1, text: "**A:** do this." }, { n: 2, text: "B." }]);
  assert.deepEqual(noteItems("**What apps must do.** Rename `x`.\n\n### Added\n").map((i) => i.n), [0]);
  assert.deepEqual(noteItems("**What apps must do.** Nothing for the component.\n\n### Added\n"), []);
});

test("openTags / propsOf: props with arrows, nested elements and strings; a prop of a nested element is not the tag's", () => {
  const src = `<Page title="a > b" actions={<Button onClick={() => go("}")} selectable />} body={{ a: 1 }}>\n<PageTitle /></Page>`;
  const [t, ...more] = openTags(src, "Page");
  assert.equal(more.length, 0, "PageTitle is another component");
  assert.ok(t.text.endsWith("body={{ a: 1 }}>"));
  assert.deepEqual([...propsOf(t.text)], ["title", "actions", "body"]);
});

/** An app with something for 1.13.0#6 (nothing may be left), #10 (a look) and #4 (a DataTable without `selectable`). */
function app(root) {
  write(join(root, "package.json"), json({ name: "app", dependencies: { next: "16.0.0", react: "19.0.0", "@semi/ui": "github:o/r#v1.12.0" } }));
  write(join(root, "package-lock.json"), "{}\n");
  write(join(root, "semi-lint.json"), json({ scan: ["app"] }));
  write(join(root, "app/layout.tsx"), `export default function L({ children }) {\n  return <html lang="vi"><body>{children}</body></html>;\n}\n`);
  write(join(root, "app/page.tsx"), `export default function P() {\n  toast.success("Đã lưu");\n  return <DataTable rows={rows} selected={s} onSelectedChange={(x) => set(x)} className="active:scale-95" />;\n}\n`);
}

test("the list: places found, then a look, then what is not in the app; answers survive a second run", async () => {
  const root = tmp();
  try {
    app(root);
    const args = { appDir: root, dir: join(ROOT, "migrations"), changelog: CHANGELOG, from: "1.12.0", to: "1.13.0" };
    const items = await collectItems(args);
    const at = (id) => items.find((i) => i.id === id);
    assert.equal(items.length, 15);
    assert.deepEqual(at("1.13.0#6").hits.map((h) => [h.file, h.line]), [["app/page.tsx", 3]]);
    assert.equal(at("1.13.0#4").hits.length, 1);
    assert.deepEqual(at("1.13.0#1").hits, []);

    const first = renderWorklist({ ...args, items });
    assert.ok(first.length < 20000, "short enough to read whole");
    assert.match(first, /app\/page\.tsx:3/);
    writeFileSync(join(root, "semi-upgrade.md"), first);
    assert.equal((await openPoints(args)).length, [...parseWorklist(first).answers].length, "every line is open");

    // "done" with the thing still there is refused; a reason is accepted; an empty answer is not.
    const answered = first.replace(/^- \[ \]/gm, "- [x]").replace(/^  Answer: $/gm, "  Answer: changed in app/page.tsx");
    writeFileSync(join(root, "semi-upgrade.md"), answered);
    assert.deepEqual((await openPoints(args)).map((o) => o.slice(0, 9)), ["1.13.0#6:"]);
    writeFileSync(join(root, "semi-upgrade.md"), answered.replace("- [x] `1.13.0#6`", "- [-] `1.13.0#6`"));
    assert.deepEqual(await openPoints(args), []);
    writeFileSync(join(root, "semi-upgrade.md"), answered.replace("Answer: changed in app/page.tsx", "Answer:"));
    assert.equal((await openPoints(args)).length, 2);

    const again = renderWorklist({ ...args, items, answers: parseWorklist(answered).answers });
    assert.deepEqual(parseWorklist(again).answers.get("1.13.0#10").answer, "changed in app/page.tsx");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("an older plugin installs the new release and hands over: that release's rules, list and --finish; CI fails until then", { skip: win }, () => {
  const root = tmp();
  try {
    app(root);
    const pkg = join(root, "pkg");
    for (const f of JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: ROOT, encoding: "utf8" }))[0].files.map((x) => x.path)) {
      mkdirSync(dirname(join(pkg, f)), { recursive: true });
      cpSync(join(ROOT, f), join(pkg, f));
    }
    // The release's rules differ from the plugin's: the app must get the release's.
    const rules = join(pkg, "plugin/rules/AGENTS.md");
    writeFileSync(rules, readFileSync(rules, "utf8").replace("<!-- semi-design-system:end -->", "RULES OF THE RELEASE\n<!-- semi-design-system:end -->"));
    const installed = join(root, "node_modules/@semi/ui");
    write(join(installed, "package.json"), json({ name: "@semi/ui", version: "1.12.0" }));
    fakeNpm(root, installed, pkg);
    const plugin = join(root, "plugin");
    cpSync(join(ROOT, "plugin"), plugin, { recursive: true });
    const env = { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_SOURCE: `file:${pkg}`, SEMI_PLUGIN_VERSION: "1.9.1" };
    const run = (script, ...args) => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8", env });

    const up = run(join(plugin, "skills/semi-sync/scripts/update.mjs"), "--cwd", root);
    assert.equal(up.status, 0, up.stdout + up.stderr);
    assert.ok(up.stdout.length < 8000, `the output fits what an agent reads (${up.stdout.length})`);
    assert.match(up.stdout.trim().split("\n").slice(-4).join("\n"), /1\.12\.0 → [\d.]+ đã cài, CHƯA xong[\s\S]*npx semi upgrade --finish/);
    const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.match(agents, /RULES OF THE RELEASE/);
    assert.ok(agents.includes(`v${VERSION}, repo`), "stamped with the version installed");

    const lint = () => spawnSync(process.execPath, [join(installed, "lint/semi-lint.mjs"), "--ci"], { cwd: root, encoding: "utf8" });
    assert.match(lint().stdout, /semi-upgrade\.md: the @semi\/ui upgrade is not finished/);

    const cli = join(installed, "cli/semi.mjs");
    for (const [flag, status] of [["--help", 0], ["--finnish", 2]]) {
      const r = run(cli, "upgrade", flag);
      assert.deepEqual([r.status, /=== |CÒN PHẢI LÀM/.test(r.stdout)], [status, false], `${flag} starts no upgrade`);
    }
    const early = run(cli, "upgrade", "--finish");
    assert.equal(early.status, 1);
    assert.match(early.stdout, /1\.13\.0#6: not answered/);

    const list = join(root, "semi-upgrade.md");
    writeFileSync(list, readFileSync(list, "utf8").replace(/^- \[ \]/gm, "- [-]").replace(/^  Answer: $/gm, "  Answer: kept, the owner asked for it"));
    const done = run(cli, "upgrade", "--finish");
    assert.equal(done.status, 0, done.stdout + done.stderr);
    assert.match(done.stdout, /- 1\.13\.0#6: not changed\. kept, the owner asked for it/);
    assert.ok(!existsSync(list));
    assert.doesNotMatch(lint().stdout, /semi-upgrade\.md/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- the upgrade from the app's own copy, and runs that stop ------------------------------------------------------------

/** A @semi/ui of `version` in `dir`, with one hand item and one migration of its own (`migrate`: its body). */
function release(dir, version, { migrate = "", rules = `RULES OF ${version}` } = {}) {
  for (const f of ["plugin", "migrations", "lint", "cli"]) cpSync(join(ROOT, f), join(dir, f), { recursive: true, filter: (p) => !p.startsWith(join(ROOT, "lint/test")) });
  write(join(dir, "package.json"), json({ name: "@semi/ui", version, type: "module", bin: { "semi-lint": "lint/semi-lint.mjs" } }));
  // As packed (package.json "files"): no plugin manifest, so this copy does not know a plugin version.
  for (const p of ["plugin/plugin.json", "plugin/.claude-plugin"]) rmSync(join(dir, p), { recursive: true, force: true });
  write(join(dir, "plugin/rules/AGENTS.md"), `<!-- semi-design-system:start -->\n# Semi (\`@semi/ui\` vX)\n${rules}\n<!-- semi-design-system:end -->\n`);
  write(join(dir, "CHANGELOG.md"), `# Changelog\n\n## ${version} - 2030-01-01\n\n**What apps must do.** By hand:\n1. **Hand item of ${version}.**\n\n**Verified.** yes\n`);
  write(
    join(dir, `migrations/${version}-mark.mjs`),
    `export const version = "${version}";\nexport const id = "mark";\nexport const description = "marks a page";\nexport default function migrate({ files, read, write, flag }) {\n  ${migrate}\n  for (const f of files) if (f.endsWith("page.tsx")) { if (read(f).includes("OLD")) flag(f, "flagged at line 2"); write(f, read(f).replace("OLD", "NEW")); }\n}\n`,
  );
}

/** An `npm install` that puts `pkg` in place and links its bins; while `fail` exists in `root` it fails. */
function fakeNpm(root, installed, pkg = join(root, "next")) {
  const bin = join(installed, "../../.bin");
  write(join(root, "fakebin/npm"), `#!/bin/sh\n[ -e "${root}/fail" ] && exit 1\nrm -rf "${installed}"\ncp -R "${pkg}" "${installed}"\nmkdir -p "${bin}"\nln -sf ../@semi/ui/lint/semi-lint.mjs "${bin}/semi-lint"\nchmod +x "${installed}/lint/semi-lint.mjs"\n`);
  chmodSync(join(root, "fakebin/npm"), 0o755);
}
/** `npx semi upgrade …` with the installed copy, in `cwd`; `more`: environment. */
const semiOf = (root, installed, more = {}, cwd = root) => (...args) =>
  spawnSync(process.execPath, [join(installed, "cli/semi.mjs"), "upgrade", ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_SOURCE: `file:${join(root, "next")}`, ...more },
  });

/** An app on 90.0.0 whose `npm install` puts `next` (99.0.0) in place; while `fail` exists it fails. */
function upgradable(root, options) {
  app(root);
  write(join(root, "package.json"), readFileSync(join(root, "package.json"), "utf8").replace("v1.12.0", "v90.0.0"));
  write(join(root, "app/page.tsx"), `export default function P() {\n  return "OLD";\n}\n`);
  const installed = join(root, "node_modules/@semi/ui");
  release(installed, "90.0.0");
  release(join(root, "next"), "99.0.0", options);
  fakeNpm(root, installed);
  const semi = semiOf(root, installed);
  return { installed, semi, stopped: semiOf(root, installed, { STOP: "1" }), list: join(root, "semi-upgrade.md"), page: () => readFileSync(join(root, "app/page.tsx"), "utf8") };
}
const inTmp = (fn) => () => {
  const root = tmp();
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test("npx semi upgrade: the new release takes over although npm put it at the old one's path", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  const own = join(root, "next/plugin/skills/semi-sync/scripts/update.mjs");
  writeFileSync(own, readFileSync(own, "utf8").replace("let cwd = process.cwd();", 'console.log("SCRIPT OF 99");\nlet cwd = process.cwd();'));
  const r = a.semi();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SCRIPT OF 99/);
  assert.match(a.page(), /NEW/);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /v99\.0\.0, repo[\s\S]*RULES OF 99\.0\.0/);
  assert.deepEqual([...parseWorklist(readFileSync(a.list, "utf8")).answers.keys()], ["99.0.0/mark", "eye", "99.0.0#1"]);
}));

test("an upgrade that stops after the install is not lost: --finish refuses, the next run does the rest", { skip: win }, inTmp((root) => {
  const a = upgradable(root, { migrate: 'if (process.env.STOP) process.exit(7);' });
  assert.equal(a.stopped().status, 1);
  assert.equal(JSON.parse(readFileSync(join(a.installed, "package.json"), "utf8")).version, "99.0.0", "installed, then stopped");
  const finish = a.semi("--finish");
  assert.deepEqual([finish.status, /stopped before its list was complete/.test(finish.stdout)], [1, true], finish.stdout);
  const again = a.semi();
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.match(a.page(), /NEW/, "the migration ran");
  const list = readFileSync(a.list, "utf8");
  assert.match(list, /from=90\.0\.0 to=99\.0\.0 migrated=99\.0\.0 -->/);
  assert.doesNotMatch(list, /\b0 now/, "rules without a hit are not listed");
  assert.match(list, /99\.0\.0#1/);
}));

test("what a migration flagged is kept when a later one stops the run", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  // Runs again after the stop, on code it already changed: it finds less then.
  write(join(root, "next/migrations/99.0.0-a-twice.mjs"), 'export const version = "99.0.0";\nexport const id = "twice";\nexport const description = "flags";\nexport default function migrate({ files, read, flag }) {\n  const f = files.find((p) => p.endsWith("page.tsx"));\n  if (read(f).includes("OLD")) flag(f, "only the first time, line 2");\n  flag(f, "every time, line 1");\n}\n');
  write(join(root, "next/migrations/99.0.0-z-stop.mjs"), 'export const version = "99.0.0";\nexport const id = "stop";\nexport const description = "stops";\nexport default function migrate() {\n  if (process.env.STOP) process.exit(7);\n}\n');
  assert.equal(a.stopped().status, 1);
  assert.match(a.page(), /NEW/);
  assert.match(readFileSync(a.list, "utf8"), /to=\? migrated=90\.0\.0 -->[\s\S]*`99\.0\.0\/mark`[\s\S]*app\/page\.tsx:2 `flagged at line 2`/, "in the file before the next one starts");
  const again = a.semi();
  assert.equal(again.status, 0);
  const list = readFileSync(a.list, "utf8");
  assert.match(list, /migrated=99\.0\.0 -->[\s\S]*`99\.0\.0\/mark`[\s\S]*app\/page\.tsx:2/, "the second run finds no OLD, the line is still there");
  assert.deepEqual(parseWorklist(list).answers.get("99.0.0/twice").places, ["  - app/page.tsx:2 `only the first time, line 2`", "  - app/page.tsx:1 `every time, line 1`"]);
  assert.match(again.stdout, /: 2 mục tìm thấy trong app/);
}));

test("a run that stops after the last migration, before the list: the next one still does the lint", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  write(join(root, "next/migrations/checks/99.0.0.mjs"), 'if (process.env.STOP) throw new Error("stopped");\nexport const checks = { 1: null };\n');
  assert.equal(a.stopped().status, 1);
  assert.match(readFileSync(a.list, "utf8"), /to=\? migrated=99\.0\.0 -->/);
  assert.equal(a.semi("--finish").status, 1);
  assert.equal(a.semi().status, 0);
  assert.ok(existsSync(join(root, "semi-lint-baseline.json")));
  assert.match(readFileSync(a.list, "utf8"), /to=99\.0\.0 migrated=99\.0\.0 -->/);
}));

/** Answer every line of a list. */
const answerAll = (path) => writeFileSync(path, readFileSync(path, "utf8").replace(/^- \[ \]/gm, "- [x]").replace(/^  Answer: $/gm, "  Answer: looked, all fine"));

test("an answered list outlives a failed install of the next release; --finish refuses when the app has another version than the list", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  assert.equal(a.semi().status, 0);
  answerAll(a.list);
  const answered = readFileSync(a.list, "utf8");
  rmSync(join(root, "next"), { recursive: true });
  release(join(root, "next"), "100.0.0");
  write(join(root, "fail"), "");
  const failed = a.semi();
  assert.deepEqual([failed.status, /vẫn phải làm nốt, đừng xoá/.test(failed.stdout), /bỏ hẳn lần nâng cấp thì xoá/.test(failed.stdout)], [1, true, false], failed.stdout);
  assert.equal(readFileSync(a.list, "utf8"), answered);

  // 100 comes in without the upgrade (another app of the workspace, a hand install).
  rmSync(a.installed, { recursive: true });
  cpSync(join(root, "next"), a.installed, { recursive: true });
  const early = a.semi("--finish");
  assert.deepEqual([early.status, /the list is for 99\.0\.0, the app has 100\.0\.0\. Run the upgrade again/.test(early.stdout)], [1, true], early.stdout);
  rmSync(join(root, "fail"));
  assert.equal(a.semi().status, 0);
  const list = readFileSync(a.list, "utf8");
  assert.match(list, /from=90\.0\.0 to=100\.0\.0 migrated=100\.0\.0 -->/);
  assert.deepEqual([...parseWorklist(list).answers].filter(([, v]) => v.mark === "x").map(([id]) => id), ["99.0.0/mark", "99.0.0#1", "eye"].filter((id) => list.includes(`- [x] \`${id}\``)), "the answers stay");
  assert.match(list, /- \[ \] `100\.0\.0#1`/);
}));

test("npx semi upgrade stays in its major: a new one waits for --accept-major", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  rmSync(a.installed, { recursive: true });
  release(a.installed, "1.20.0");
  write(join(root, "package.json"), readFileSync(join(root, "package.json"), "utf8").replace("v90.0.0", "v1.20.0"));
  write(join(root, "fakebin/npm"), `#!/bin/sh\necho "$@" >> "${root}/npm.log"\nexit 1\n`);
  const env = { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_TAGS: "v1.20.0,v1.21.0,v2.0.0" };
  delete env.SEMI_UI_SOURCE;
  delete env.SEMI_PLUGIN_VERSION;
  const asked = (...args) => {
    rmSync(join(root, "npm.log"), { force: true });
    const r = spawnSync(process.execPath, [join(a.installed, "cli/semi.mjs"), "upgrade", ...args], { cwd: root, encoding: "utf8", env });
    return [readFileSync(join(root, "npm.log"), "utf8").match(/#(v[\d.]+)/)[1], /major mới @semi\/ui 2\.0\.0/.test(r.stdout)];
  };
  assert.deepEqual(asked(), ["v1.21.0", true]);
  assert.deepEqual(asked("--accept-major"), ["v2.0.0", false]);
  // a teammate moved package.json to 2.0.0, node_modules is still the old one: no way back to 1.x
  write(join(root, "package.json"), readFileSync(join(root, "package.json"), "utf8").replace("v1.20.0", "v2.0.0"));
  assert.deepEqual(asked(), ["v2.0.0", false]);
}));

test("a migration that stops halfway has changed nothing: the next run flags and changes everything", { skip: win }, inTmp((root) => {
  const a = upgradable(root, { migrate: 'for (const f of files) write(f, "// touched\\n" + read(f)); if (process.env.STOP) process.exit(7);' });
  assert.equal(a.stopped().status, 1);
  assert.doesNotMatch(a.page(), /touched/);
  assert.equal(a.semi().status, 0);
  assert.match(a.page(), /^\/\/ touched\n(?!\/\/ touched)[\s\S]*NEW/);
  assert.match(readFileSync(a.list, "utf8"), /app\/page\.tsx:2 `flagged at line 2`/);
}));

test("lint counts that cannot be read still leave a line for what the lint found", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  const lint = join(root, "next/lint/semi-lint.mjs");
  writeFileSync(lint, readFileSync(lint, "utf8").replace(/^(#!.*\n)/, '$1if (process.argv.includes("--json")) {\n  console.log("not json");\n  process.exit(0);\n}\n'));
  assert.equal(a.semi().status, 0);
  assert.match(readFileSync(a.list, "utf8"), /- \[ \] `99\.0\.0\/lint`.*Its counts could not be read.*\n  - semi-lint-baseline\.json `git diff shows what is new`/);
}));

test("outside a git repository a rules block in a folder above is left alone", { skip: win }, inTmp((root) => {
  const a = upgradable(join(root, "app"));
  const block = "<!-- semi-design-system:start -->\nof another project\n<!-- semi-design-system:end -->\n";
  write(join(root, "AGENTS.md"), block);
  assert.equal(a.semi().status, 0);
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), block);
  assert.match(readFileSync(join(root, "app/AGENTS.md"), "utf8"), /RULES OF 99\.0\.0/);
}));

test("lint that did not run keeps the upgrade open; the next run does it", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  const npm = join(root, "fakebin/npm");
  const real = readFileSync(npm, "utf8");
  writeFileSync(npm, real.replace(/^(?:ln|mkdir) .*\n/gm, "")); // an install cut short before the bins
  chmodSync(npm, 0o755);
  const r = a.semi();
  assert.deepEqual([r.status, /semi-lint chưa chạy/.test(r.stdout)], [1, true], r.stdout);
  assert.match(readFileSync(a.list, "utf8"), /step=lint -->/);
  assert.equal(a.semi("--finish").status, 1);
  writeFileSync(npm, real);
  // a failed install in between does not make it forget
  write(join(root, "fail"), "");
  assert.equal(a.semi().status, 1);
  assert.equal(a.semi("--finish").status, 1);
  rmSync(join(root, "fail"));
  assert.equal(a.semi().status, 0);
  assert.doesNotMatch(readFileSync(a.list, "utf8"), /step=/);
  assert.ok(existsSync(join(root, "semi-lint-baseline.json")));
}));

test("a failed install keeps the rules block and its place: installed by hand, the next run does the migrations and the list", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  const block = "<!-- semi-design-system:start -->\nrules of 90\n<!-- semi-design-system:end -->\n";
  write(join(root, "AGENTS.md"), block);
  write(join(root, "fail"), "");
  const failed = a.semi();
  assert.equal(failed.status, 1);
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), block, "the block of the version the app still has");
  assert.match(failed.stdout.trim().split("\n").at(-1), /CHƯA được nâng cấp/);
  rmSync(join(root, "fail"));
  rmSync(a.installed, { recursive: true });
  cpSync(join(root, "next"), a.installed, { recursive: true });
  const r = a.semi();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(a.page(), /NEW/);
  assert.match(readFileSync(a.list, "utf8"), /# Upgrade @semi\/ui 90\.0\.0 to 99\.0\.0/);
}));

test("nothing newer to install leaves no list behind", { skip: win }, inTmp((root) => {
  const a = upgradable(root);
  rmSync(join(root, "next"), { recursive: true });
  release(join(root, "next"), "90.0.0");
  const r = a.semi();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(!existsSync(a.list));
}));

/** apps/shop and apps/web on one hoisted @semi/ui 90.0.0; 99.0.0 is next. */
function workspace(root, options) {
  const installed = join(root, "node_modules/@semi/ui");
  mkdirSync(join(root, ".git"));
  write(join(root, "package.json"), json({ name: "root", private: true, workspaces: ["apps/*"] }));
  write(join(root, "AGENTS.md"), "<!-- semi-design-system:start -->\nold\n<!-- semi-design-system:end -->\n");
  const apps = ["shop", "web"].map((name) => join(root, "apps", name));
  for (const dir of apps) {
    app(dir);
    write(join(dir, "package.json"), json({ name: dir.split("/").at(-1), dependencies: { next: "16.0.0", react: "19.0.0", "@semi/ui": "github:o/r#v90.0.0" } }));
    write(join(dir, "app/page.tsx"), `export default function P() {\n  return "OLD";\n}\n`);
  }
  release(installed, "90.0.0");
  release(join(root, "next"), "99.0.0", options);
  fakeNpm(root, installed);
  const upgraded = (dir) => {
    assert.match(readFileSync(join(dir, "app/page.tsx"), "utf8"), /NEW/, dir);
    assert.match(readFileSync(join(dir, "semi-upgrade.md"), "utf8"), /from=90\.0\.0 to=99\.0\.0 migrated=99\.0\.0 -->[\s\S]*99\.0\.0#1/, dir);
    assert.ok(existsSync(join(dir, "semi-lint-baseline.json")), `${dir}: the workspace's semi-lint ran`);
  };
  return { installed, apps, upgraded };
}

test("a workspace that hoists @semi/ui, from its root: every app is upgraded, one rules block is refreshed", { skip: win }, inTmp((root) => {
  const { installed, apps, upgraded } = workspace(root);
  const r = semiOf(root, installed)();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  apps.forEach(upgraded);
  assert.match(r.stdout, /cd apps\/shop && npx semi upgrade --finish/);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /RULES OF 99\.0\.0/);
  for (const dir of apps) assert.ok(!existsSync(join(dir, "AGENTS.md")), "no second block in the app");
}));

test("a hoisted workspace, app by app: the first app's install does not hide the second one's upgrade", { skip: win }, inTmp((root) => {
  const { installed, apps, upgraded } = workspace(root);
  for (const dir of apps) {
    const r = semiOf(root, installed, {}, dir)();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    upgraded(dir);
  }
}));

test("a hoisted workspace, stopped while the first app migrates: the next run upgrades both", { skip: win }, inTmp((root) => {
  // the whole process group, as a time limit does: the first half must not go on to the second app
  const { installed, apps, upgraded } = workspace(root, { migrate: "if (process.env.STOP) { process.kill(process.ppid, 'SIGKILL'); process.exit(7); }" });
  assert.notEqual(semiOf(root, installed, { STOP: "1" })().status, 0);
  assert.ok(!existsSync(join(apps[1], "semi-upgrade.md")));
  const r = semiOf(root, installed)();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  apps.forEach(upgraded);
}));

test("one AGENTS.md for apps on two versions: the newest one's rules under its own version", inTmp((root) => {
  for (const [dir, v] of [["a", "90.0.0"], ["b", "99.0.0"]]) {
    write(join(root, dir, "node_modules/@semi/ui/package.json"), json({ name: "@semi/ui", version: v }));
    write(join(root, dir, "node_modules/@semi/ui/plugin/rules/AGENTS.md"), `<!-- semi-design-system:start -->\n(\`@semi/ui\`)\nRULES OF ${v}\n<!-- semi-design-system:end -->\n`);
  }
  for (const v of ["90.0.0", "99.0.0"]) {
    wireAgentsMd(root, v, [join(root, "a"), join(root, "b")]);
    assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /v99\.0\.0, repo[\s\S]*RULES OF 99\.0\.0/);
  }
}));

test("the list: long answers stay whole; a deleted or badly marked line is named, and comes back", async () => {
  const root = tmp();
  try {
    app(root);
    const args = { appDir: root, dir: join(ROOT, "migrations"), changelog: CHANGELOG, from: "1.12.0", to: "1.13.0" };
    const path = join(root, "semi-upgrade.md");
    const flags = [{ id: "1.13.0/collapse-header", version: "1.13.0", description: "x", hits: [{ file: "app/page.tsx", line: 1, text: "y" }] }];
    await writeWorklist({ ...args, flags });
    const long = "first line\n\nsecond paragraph, not indented\n- a point\n- [a link](docs/x.md)";
    const full = readFileSync(path, "utf8").replace(/^- \[ \]/gm, "- [ X ]").replace(/^- \[ X \] `1\.13\.0#6`/m, "- [-] `1.13.0#6`").replace(/^  Answer: $/gm, () => `  Answer: ${long}`);
    writeFileSync(path, full);
    assert.deepEqual(await openPoints(args), []);
    await writeWorklist(args);
    assert.equal(parseWorklist(readFileSync(path, "utf8")).answers.get("eye").answer, long, "a refresh keeps every line");
    assert.deepEqual(await openPoints(args), []);

    // Other ways to write an answer: bold, or under the question without the word.
    const plain = readFileSync(path, "utf8");
    for (const own of ["  **Answer:** opened nine pages, all fine", "  answer: opened nine pages, all fine", "  opened nine pages, all fine\n  Answer: ", "  - app/page.tsx: now `PRESS`\n  - use `PRESS`\n  Answer: "]) {
      writeFileSync(path, plain.replace(/(`eye`.*\n)  Answer: [\s\S]*?(?=\n- \[.\] |\n## |\n$)/, (_, q) => `${q}${own}`));
      assert.deepEqual(await openPoints(args), [], own);
      await writeWorklist(args);
      assert.equal(parseWorklist(readFileSync(path, "utf8")).answers.get("eye").answer, own.includes("PRESS") ? "- app/page.tsx: now `PRESS`\n- use `PRESS`" : "opened nine pages, all fine", own);
    }
    writeFileSync(path, plain);

    // Checked out by git on Windows: the places are no answers, and what was answered stays.
    const open = (text) => text.replace(/^  Answer: [\s\S]*?(?=\n- \[.\] |\n## |\n(?![\s\S]))/gm, "  Answer: ").replaceAll("\n", "\r\n");
    writeFileSync(path, open(plain));
    const unanswered = await openPoints(args);
    assert.equal(unanswered.length, parseWorklist(plain).answers.size, unanswered.join("\n"));
    assert.ok(unanswered.every((o) => /does not say what was done/.test(o)), unanswered.join("\n"));
    await writeWorklist(args);
    assert.ok([...parseWorklist(readFileSync(path, "utf8")).answers.values()].every((v) => v.answer === ""));
    writeFileSync(path, plain.replaceAll("\n", "\r\n"));
    await writeWorklist(args);
    assert.equal(readFileSync(path, "utf8"), plain);

    // A checklist inside an answer is part of it.
    const steps = "in three steps:\n  - [x] `Page` moved\n- [ ] `Item` left as it was";
    writeFileSync(path, plain.replace(/(`eye`.*\n)  Answer: [\s\S]*?(?=\n- \[.\] `\d|\n## |\n$)/, (_, q) => `${q}  Answer: ${steps}`));
    assert.deepEqual(await openPoints(args), []);
    assert.equal(parseWorklist(readFileSync(path, "utf8")).answers.get("eye").answer, steps);
    writeFileSync(path, plain);

    const gone = (id) => readFileSync(path, "utf8").replace(new RegExp(`^- \\[[^\\]]*\\] \`${id}\`[\\s\\S]*?(?=^- \\[[^\\]]*\\] \`|^## )`, "m"), "");
    for (const id of ["1.13.0/collapse-header", "1.13.0#10", "eye"]) {
      writeFileSync(path, gone(id));
      assert.deepEqual((await openPoints(args)).map((o) => o.split(":")[0]), [id]);
      await writeWorklist(args);
      assert.deepEqual(await openPoints(args), [`${id}: not answered.`], "back in the list, open");
      writeFileSync(path, readFileSync(path, "utf8").replace(/^- \[ \](.*(?:\n(?!- \[|## ).*)*?)\n  Answer: *$/m, "- [x]$1\n  Answer: looked again, fine"));
      assert.deepEqual(await openPoints(args), []);
    }
    writeFileSync(path, readFileSync(path, "utf8").replace(/^- \[x\] `eye`/m, "- [done] `eye`"));
    assert.match((await openPoints(args)).join(), /^eye: "\[done\]" is no mark/);
    writeFileSync(path, readFileSync(path, "utf8").replace("- [done] `eye`", "- [x] `eye`"));
    assert.match(answersForPr(root), /- 1\.13\.0#10: done\. looked again, fine/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the searches: type arguments, a Textarea beside a send button, a form's Modal, tests outside the app; an item searched in part stays one to look at", async () => {
  const root = tmp();
  try {
    const web = join(root, "web");
    app(web);
    mkdirSync(join(root, ".git"));
    write(join(web, "app/page.tsx"), `export default function P() {\n  return <><DataTable<Order, "a"> rows={rows} selected={s} /><Textarea /><button>Gửi</button><Modal onClose={x}><FormActions /></Modal></>;\n}\n`);
    write(join(root, "e2e/chat.spec.ts"), `await page.getByRole("button", { name: "Thu nhỏ" }).click();\n`);
    write(join(web, "tests/pages/chat.ts"), `export const close = (page) => page.getByRole("button", { name: "Thu nhỏ" }).click();\n`);
    write(join(web, "app/menu.tsx"), `window.onpopstate = close;\nexport const items = [{ label: "Xoá", danger: true }];\n`);
    symlinkSync(join(root, "nowhere"), join(root, "e2e/gone.spec.ts"));
    const items = await collectItems({ appDir: web, dir: join(ROOT, "migrations"), changelog: CHANGELOG, from: "1.11.0", to: "1.13.0" });
    const at = (id) => items.find((i) => i.id === id).hits?.map((h) => h.file) ?? null;
    assert.deepEqual(at("1.12.0#3"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#4"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#7"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#9"), ["app/page.tsx", "tests/pages/chat.ts", "../e2e/chat.spec.ts"]);
    assert.deepEqual(at("1.12.0#1"), ["app/menu.tsx"]);
    assert.deepEqual(at("1.13.0#2"), ["app/menu.tsx"]);
    assert.equal(at("1.13.0#12"), null, "only a look can tell");
    assert.deepEqual([...propsOf(openTags("<Map<string, () => void> a={1} b />", "Map")[0].text)], ["a", "b"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a plugin older than the app's @semi/ui leaves a newer rules block alone", () => {
  const root = tmp();
  const before = process.env.SEMI_PLUGIN_VERSION;
  try {
    const block = "<!-- semi-design-system:start -->\nnewer rules\n<!-- semi-design-system:end -->\n";
    write(join(root, "AGENTS.md"), block);
    process.env.SEMI_PLUGIN_VERSION = "1.9.1";
    wireAgentsMd(root, "1.13.0");
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), block);
    process.env.SEMI_PLUGIN_VERSION = "1.14.0";
    wireAgentsMd(root, "1.13.0");
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), block, "nor may a newer one ask for commands 1.13 does not have");
    writeFileSync(join(root, "AGENTS.md"), block.replace("<!-- semi-design-system:end -->", "OLD: `npx semi upgrade`\n<!-- semi-design-system:end -->"));
    wireAgentsMd(root, "1.13.0");
    assert.doesNotMatch(readFileSync(join(root, "AGENTS.md"), "utf8"), /OLD:/, "a block that a 1.14 plugin wrote is refreshed");
    writeFileSync(join(root, "AGENTS.md"), block);
    process.env.SEMI_PLUGIN_VERSION = "1.13.0";
    wireAgentsMd(root, "1.13.0");
    assert.doesNotMatch(readFileSync(join(root, "AGENTS.md"), "utf8"), /newer rules/);
  } finally {
    if (before === undefined) delete process.env.SEMI_PLUGIN_VERSION;
    else process.env.SEMI_PLUGIN_VERSION = before;
    rmSync(root, { recursive: true, force: true });
  }
});

test(`resolveTargetSpec handover: any plugin may install a release from ${HANDOVER_SINCE} on, and no other newer one`, () => {
  Object.assign(process.env, { SEMI_UI_TAGS: "v1.9.1,v1.13.0,v1.14.0,v1.15.0", SEMI_PLUGIN_VERSION: "1.9.1" });
  try {
    assert.equal(resolveTargetSpec({ handover: true }).version, "1.15.0");
    assert.equal(resolveTargetSpec().version, "1.9.1", "the other skills stay on the plugin's version");
    process.env.SEMI_UI_TAGS += ",v2.0.0";
    const held = resolveTargetSpec({ handover: true, have: "1.9.1" });
    assert.deepEqual([held.version, held.nextMajor], ["1.15.0", "2.0.0"], "a new major waits for --accept-major");
    assert.deepEqual([resolveTargetSpec({ handover: true, have: "1.9.1", acceptMajor: true }).version, resolveTargetSpec({ handover: true, have: "2.0.0" }).version], ["2.0.0", "2.0.0"]);
    assert.equal(resolveTargetSpec({ handover: true, range: "<2.0.0" }).nextMajor, null, "a brand kit that does not take it: --accept-major would change nothing");
    process.env.SEMI_UI_TAGS = "v1.9.1,v1.13.0";
    const r = resolveTargetSpec({ handover: true });
    assert.deepEqual([r.version, r.pluginBehind], ["1.9.1", true], "1.13.0 cannot take over");
  } finally {
    delete process.env.SEMI_UI_TAGS;
    delete process.env.SEMI_PLUGIN_VERSION;
  }
});

test("shots: names and pairs", () => {
  assert.equal(pageName("http://localhost:3000/"), "home");
  assert.equal(pageName("http://localhost:3000/đơn-hàng?tab=mới"), "don-hang-tab-moi");
  assert.deepEqual(namedPage("orders=http://localhost:3000/draft/orders?state=empty"), { name: "orders", url: "http://localhost:3000/draft/orders?state=empty" });
  assert.equal(namedPage("http://localhost:3000/a?b=http://x").name, "a-b-http-x");
  const root = tmp();
  try {
    for (const f of ["a/orders-light-375.png", "b/orders-light-375.png", "b/new-light-375.png", "b/notes.md"]) write(join(root, f), "");
    assert.deepEqual(pairs(join(root, "a"), join(root, "b")).map((p) => [p.name, Boolean(p.before), Boolean(p.after)]), [["new-light-375", false, true], ["orders-light-375", true, true]]);
    assert.throws(() => pairs(join(root, "a"), join(root, "b/new-light-375.png")), /two folders, or two picture files/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
