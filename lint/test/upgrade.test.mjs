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
import { closeWorklist, collectItems, noteItems, openPoints, openTags, parseWorklist, propsOf, renderWorklist, writeWorklist } from "../../plugin/skills/semi-sync/scripts/worklist.mjs";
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
    write(join(root, "fakebin/npm"), `#!/bin/sh\nrm -rf "${installed}"\ncp -R "${pkg}" "${installed}"\n`);
    chmodSync(join(root, "fakebin/npm"), 0o755);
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
  for (const p of ["plugin/plugin.json", "plugin/.claude-plugin/plugin.json"]) write(join(dir, p), json({ name: "ui-kit", version }));
  write(join(dir, "plugin/rules/AGENTS.md"), `<!-- semi-design-system:start -->\n# Semi (\`@semi/ui\` vX)\n${rules}\n<!-- semi-design-system:end -->\n`);
  write(join(dir, "CHANGELOG.md"), `# Changelog\n\n## ${version} - 2030-01-01\n\n**What apps must do.** By hand:\n1. **Hand item of ${version}.**\n\n**Verified.** yes\n`);
  write(
    join(dir, `migrations/${version}-mark.mjs`),
    `export const version = "${version}";\nexport const id = "mark";\nexport const description = "marks a page";\nexport default function migrate({ files, read, write, flag }) {\n  ${migrate}\n  for (const f of files) if (f.endsWith("page.tsx")) { write(f, read(f).replace("OLD", "NEW")); flag(f, "flagged at line 2"); }\n}\n`,
  );
}

/** An app on 90.0.0 whose `npm install` puts `next` (99.0.0) in place; while `fail` exists it fails. */
function upgradable(root, options) {
  app(root);
  write(join(root, "app/page.tsx"), `export default function P() {\n  return "OLD";\n}\n`);
  const installed = join(root, "node_modules/@semi/ui");
  release(installed, "90.0.0");
  release(join(root, "next"), "99.0.0", options);
  write(join(root, "fakebin/npm"), `#!/bin/sh\n[ -e "${root}/fail" ] && exit 1\nrm -rf "${installed}"\ncp -R "${root}/next" "${installed}"\n`);
  chmodSync(join(root, "fakebin/npm"), 0o755);
  const env = { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_SOURCE: `file:${join(root, "next")}` };
  const semi = (...args) => spawnSync(process.execPath, [join(installed, "cli/semi.mjs"), "upgrade", ...args], { cwd: root, encoding: "utf8", env });
  return { installed, semi, list: join(root, "semi-upgrade.md"), page: () => readFileSync(join(root, "app/page.tsx"), "utf8") };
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
  process.env.STOP = "1";
  try {
    assert.equal(upgradeWith(a, root).status, 1);
  } finally {
    delete process.env.STOP;
  }
  assert.equal(JSON.parse(readFileSync(join(a.installed, "package.json"), "utf8")).version, "99.0.0", "installed, then stopped");
  const finish = a.semi("--finish");
  assert.deepEqual([finish.status, /stopped before its list was complete/.test(finish.stdout)], [1, true], finish.stdout);
  const again = a.semi();
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.match(a.page(), /NEW/, "the migration ran");
  const list = readFileSync(a.list, "utf8");
  assert.match(list, /from=90\.0\.0 to=99\.0\.0 migrated=99\.0\.0 -->/);
  assert.match(list, /99\.0\.0#1/);
}));
const upgradeWith = (a, root) =>
  spawnSync(process.execPath, [join(a.installed, "cli/semi.mjs"), "upgrade"], { cwd: root, encoding: "utf8", env: { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_SOURCE: `file:${join(root, "next")}` } });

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

test("a workspace that hoists @semi/ui: the installed release takes over, the root's rules block is the one refreshed", { skip: win }, inTmp((root) => {
  const web = join(root, "apps/web");
  const shop = join(root, "apps/shop");
  app(web);
  app(shop);
  mkdirSync(join(root, ".git"));
  write(join(root, "package.json"), json({ name: "root", private: true, workspaces: ["apps/*"] }));
  write(join(root, "AGENTS.md"), "<!-- semi-design-system:start -->\nold\n<!-- semi-design-system:end -->\n");
  const installed = join(root, "node_modules/@semi/ui");
  release(installed, "90.0.0");
  release(join(root, "next"), "99.0.0");
  write(join(root, "fakebin/npm"), `#!/bin/sh\nrm -rf "${installed}"\ncp -R "${root}/next" "${installed}"\n`);
  chmodSync(join(root, "fakebin/npm"), 0o755);
  const env = { ...process.env, PATH: `${join(root, "fakebin")}:${process.env.PATH}`, SEMI_UI_SOURCE: `file:${join(root, "next")}` };
  const r = spawnSync(process.execPath, [join(installed, "cli/semi.mjs"), "upgrade"], { cwd: web, encoding: "utf8", env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(readFileSync(join(web, "semi-upgrade.md"), "utf8"), /99\.0\.0#1/);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /RULES OF 99\.0\.0/);
  assert.ok(!existsSync(join(web, "AGENTS.md")), "no second block in the app");

  // From the root, both apps: the first install already changes the package of the second.
  rmSync(join(web, "semi-upgrade.md"));
  rmSync(installed, { recursive: true });
  release(installed, "90.0.0");
  const both = spawnSync(process.execPath, [join(installed, "cli/semi.mjs"), "upgrade"], { cwd: root, encoding: "utf8", env });
  assert.equal(both.status, 0, both.stdout + both.stderr);
  for (const dir of [web, shop]) assert.match(readFileSync(join(dir, "semi-upgrade.md"), "utf8"), /90\.0\.0 to 99\.0\.0[\s\S]*99\.0\.0#1/);
  assert.match(both.stdout, /cd apps\/shop && npx semi upgrade --finish/);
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
    assert.match(closeWorklist(root), /- 1\.13\.0#10: done\. looked again, fine/);
    assert.ok(!existsSync(path));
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
    symlinkSync(join(root, "nowhere"), join(root, "e2e/gone.spec.ts"));
    const items = await collectItems({ appDir: web, dir: join(ROOT, "migrations"), changelog: CHANGELOG, from: "1.11.0", to: "1.13.0" });
    const at = (id) => items.find((i) => i.id === id).hits?.map((h) => h.file) ?? null;
    assert.deepEqual(at("1.12.0#3"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#4"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#7"), ["app/page.tsx"]);
    assert.deepEqual(at("1.13.0#9"), ["app/page.tsx", "../e2e/chat.spec.ts"]);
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
