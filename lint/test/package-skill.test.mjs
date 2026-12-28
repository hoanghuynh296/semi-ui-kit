// node --test lint/test — the skill shipped in the package (#329): agents without the ui-kit plugin read it in
// node_modules/@semi/ui, so every file it points to must be in the package and its scripts must run from there.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const packed = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: ROOT, encoding: "utf8" }))[0].files.map((f) => f.path);
const skills = packed.filter((f) => /^plugin\/skills\/[^/]+\/(?:SKILL\.md|references\/[^/]+\.md)$/.test(f));
const APP_FILES = new Set([
  "AGENTS.md", // the consumer app's own files
  "semi-upgrade.md",
  "<path-to-this-skill>/../semi-check/scripts/vendor/shots.mjs", // the plugin's copy, named for apps whose package has no `semi shots`
]);

/** Package files a skill points to: scripts and docs by any path, and anything under node_modules/@semi/ui. */
function references(skill) {
  const text = readFileSync(join(ROOT, skill), "utf8").replace(/\]\([\w./-]+\.md\)/g, (link) => ` ${link.slice(2, -1)} `);
  const found = text.match(/(?:<path-to-this-skill>\/|node_modules\/@semi\/ui\/)[\w./-]*[\w/]|[\w./-]*\w\.(?:mjs|cjs|js|sh|md)\b/g) ?? [];
  return [...new Set(found)].filter((ref) => !APP_FILES.has(ref));
}

function shipped(skill, ref) {
  const dir = posix.dirname(skill).replace(/\/references$/, "");
  const own = ref.replace("<path-to-this-skill>", dir).replace("node_modules/@semi/ui/", "");
  const paths = [own, posix.join(dir, own), posix.join(dir, "references", own), posix.join("docs", own)].map((p) => posix.normalize(p));
  return paths.some((p) => packed.some((f) => f === p || f.startsWith(p.replace(/\/?$/, "/"))));
}

test("the packaged skill points only to files the package ships", () => {
  for (const f of ["semi-ui/SKILL.md", "semi-ui/references/lists.md", "semi-sync/SKILL.md"]) assert.ok(skills.includes(`plugin/skills/${f}`), f);
  assert.ok(packed.includes("plugin/rules/AGENTS.md"), "the rules block of this version");
  const missing = skills.flatMap((skill) => references(skill).filter((ref) => !shipped(skill, ref)).map((ref) => `${skill}: ${ref}`));
  assert.deepEqual(missing, []);
});

test("look.mjs runs from the packed files alone", () => {
  const tmp = mkdtempSync(join(tmpdir(), "semi-pack-"));
  try {
    const app = join(tmp, "app");
    const pkg = join(app, "node_modules", "@semi", "ui");
    for (const file of packed) {
      mkdirSync(dirname(join(pkg, file)), { recursive: true });
      cpSync(join(ROOT, file), join(pkg, file));
    }
    mkdirSync(join(app, "app"));
    writeFileSync(join(app, "package.json"), JSON.stringify({ dependencies: { "@semi/ui": "*", next: "16" } }));
    writeFileSync(join(app, "app", "layout.tsx"), `export default function L({ children }) {\n  return <html lang="vi"><body>{children}</body></html>;\n}\n`);
    const look = join(pkg, "plugin", "skills", "semi-ui", "..", "semi-new-app", "scripts", "look.mjs");
    execFileSync("node", [look, "--cwd", app, "--density", "compact", "--text-size", "standard"], { encoding: "utf8" });
    assert.match(readFileSync(join(app, "app", "layout.tsx"), "utf8"), /<html data-density="compact" data-text-size="standard"/);
    assert.match(execFileSync("node", [look, "--cwd", app], { encoding: "utf8" }), /density compact/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
