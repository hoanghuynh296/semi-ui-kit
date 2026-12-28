// node --test lint/test — an upgrade is done by the release it installs, and is over when semi-upgrade.md is answered.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HANDOVER_SINCE, resolveTargetSpec, wireAgentsMd } from "../../plugin/skills/semi-new-app/scripts/setup.mjs";
import { changelogVersion, cmpVersion } from "../../plugin/skills/semi-sync/scripts/migrate.mjs";
import { collectItems, noteItems, openPoints, openTags, parseWorklist, propsOf, renderWorklist } from "../../plugin/skills/semi-sync/scripts/worklist.mjs";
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

test("a plugin older than the app's @semi/ui leaves a newer rules block alone", () => {
  const root = tmp();
  const before = process.env.SEMI_PLUGIN_VERSION;
  try {
    const block = "<!-- semi-design-system:start -->\nnewer rules\n<!-- semi-design-system:end -->\n";
    write(join(root, "AGENTS.md"), block);
    process.env.SEMI_PLUGIN_VERSION = "1.9.1";
    wireAgentsMd(root, "1.13.0");
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), block);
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
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
