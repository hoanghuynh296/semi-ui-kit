// node --test lint/test — /semi-check issue list, semi-check.md and the /semi-check loop on a throwaway app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditFileState, auditProject, fingerprint, formatDetails, formatSummary, isListPage, totals, writeAuditFile } from "../../plugin/skills/semi-check/scripts/audit.mjs";
import { findSemiGate } from "../../plugin/skills/semi-new-app/scripts/gate.mjs";
import { agentRuleDirs, rulesInBoth, wireAgentsMd, wireBrandAgents, wireLintGate } from "../../plugin/skills/semi-new-app/scripts/setup.mjs";

const FIX = new URL("../../plugin/skills/semi-check/scripts/fix.mjs", import.meta.url).pathname;
const LOOK = new URL("../../plugin/skills/semi-new-app/scripts/look.mjs", import.meta.url).pathname;
const LAYOUT = `export default function L({ children }) {\n  return (\n    <html lang="vi" suppressHydrationWarning>\n      <body>{children}</body>\n    </html>\n  );\n}\n`;

function app() {
  const root = mkdtempSync(join(tmpdir(), "semi-audit-"));
  const web = join(root, "web");
  mkdirSync(join(web, "app"), { recursive: true });
  writeFileSync(join(web, "package.json"), JSON.stringify({ scripts: { lint: "semi-lint && eslint" }, dependencies: { next: "16.0.0", react: "19.0.0", "@semi/ui": "x" }, devDependencies: { tailwindcss: "^4.1.0" } }));
  mkdirSync(join(root, ".github", "workflows"), { recursive: true });
  writeFileSync(join(root, ".github", "workflows", "semi.yml"), "name: Semi\njobs:\n  semi:\n    steps:\n      - run: npx semi-lint --ci\n");
  writeFileSync(join(web, "next.config.mjs"), `const nextConfig = { transpilePackages: ["@semi/ui"] };\nexport default nextConfig;\n`);
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@import "@semi/ui/tokens.css";\n`);
  writeFileSync(
    join(web, "app/page.tsx"),
    `export default function Page() {\n  return <main className="bg-white text-slate-900"><h1 className="font-bold">T</h1><table>{[1].map((i) => <tr key={i} />)}</table></main>;\n}\n`,
  );
  return { root, web };
}

test("an app without Semi starts at the foundation phase", () => {
  const root = mkdtempSync(join(tmpdir(), "semi-audit-"));
  mkdirSync(join(root, "app"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { next: "16.0.0", react: "19.0.0" }, devDependencies: { tailwindcss: "^4.1.0" } }));
  writeFileSync(join(root, "app/layout.tsx"), `export default function L({ children }) { return <html><body>{children}</body></html>; }\n`);
  const issues = auditProject(root).apps[0].issues;
  assert.deepEqual(
    issues.filter((i) => i.phase === "foundation").map((i) => i.check),
    ["semi-ui", "transpile", "semi-css", "semi-lint-config", "semi-gate", "providers", "fonts"],
  );
  assert.equal(issues[0].phase, "foundation");
  rmSync(root, { recursive: true });
});

test("a second Tailwind build (#184): Semi's CSS in its own sheet next to the app's tailwindcss is a foundation item; the scoped entry is not", () => {
  const { root, web } = app();
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@theme { --color-primary: red; }\n`);
  mkdirSync(join(web, "app/(semi)"));
  const sheet = join(web, "app/(semi)/semi.css");
  writeFileSync(sheet, `@import "tailwindcss";\n@import "@semi/ui/tokens.css";\n@import "@semi/ui/base.css";\n@source "./";\n`);
  let found = auditProject(root).apps[0].issues.filter((i) => i.phase === "foundation");
  const item = found.find((i) => i.check === "second-build");
  assert.ok(item, "second-build is reported");
  assert.equal(item.file, "app/(semi)/semi.css");
  assert.equal(item.kind, "manual");
  assert.match(item.what, /second Tailwind build: Semi utilities share @layer utilities with the app's \(app\/globals\.css\)/);
  assert.match(item.fix, /@semi\/ui\/scoped\.css/);
  // Semi's CSS is in the app, only not in globals.css: no "semi-css" item (fix.mjs would wire globals.css)
  assert.ok(!found.some((i) => i.check === "semi-css"));
  // the scoped entry is the supported staged setup: nothing to report
  writeFileSync(sheet, `@import "@semi/ui/scoped.css";\n@source "./";\n`);
  found = auditProject(root).apps[0].issues.filter((i) => i.phase === "foundation");
  assert.ok(!found.some((i) => i.check === "second-build" || i.check === "semi-css"));
  // one build (Semi in globals.css): nothing to report either
  rmSync(join(web, "app/(semi)"), { recursive: true });
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@import "@semi/ui/tokens.css";\n@import "@semi/ui/base.css";\n`);
  found = auditProject(root).apps[0].issues.filter((i) => i.phase === "foundation");
  assert.ok(!found.some((i) => i.check === "second-build" || i.check === "semi-css"));
  rmSync(root, { recursive: true });
});

test("one Tailwind build split across files (#184 review): a Semi sheet that globals.css @imports is not a second build", () => {
  const { root, web } = app();
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@import "./semi.css";\n`);
  writeFileSync(join(web, "app/semi.css"), `@import "@semi/ui/tokens.css";\n@import "@semi/ui/base.css";\n`);
  let found = auditProject(root).apps[0].issues.filter((i) => i.phase === "foundation").map((i) => i.check);
  assert.ok(!found.includes("second-build") && !found.includes("semi-css"), found.join());
  // through a folder and two levels: still one build
  mkdirSync(join(web, "app/styles"));
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@import "./styles/index.css";\n`);
  writeFileSync(join(web, "app/styles/index.css"), `@import "../semi.css";\n`);
  found = auditProject(root).apps[0].issues.filter((i) => i.phase === "foundation").map((i) => i.check);
  assert.ok(!found.includes("second-build"), found.join());
  rmSync(root, { recursive: true });
});

test("brand kit in an app moving in stages (#184 review): the brand item points at the scoped sheet; foundation wires brand.css there and leaves globals.css alone", () => {
  const { root, web } = app();
  const kit = join(web, "node_modules", "@3dnoobs", "brand");
  mkdirSync(kit, { recursive: true });
  writeFileSync(join(kit, "package.json"), JSON.stringify({ name: "@3dnoobs/brand", version: "1.0.0" }));
  writeFileSync(join(kit, "brand.json"), JSON.stringify({ name: "3D Noobs", package: "@3dnoobs/brand", primary: "#00AE42", fonts: { sans: "Inter" } }));
  execFileSync("node", [new URL("../../brand/cli.mjs", import.meta.url).pathname, "build"], { cwd: kit });
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], brand: "@3dnoobs/brand", keep: { tables: "x", "app-shell": "x", "subpage-toolbar": "x" } }));
  writeFileSync(join(web, "app/layout.tsx"), LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
  const legacy = `@import "tailwindcss";\n@theme { --color-primary: red; }\n`;
  writeFileSync(join(web, "app/globals.css"), legacy);
  mkdirSync(join(web, "app/(semi)"));
  const sheet = join(web, "app/(semi)/semi.css");
  writeFileSync(sheet, `@import "@semi/ui/scoped.css";\n@source "./";\n`);
  const issue = (check) => auditProject(root).apps[0].issues.find((i) => i.check === check);
  assert.equal(issue("brand").file, "app/(semi)/semi.css");
  assert.match(issue("brand").what, /brand\.css trong app\/\(semi\)\/semi\.css/);
  try {
    execFileSync("node", [FIX, "--cwd", root, "foundation"], { encoding: "utf8" });
  } catch (e) {
    throw new Error(e.stdout + e.stderr);
  }
  assert.equal(readFileSync(join(web, "app/globals.css"), "utf8"), legacy); // legacy screens keep their look
  assert.equal(readFileSync(sheet, "utf8"), `@import "@semi/ui/scoped.css";\n@import "@3dnoobs/brand/dist/brand.css";\n@source "./";\n`);
  assert.equal(issue("brand"), undefined);
  assert.equal(issue("semi-css"), undefined);
  rmSync(root, { recursive: true });
});

test("detail and list pages: only list pages need a SubpageToolbar; AppHeader counts as a Semi frame", () => {
  const { root, web } = app();
  mkdirSync(join(web, "app/about"));
  writeFileSync(join(web, "app/about/page.tsx"), `export default function A() { return <p>x</p>; }\n`);
  writeFileSync(join(web, "app/list.tsx"), `import { AppHeader } from "@semi/ui";\nexport const H = () => <AppHeader title="x" />;\n`);
  const checks = auditProject(root).apps[0].issues.map((i) => `${i.check}:${i.file}`);
  assert.ok(!checks.includes("subpage-toolbar:app/about/page.tsx"));
  assert.ok(!checks.some((c) => c.startsWith("app-shell:")));
  rmSync(root, { recursive: true });
});

test("a list page on the StickyContextBar anatomy needs no SubpageToolbar (#115)", () => {
  const { root, web } = app();
  mkdirSync(join(web, "app/orders"));
  writeFileSync(
    join(web, "app/orders/page.tsx"),
    `import { PageTitle, StickyContextBar, SearchPill } from "@semi/ui";\nexport default function O({ rows }) { return <><PageTitle title="x" /><StickyContextBar><SearchPill /></StickyContextBar><ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul></>; }\n`,
  );
  const checks = auditProject(root).apps[0].issues.map((i) => `${i.check}:${i.file}`);
  assert.ok(!checks.includes("subpage-toolbar:app/orders/page.tsx"));
  rmSync(root, { recursive: true });
});

test("issues are sorted into decisions, hand fixes and codemod fixes with file:line", () => {
  const { root } = app();
  const r = auditProject(root);
  const issues = r.apps[0].issues;
  assert.ok(issues.some((i) => i.kind === "decision" && i.check === "tables" && i.file === "app/page.tsx"));
  assert.ok(issues.some((i) => i.kind === "manual" && i.rule === "font-weight" && i.line === 2));
  assert.ok(issues.some((i) => i.kind === "auto" && i.from === "bg-white" && i.to === "bg-panel" && i.line === 2));
  const path = writeAuditFile(r, root);
  const md = readFileSync(path, "utf8");
  assert.match(md, /^<!-- semi-audit /);
  assert.match(md, /L2 `font-weight`/);
  assert.equal(auditFileState(root).fresh, true);
  rmSync(root, { recursive: true });
});

test("semi-check.md goes stale when the code changes", () => {
  const { root, web } = app();
  writeAuditFile(auditProject(root), root);
  writeFileSync(join(web, "app/page.tsx"), readFileSync(join(web, "app/page.tsx"), "utf8") + "// edit\n");
  assert.equal(auditFileState(root).fresh, false);
  rmSync(root, { recursive: true });
});

test("keep in semi-lint.json silences a structural check", () => {
  const { root, web } = app();
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { tables: "reports", "app-shell": ["app/"], "subpage-toolbar": "single page" } }));
  const a = auditProject(root).apps[0];
  assert.ok(!a.issues.some((i) => i.check === "tables"));
  assert.ok(a.kept.some((k) => k.check === "tables" && k.reason === "reports"));
  rmSync(root, { recursive: true });
});

test("fix --codemod then a clean --verify deletes semi-check.md", () => {
  const { root, web } = app();
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { tables: "x", "app-shell": "x", "subpage-toolbar": "x", "route-states": "x" } }));
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\n` + LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
  // The agent rules are wired (AGENTS.md block + CLAUDE.md importing it), so only the code is left to fix.
  writeFileSync(join(web, "AGENTS.md"), "<!-- semi-design-system:start -->\n# Semi\n<!-- semi-design-system:end -->\n");
  writeFileSync(join(web, "CLAUDE.md"), "@AGENTS.md\n");
  writeAuditFile(auditProject(root), root);
  execFileSync("node", [FIX, "--cwd", root, "--codemod"]);
  assert.match(readFileSync(join(web, "app/page.tsx"), "utf8"), /bg-panel text-strong/);
  writeFileSync(join(web, "app/page.tsx"), readFileSync(join(web, "app/page.tsx"), "utf8").replace("font-bold", "font-medium"));
  execFileSync("node", [FIX, "--cwd", root, "--verify"]);
  assert.equal(totals(auditProject(root)).total, 0);
  assert.equal(existsSync(join(root, "semi-check.md")), false);
  rmSync(root, { recursive: true });
});

test("one look: a style / palette left from before 1.0 is an audit issue, foundation removes it, look.mjs sets the density", () => {
  const { root, web } = app();
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], style: "soft", palette: "olive" }));
  writeFileSync(join(web, "app/layout.tsx"), LAYOUT.replace("<html ", '<html data-style="soft" data-palette="olive" '));
  const issue = (check) => auditProject(root).apps[0].issues.find((i) => i.check === check);
  assert.match(issue("legacy-look").what, /style "soft"/);
  const out = execFileSync("node", [FIX, "--cwd", root, "foundation"], { encoding: "utf8" });
  assert.match(readFileSync(join(web, "app/layout.tsx"), "utf8"), /<html lang="vi" suppressHydrationWarning>/);
  const cfg = JSON.parse(readFileSync(join(web, "semi-lint.json"), "utf8"));
  assert.equal(cfg.style, undefined);
  assert.equal(cfg.palette, undefined);
  assert.equal(issue("legacy-look"), undefined);
  // Semi's font (Geist) is printed for the layout, and the audit asks for it until the layout loads it.
  assert.match(out, /import \{ Geist \} from "next\/font\/google"/);
  assert.match(issue("fonts").what, /Geist/);
  writeFileSync(join(web, "app/layout.tsx"), readFileSync(join(web, "app/layout.tsx"), "utf8").replace("<html ", "<html className={geist.variable /* --font-geist */} "));
  assert.equal(issue("fonts"), undefined);
  // The product's density / type scale stay a choice of the app.
  execFileSync("node", [LOOK, "--cwd", root, "--density", "compact"], { stdio: "pipe" });
  assert.match(readFileSync(join(web, "app/layout.tsx"), "utf8"), /<html data-density="compact"/);
  assert.match(execFileSync("node", [LOOK, "--cwd", root], { encoding: "utf8" }), /density compact, type scale even, text size không đặt/);
  // The text size is opt-in and needs an @semi/ui that has it.
  const before = readFileSync(join(web, "app/layout.tsx"), "utf8");
  assert.throws(() => execFileSync("node", [LOOK, "--cwd", root, "--text-size", "dense"], { stdio: "pipe" }), /1\.5\.0/);
  assert.equal(readFileSync(join(web, "app/layout.tsx"), "utf8"), before);
  const tokens = join(web, "node_modules", "@semi", "ui", "tokens");
  mkdirSync(tokens, { recursive: true });
  writeFileSync(join(tokens, "tokens.css"), '[data-text-size="dense"] {}\n');
  execFileSync("node", [LOOK, "--cwd", root, "--text-size", "dense"], { stdio: "pipe" });
  assert.match(readFileSync(join(web, "app/layout.tsx"), "utf8"), /<html data-density="compact" data-text-size="dense"/);
  execFileSync("node", [LOOK, "--cwd", root, "--text-size", "none"], { stdio: "pipe" });
  assert.equal(readFileSync(join(web, "app/layout.tsx"), "utf8"), before);
  rmSync(root, { recursive: true });
});

test("brand kit in a product: the audit asks to wire it, foundation wires it, only the brand's fonts count", () => {
  const { root, web } = app();
  // A built kit, as if installed from github:3dnoobs/brand.
  const kit = join(web, "node_modules", "@3dnoobs", "brand");
  mkdirSync(kit, { recursive: true });
  writeFileSync(join(kit, "package.json"), JSON.stringify({ name: "@3dnoobs/brand", version: "1.0.0" }));
  writeFileSync(join(kit, "brand.json"), JSON.stringify({ name: "3D Noobs", package: "@3dnoobs/brand", primary: "#00AE42", fonts: { sans: "Inter" } }));
  execFileSync("node", [new URL("../../brand/cli.mjs", import.meta.url).pathname, "build"], { cwd: kit });
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], brand: "@3dnoobs/brand", keep: { tables: "x", "app-shell": "x", "subpage-toolbar": "x" } }));
  writeFileSync(join(web, "app/layout.tsx"), LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
  const issue = (check) => auditProject(root).apps[0].issues.find((i) => i.check === check);
  assert.match(issue("brand").what, /brand\.css.*AGENTS\.md/);
  let out;
  try {
    out = execFileSync("node", [FIX, "--cwd", root, "foundation"], { encoding: "utf8" });
  } catch (e) {
    throw new Error(e.stdout + e.stderr);
  }
  assert.match(readFileSync(join(web, "app/globals.css"), "utf8"), /@import "@3dnoobs\/brand\/dist\/brand\.css";/);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /<!-- semi-brand:start -->[\s\S]*3D Noobs/);
  assert.doesNotMatch(readFileSync(join(web, "app/layout.tsx"), "utf8"), /data-style/);
  assert.match(out, /import \{ Inter \} from "next\/font\/google"/); // the brand's font, not Semi's Geist
  assert.equal(issue("brand"), undefined);
  assert.match(issue("fonts").what, /Inter của brand 3D Noobs/);
  rmSync(root, { recursive: true });
});

test("agent rules: the audit asks for the Semi block in AGENTS.md and CLAUDE.md importing it; foundation writes both", () => {
  const { root, web } = app();
  const issue = () => auditProject(root).apps[0].issues.find((i) => i.check === "agent-rules");
  assert.match(issue().what, /AGENTS\.md[\s\S]*CLAUDE\.md/);
  writeFileSync(join(web, "CLAUDE.md"), "# Notes of this app\n");
  wireAgentsMd(web, "0.19.0");
  assert.match(readFileSync(join(web, "AGENTS.md"), "utf8"), /<!-- semi-design-system:start -->/);
  const claude = readFileSync(join(web, "CLAUDE.md"), "utf8");
  assert.match(claude, /^@AGENTS\.md\n/);
  assert.match(claude, /# Notes of this app/); // the app's own text stays
  wireAgentsMd(web, "0.19.0");
  assert.equal(readFileSync(join(web, "CLAUDE.md"), "utf8"), claude); // once
  assert.equal(issue(), undefined);
  rmSync(root, { recursive: true });
});

test("discovery skips git-ignored folders and nested repositories; --include brings one back (issue #14)", () => {
  const { root, web } = app();
  execFileSync("git", ["init", "-q", root]);
  writeFileSync(join(root, ".gitignore"), "_scratch/\n");
  for (const dir of ["_scratch/copy/web", "data/editor"]) {
    mkdirSync(join(root, dir, "app"), { recursive: true });
    cpSync(join(web, "package.json"), join(root, dir, "package.json"));
  }
  mkdirSync(join(root, "data/editor/.git"));
  const r = auditProject(root);
  assert.deepEqual(r.apps.map((a) => a.cwd), [web]);
  assert.deepEqual(r.skipped, [{ dir: "_scratch", reason: "git-ignored" }, { dir: join("data", "editor"), reason: "nested-repo" }]);
  assert.equal(auditProject(root, { include: ["data/editor"] }).apps.length, 2);
  const out = execFileSync("node", [new URL("../../plugin/skills/semi-check/scripts/audit.mjs", import.meta.url).pathname, "--cwd", root, "--no-write"], { encoding: "utf8" });
  assert.match(out, /Bỏ qua repo con: `data\/editor`/);
  rmSync(root, { recursive: true });
});

test("tokens: --dry-run writes nothing, --theme overrides the audit, unknown theme stops (issue #11, #12)", () => {
  const { root, web } = app();
  writeFileSync(join(web, "app/page.tsx"), `export default function Page() {\n  return <main className="bg-white bg-slate-900 text-slate-300">x</main>;\n}\n`);
  const page = () => readFileSync(join(web, "app/page.tsx"), "utf8");
  const before = page();
  // One light and one dark class, nothing on the page: the script asks instead of guessing light.
  assert.throws(() => execFileSync("node", [FIX, "--cwd", root, "tokens"], { stdio: "pipe" }));
  assert.equal(page(), before);
  const dry = execFileSync("node", [FIX, "--cwd", root, "tokens", "--theme", "dark", "--dry-run"], { encoding: "utf8" });
  assert.match(dry, /\(thử, chưa ghi\)/);
  assert.equal(page(), before);
  execFileSync("node", [FIX, "--cwd", root, "tokens", "--theme", "dark"], { stdio: "pipe" });
  assert.match(page(), /className="bg-white bg-app text-body"/);
  rmSync(root, { recursive: true });
});

test("foundation: a config exported as a function, <html> in a comment (issue #13)", async () => {
  const { wireNextConfig, clearLegacyLook, readLookState, findHtmlTag } = await import("../../plugin/skills/semi-new-app/scripts/setup.mjs");
  const { web, root } = app();
  writeFileSync(
    join(web, "next.config.ts"),
    `import type { NextConfig } from "next";\nexport default function config(phase: string): NextConfig {\n  const base: NextConfig = {\n    images: { unoptimized: true },\n  };\n  return base;\n}\n`,
  );
  rmSync(join(web, "next.config.mjs"));
  assert.ok(wireNextConfig(web, false));
  assert.match(readFileSync(join(web, "next.config.ts"), "utf8"), /const base: NextConfig = \{\n {4}transpilePackages: \["@semi\/ui"\],\n {4}images/);
  writeFileSync(join(web, "next.config.ts"), `import cfg from "./base";\nexport default cfg;\n`);
  assert.equal(wireNextConfig(web, false), null);
  assert.equal(findHtmlTag(`// the <html> tag below\nconst s = "<html>";\n<html lang="vi">`).tag, '<html lang="vi">');
  writeFileSync(join(web, "app/layout.tsx"), `// ThemeScript goes in <head>, data-style="flat" on <html>\n` + LAYOUT.replace("<html ", '<html data-style="flat" '));
  assert.equal(readLookState(web).legacyStyle, "flat");
  assert.deepEqual(clearLegacyLook(web), ["app/layout.tsx"]);
  const layout = readFileSync(join(web, "app/layout.tsx"), "utf8");
  assert.match(layout, /^\/\/ ThemeScript goes in <head>, data-style="flat" on <html>\n/); // the comment stays
  assert.match(layout, /<html lang="vi"/);
  assert.equal(readLookState(web).legacyStyle, null);
  assert.deepEqual(clearLegacyLook(web), []); // twice: nothing left
  rmSync(root, { recursive: true });
});

test("#16: a file composing the @semi/ui component it is named like is not a duplicate; tool pages need no toolbar; content skips are listed", () => {
  const { root, web } = app();
  mkdirSync(join(web, "components"));
  mkdirSync(join(web, "app/tool"));
  writeFileSync(join(web, "components/Header.tsx"), `import { AppHeader, Button } from "@semi/ui";\nexport function Header() { return <AppHeader title="x" />; }\n`);
  writeFileSync(join(web, "components/Dialog.tsx"), `import { Button } from "@semi/ui";\nexport function Dialog() { return <div role="dialog"><Button>x</Button></div>; }\n`);
  writeFileSync(join(web, "components/Drawing.tsx"), `export const Drawing = () => <svg className="fill-white" />;\n`);
  writeFileSync(join(web, "app/tool/page.tsx"), `import { AppHeader } from "@semi/ui";\nexport default function S() { return <><AppHeader title="x" /><canvas />{[1].map((i) => <i key={i} />)}</>; }\n`);
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app", "components"], skip: { "no-literal-palette": { "components/Drawing.tsx": "illustration: device colours" } } }));
  const r = auditProject(root);
  const issues = r.apps[0].issues;
  const checks = issues.map((i) => `${i.check}:${i.file}`);
  assert.ok(!checks.includes("duplicates:components/Header.tsx"));
  assert.ok(checks.includes("duplicates:components/Dialog.tsx"), "imports Button, not Modal: still a copy");
  assert.ok(!checks.includes("subpage-toolbar:app/tool/page.tsx"));
  assert.ok(checks.includes("subpage-toolbar:app/page.tsx"));
  assert.ok(!issues.some((i) => i.file === "components/Drawing.tsx"), "no codemod or lint issue for a content file");
  assert.match(formatSummary(r), /Minh hoạ \/ màu dữ liệu: `components\/Drawing\.tsx` \(`no-literal-palette`\): illustration: device colours/);
  rmSync(root, { recursive: true });
});

test("semi-gate: wireLintGate puts semi-lint in lint and writes the CI workflow once; the audit then stays quiet", () => {
  const root = mkdtempSync(join(tmpdir(), "semi-gate-"));
  mkdirSync(join(root, ".git"));
  const web = join(root, "web");
  mkdirSync(join(web, "app"), { recursive: true });
  writeFileSync(join(web, "package.json"), JSON.stringify({ scripts: { lint: "eslint" } }));
  const first = wireLintGate(web);
  assert.ok(first.some((c) => /lint/.test(c)) && first.some((c) => /semi\.yml/.test(c)));
  const pkg = JSON.parse(readFileSync(join(web, "package.json"), "utf8"));
  assert.equal(pkg.scripts.lint, "semi-lint && eslint");
  const wf = readFileSync(join(root, ".github/workflows/semi.yml"), "utf8");
  assert.match(wf, /working-directory: web/);
  assert.match(wf, /npx semi-lint --ci/);
  assert.match(wf, /fetch-depth: 0/);
  assert.deepEqual(wireLintGate(web), [], "second run changes nothing");
  rmSync(root, { recursive: true });
});

test("#231 semi-gate: any workflow with a semi-lint --ci step is the gate; fix writes no second one and AGENTS.md names it", () => {
  const { root, web } = app();
  const flows = join(root, ".github", "workflows");
  const gateIssue = () => auditProject(root).apps[0].issues.find((i) => i.check === "semi-gate");
  const only = (file, yaml) => {
    rmSync(flows, { recursive: true });
    mkdirSync(flows, { recursive: true });
    writeFileSync(join(flows, file), yaml);
  };
  const job = (steps) => `name: CI\non: pull_request\njobs:\n  web:\n    runs-on: ubuntu-latest\n    defaults:\n      run:\n        working-directory: web\n    steps:\n${steps}`;
  mkdirSync(join(root, ".git"));
  const pkgPath = join(web, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  Object.assign(pkg.scripts, { "semi:lint": "semi-lint", "semi:ci": "tsc --noEmit && semi-lint --ci", check: "npm run semi:ci && vitest", both: "semi-lint && eslint ." });
  writeFileSync(pkgPath, JSON.stringify(pkg));
  writeFileSync(join(root, "package.json"), JSON.stringify({ private: true, scripts: { "semi:ci": "npm --prefix web run semi:ci" } }));

  const yes = {
    "npx": "      - run: npx semi-lint --ci\n      - run: npx tsc --noEmit\n",
    "named step with env and a comment": "      - name: Semi\n        env:\n          SEMI_LINT_BASE: origin/main\n        run: npx semi-lint --ci # the gate\n",
    "block": "      - working-directory: .\n        run: |\n          cd web\n          SEMI_LINT_BASE=origin/main npx semi-lint --ci\n",
    "line continuation": "      - run: |\n          npx semi-lint \\\n            --ci\n",
    "chained, quoted": '      - run: "cd ../web && npx tsc --noEmit && npx semi-lint --json --ci"\n',
    "pnpm exec": "      - run: pnpm --filter web exec semi-lint --ci\n",
    "node file": "      - run: node node_modules/@semi/ui/lint/semi-lint.mjs --ci\n",
    "npm script with -- --ci": "      - run: npm run semi:lint -- --ci\n",
    "pnpm script with --ci": "      - run: pnpm semi:lint --ci\n",
    "wrapping script": "      - run: npm run semi:ci\n",
    "script of a script": "      - run: npm --prefix ../web run check\n",
    "then on one line": "      - run: if [ -f semi-lint.json ]; then npx semi-lint --ci; fi\n",
    "do on one line": "      - run: for i in 1; do npx semi-lint --ci; done\n",
    "subshell": "      - run: (cd ../web && npx semi-lint --ci)\n",
    "group": "      - run: { npx tsc --noEmit; npx semi-lint --ci; }\n".replace("run: {", "run: |\n          {"),
    "# inside quotes": `      - run: echo "step # 1" && npx semi-lint --ci\n`,
    "# inside quotes, block": `      - run: |\n          echo 'a # b'; npx semi-lint --ci # gate\n`,
    "templated folder": "      - working-directory: ${{ matrix.app }}\n        run: npx semi-lint --ci\n",
    "task runner": "      - run: npx turbo run semi:ci\n",
  };
  for (const [name, steps] of Object.entries(yes)) {
    only("ci.yml", job(steps));
    assert.equal(gateIssue(), undefined, name);
  }
  only("web.yaml", job(yes.npx).replaceAll("\n", "\r\n"));
  assert.equal(gateIssue(), undefined, ".yaml, CRLF");

  const no = {
    "no --ci": "      - run: npx semi-lint\n",
    "commented out": "      # - run: npx semi-lint --ci\n      - run: npm test\n",
    "a shell comment": "      - run: |\n          # npx semi-lint --ci\n          npm test\n",
    "only named": "      - name: npx semi-lint --ci\n        run: npm test\n",
    "only printed": '      - run: echo "npx semi-lint --ci"\n',
    "npm keeps --ci for itself": "      - run: npm run semi:lint --ci\n",
    "--ci goes to the last command": "      - run: npm run both -- --ci\n",
    "the failure is swallowed": "      - run: npx semi-lint --ci || true\n",
    "continue-on-error": "      - name: Semi\n        continue-on-error: true\n        run: npx semi-lint --ci\n",
    "a group allowed to fail": "      - run: (npx semi-lint --ci) || true\n",
    "in a comment after a separator": "      - run: |\n          npm test # then; npx semi-lint --ci\n",
    "in a quoted string": `      - run: echo "run; npx semi-lint --ci "\n`,
    "flow style (not read)": "      - { run: npx semi-lint --ci }\n",
    "make (not read)": "      - run: make semi\n",
    "another folder": "      - working-directory: admin\n        run: npx semi-lint --ci\n",
    "a subshell's cd ends with it, then another folder": "      - working-directory: admin\n        run: |\n          (cd ../web && npm test)\n          npx semi-lint --ci\n",
    "if: false": "      - run: npx semi-lint --ci\n        if: false\n",
    "--ci of another command": "      - run: npx semi-lint && npx vitest --ci\n",
  };
  for (const [name, steps] of Object.entries(no)) {
    only("ci.yml", job(steps));
    assert.match(gateIssue()?.what ?? "", /semi-lint --ci.*\.github\/workflows\/\*\.yml/, name);
  }

  for (const key of ["if: false", "continue-on-error: true"])
    for (const yaml of [job(yes.npx).replace("    steps:", `    ${key}\n    steps:`), `${job(yes.npx)}    ${key}\n`]) {
      only("ci.yml", yaml);
      assert.ok(gateIssue(), `job-level ${key}`);
    }
  only("ci.yml", `${job(yes.npx)}  deploy:\n    if: false\n    steps:\n      - run: ls\n`);
  assert.equal(gateIssue(), undefined, "another job is off");

  // Found: wireLintGate writes no semi.yml, and each refresh of the rules block names the workflow.
  only("ci.yml", job(yes.npx));
  assert.deepEqual(wireLintGate(web), []);
  assert.ok(!existsSync(join(flows, "semi.yml")));
  for (const dir of [web, root]) {
    wireAgentsMd(dir, "1.5.0", [web]);
    wireAgentsMd(dir, "1.5.0", [web]);
    const rules = readFileSync(join(dir, "AGENTS.md"), "utf8");
    assert.match(rules, /CI runs `semi-lint --ci` and `tsc` \(`\.github\/workflows\/ci\.yml`\)/);
    assert.ok(!rules.includes("semi.yml"));
  }
  // A semi.yml of the app's own without the step is reported, never overwritten.
  only("semi.yml", "name: Semi\n");
  assert.match(wireLintGate(web).join(), /semi\.yml/);
  assert.equal(readFileSync(join(flows, "semi.yml"), "utf8"), "name: Semi\n");
  // None: semi.yml is written, and is what the block names.
  rmSync(flows, { recursive: true });
  wireAgentsMd(web, "1.5.0");
  assert.match(readFileSync(join(web, "AGENTS.md"), "utf8"), /workflows\/semi\.yml/);
  assert.ok(wireLintGate(web).some((c) => /semi\.yml/.test(c)));
  assert.equal(gateIssue(), undefined);
  rmSync(root, { recursive: true });
});

test("#231 sibling apps: a step counts for the app in its folder; the other gets its own workflow and AGENTS.md names both", () => {
  const { root, web } = app();
  mkdirSync(join(root, ".git"));
  const flows = join(root, ".github", "workflows");
  const admin = join(root, "apps", "admin");
  mkdirSync(admin, { recursive: true });
  const scripts = { lint: "semi-lint", "semi:lint": "semi-lint", "semi:ci": "semi-lint --ci" };
  for (const [dir, name] of [[web, "web"], [admin, "@x/admin"]]) writeFileSync(join(dir, "package.json"), JSON.stringify({ name, scripts }));
  const ci = (yaml) => {
    rmSync(flows, { recursive: true, force: true });
    mkdirSync(flows, { recursive: true });
    writeFileSync(join(flows, "ci.yml"), yaml);
    return [findSemiGate(web), findSemiGate(admin)].map(Boolean);
  };
  const job = (extra, steps, top = "") => `on: push\n${top}jobs:\n  a:\n${extra}    steps:\n${steps}`;
  const step = "      - run: npx semi-lint --ci\n";
  const onlyWeb = {
    "step": job("", "      - run: npx semi-lint --ci\n        working-directory: ./web/\n"),
    "job": job("    defaults:\n      run:\n        working-directory: web\n", step),
    "job, flow": job("    defaults: { run: { working-directory: web } }\n", step),
    "workflow": job("", step, 'defaults:\n  run:\n    working-directory: "web"\n'),
    "step wins over job": job("    defaults:\n      run:\n        working-directory: apps/admin\n", "      - working-directory: web\n        run: npx semi-lint --ci\n"),
    "cd": job("", "      - run: cd web && npx semi-lint --ci\n"),
    "script in the folder": job("", "      - run: npm run semi:ci\n        working-directory: web\n"),
    "--prefix": job("", "      - run: npm --prefix web run semi:ci\n"),
    "filter": job("", "      - run: pnpm --filter web run semi:ci\n"),
    "npm -w": job("", "      - run: npm run semi:ci -w web\n"),
  };
  for (const [name, yaml] of Object.entries(onlyWeb)) assert.deepEqual(ci(yaml), [true, false], name);
  assert.deepEqual(ci(job("", "      - run: pnpm -F @x/admin run semi:ci\n")), [false, true], "package name");
  assert.deepEqual(ci(job("", "      - run: cd apps && npx semi-lint --ci\n")), [false, true], "a parent folder");
  for (const steps of [step, "      - run: cd $APP && npx semi-lint --ci\n", "      - run: npx turbo run semi:ci\n"]) assert.deepEqual(ci(job("", steps)), [true, true], steps);

  ci(onlyWeb.step);
  const block = () => {
    wireAgentsMd(root, "1.5.0", [web, admin]);
    const one = readFileSync(join(root, "AGENTS.md"), "utf8");
    wireAgentsMd(root, "1.5.0", [admin, web]);
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), one, "stable");
    return one;
  };
  assert.ok(block().includes("(`.github/workflows/semi.yml` (apps/admin), `.github/workflows/ci.yml` (web))"));
  assert.deepEqual(wireLintGate(web), []);
  assert.ok(wireLintGate(admin).some((c) => c.endsWith("semi.yml")));
  assert.match(readFileSync(join(flows, "semi.yml"), "utf8"), /working-directory: apps\/admin/);
  assert.deepEqual([findSemiGate(web), findSemiGate(admin)], [".github/workflows/ci.yml", ".github/workflows/semi.yml"]);
  assert.deepEqual(wireLintGate(admin), []);
  ci(step.replace(/^/, "on: push\njobs:\n  a:\n    steps:\n"));
  assert.ok(block().includes("(`.github/workflows/ci.yml`)"), "one for all");
  // semi.yml already gates a sibling: this app gets a file next to it
  rmSync(flows, { recursive: true });
  wireLintGate(web);
  assert.ok(wireLintGate(admin).some((c) => c.endsWith("semi-apps-admin.yml")));
  assert.equal(findSemiGate(admin), ".github/workflows/semi-apps-admin.yml");
  assert.deepEqual(wireLintGate(admin), []);
  rmSync(root, { recursive: true });
});

test("#231 fix.mjs foundation keeps the app's own CI gate: no semi.yml, AGENTS.md names ci.yml", () => {
  const { root, web } = app();
  mkdirSync(join(root, ".git"));
  const flows = join(root, ".github", "workflows");
  rmSync(join(flows, "semi.yml"));
  writeFileSync(join(flows, "ci.yml"), "jobs:\n  web:\n    steps:\n      - run: npx semi-lint --ci\n");
  try {
    execFileSync("node", [FIX, "--cwd", root, "foundation"], { encoding: "utf8", stdio: "pipe" });
  } catch {} // the layout step stays by hand
  assert.ok(!existsSync(join(flows, "semi.yml")));
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /workflows\/ci\.yml/);
  rmSync(root, { recursive: true });
});

test("#145 audit detects 0.x brand.json schema, sales-hub-style semi-pending stand-ins, and counts StickyContextBar pages (#139)", () => {
  const { root, web } = app();
  // 0.x brand.json with removed keys (styles, neutral) → brand-schema issue
  const kit = join(web, "node_modules", "@old", "brand");
  mkdirSync(join(kit, "dist"), { recursive: true });
  writeFileSync(join(kit, "package.json"), JSON.stringify({ name: "@old/brand", version: "0.5.0" }));
  const oldBrand = { name: "Old", package: "@old/brand", primary: "#00AE42", neutral: "tinted", styles: ["flat"], fonts: { sans: "Inter" } };
  writeFileSync(join(kit, "brand.json"), JSON.stringify(oldBrand));
  writeFileSync(join(kit, "dist/brand.json"), JSON.stringify(oldBrand));
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], brand: "@old/brand" }));

  // Sales-hub-style stand-ins: semi-pending-*.css, app/components/semi-pending/*, and TODO(semi-pending) in globals.css
  mkdirSync(join(web, "app/components/semi-pending"), { recursive: true });
  writeFileSync(join(web, "app/semi-pending-neutral.css"), `:root {}\n`);
  writeFileSync(join(web, "app/components/semi-pending/PillTabs.tsx"), `export function PillTabs() { return <div />; }\n`);
  writeFileSync(join(web, "app/globals.css"), `@import "tailwindcss";\n@import "@semi/ui/tokens.css";\n/* TODO(semi-pending): remove after 1.0 */\n`);

  // StickyContextBar page counted in toolbarPagesCount and question text (#139)
  mkdirSync(join(web, "app/orders"), { recursive: true });
  writeFileSync(
    join(web, "app/orders/page.tsx"),
    `import { PageTitle, StickyContextBar } from "@semi/ui";\nexport default function Orders() { return <><PageTitle title="Đơn" /><StickyContextBar /></>; }\n`,
  );

  const report = auditProject(root);
  const a = report.apps[0];
  const schemaIssue = a.issues.find((i) => i.check === "brand-schema");
  assert.ok(schemaIssue, "reports brand-schema for 0.x brand.json");
  assert.match(schemaIssue.what, /neutral.*styles/);

  const pendingIssues = a.issues.filter((i) => i.check === "semi-pending");
  assert.equal(pendingIssues.length, 3, "detects css, component, and TODO(semi-pending) stand-ins");
  assert.ok(pendingIssues.every((i) => /MIGRATION-1\.0\.md/.test(i.fix)));
  assert.equal(a.standIns.length, 3);
  assert.match(formatSummary(report), /stand-in tạm \(docs\/MIGRATION-1\.0\.md\)/);

  // The question counts list pages only, the same ones the subpage-toolbar issues name (#285): app/page.tsx is a list
  // without a toolbar; app/orders/page.tsx has a StickyContextBar and no list, so it is not a list page.
  assert.equal(a.structure.toolbarPagesCount, 0);
  assert.equal(a.structure.listPagesCount, 1);
  assert.equal(a.structure.pageFileCount, 2);
  assert.match(a.questions.find((q) => q.id === "page-headers-and-wrappers").question, /1\/1 list pages without SubpageToolbar \/ StickyContextBar/);

  // Two pages without a list do not count; a list page with a StickyContextBar counts as covered.
  mkdirSync(join(web, "app/reports"), { recursive: true });
  writeFileSync(join(web, "app/reports/page.tsx"), `export default function R() { return <main>Reports</main>; }\n`);
  mkdirSync(join(web, "app/settings"), { recursive: true });
  writeFileSync(join(web, "app/settings/page.tsx"), `export default function S() { return <main>Settings</main>; }\n`);
  writeFileSync(
    join(web, "app/orders/page.tsx"),
    `import { PageTitle, StickyContextBar } from "@semi/ui";\nexport default function Orders({ rows }) { return <><PageTitle title="Đơn" /><StickyContextBar /><ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul></>; }\n`,
  );
  const a2 = auditProject(root).apps[0];
  assert.equal(a2.structure.toolbarPagesCount, 1);
  const structQ = a2.questions.find((q) => q.id === "page-headers-and-wrappers");
  assert.match(structQ.question, /1\/2 list pages without SubpageToolbar \/ StickyContextBar/);
  assert.deepEqual(a2.issues.filter((i) => i.check === "subpage-toolbar").map((i) => i.file), ["app/page.tsx"], "the question and the issues agree");
  // an allowed page leaves both the issues and the question's counts (#341)
  const pg = readFileSync(join(web, "app/page.tsx"), "utf8");
  writeFileSync(join(web, "app/page.tsx"), `// semi-check-allow subpage-toolbar: a single-page tool\n${pg}`);
  const a3 = auditProject(root).apps[0];
  assert.deepEqual(a3.issues.filter((i) => i.check === "subpage-toolbar").map((i) => i.file), [], "the allowed page is no issue");
  assert.ok(a3.kept.some((k) => k.allow && k.file === "app/page.tsx"));
  const q3 = a3.questions.find((q) => q.id === "page-headers-and-wrappers");
  assert.ok(!q3 || /(?:^|[^\d])0\/(?:0|1) list pages|\b0\/\d+ list pages/.test(q3.question) || !/ 1\/\d+ list pages/.test(q3.question), "and not in the question's counts");

  rmSync(root, { recursive: true });
});

// ---- #285: the false clean (page resolution, one verdict, lint warnings, honest summary) ----
const AUDIT = new URL("../../plugin/skills/semi-check/scripts/audit.mjs", import.meta.url).pathname;

/** An app with nothing left to fix, so each test adds only the files it is about. scan: app only (views live outside). */
function cleanApp() {
  const { root, web } = app();
  rmSync(join(web, "app/page.tsx"));
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"] }));
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { AppShell } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider><AppShell>").replace("</body>", "</AppShell></ThemeProvider></body>"));
  writeFileSync(join(web, "app/loading.tsx"), `import { PageSkeleton } from "@semi/ui";\nexport default function Loading() { return <PageSkeleton shape="list" inShell />; }\n`);
  // an installable app (DESIGN_SYSTEM.md §2c): its manifest, so semi-lint's no-manifest has nothing to say
  writeFileSync(join(web, "app/manifest.ts"), `import { appManifest } from "@semi/ui";\nexport default function manifest() { return appManifest({ name: "Acme" }); }\n`);
  writeFileSync(join(web, "app/error.tsx"), `"use client";\nimport { ErrorState } from "@semi/ui";\nexport default function Err({ reset }) { return <ErrorState headingLevel={1} onRetry={reset} />; }\n`);
  writeFileSync(join(web, "app/not-found.tsx"), `import { NotFound } from "@semi/ui";\nexport default function NF() { return <NotFound />; }\n`);
  writeFileSync(join(web, "AGENTS.md"), "<!-- semi-design-system:start -->\n# Semi\n<!-- semi-design-system:end -->\n");
  writeFileSync(join(web, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(web, "tsconfig.json"), `{\n  // comment\n  "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./*"] }, },\n}\n`);
  return { root, web };
}
const put = (dir, file, src) => {
  mkdirSync(join(dir, file, ".."), { recursive: true });
  writeFileSync(join(dir, file), src);
};
const toolbarIssues = (root) => auditProject(root).apps[0].issues.filter((i) => i.check === "subpage-toolbar");
const VIEW_LIST = `import { DataTable } from "@semi/ui";\nexport function OrdersView({ rows }) {\n  return <DataTable label="Đơn" rows={rows} columns={[]} />;\n}\n`;

test("#285 the clean fixture is clean, and a clean static audit says what it did not check", () => {
  const { root } = cleanApp();
  const r = auditProject(root);
  assert.deepEqual(r.apps[0].issues, []);
  const out = formatSummary(r);
  assert.match(out, /Kiểm tra tĩnh: 0 vấn đề\. Chưa kiểm: rà màn hình \(4b\), mật độ \(5\), tiếp cận \(6\)/);
  assert.doesNotMatch(out, /Không có vấn đề|✅ xong/);
  assert.match(out, /không có page\.tsx/, "an app without page.tsx says the structure was not judged");
  rmSync(root, { recursive: true });
});

test("#285 a page that renders a view (tsconfig path, outside scan) is judged on the view: file stays the page, where is the view", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", `import { PageTitle } from "@semi/ui";\nimport { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <><PageTitle title="Đơn" /><OrdersView rows={[]} /></>; }\n`);
  put(web, "components/OrdersView.tsx", VIEW_LIST);
  const [issue, ...rest] = toolbarIssues(root);
  assert.equal(rest.length, 0);
  assert.equal(issue.file, "app/orders/page.tsx");
  assert.equal(issue.where, "components/OrdersView.tsx:3", "a DataTable with rows= is a list without any .map(");
  assert.equal(issue.warnOnly, true, "1.6.0 did not see it: reported, not in the --ci exit code");
  const a = auditProject(root).apps[0];
  assert.equal(a.structure.listInViewCount, 1);
  assert.match(formatDetails(auditProject(root)), /`app\/orders\/page\.tsx` \(ở `components\/OrdersView\.tsx:3`\) \*\(mới, chưa tính --ci\)\*/);
  // keep by the page path still matches
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { "subpage-toolbar": ["app/orders/"] } }));
  assert.equal(toolbarIssues(root).length, 0);
  assert.ok(auditProject(root).apps[0].kept.some((k) => k.check === "subpage-toolbar" && k.file === "app/orders/page.tsx"));
  rmSync(root, { recursive: true });
});

test("#285 a fully compliant view, a canvas tool page, a login grid and a form with a shared mapped component stay clean", () => {
  const { root, web } = cleanApp();
  // compliant: the view has the StickyContextBar + DetailOverlay (?open=) next to its list
  put(web, "app/orders/page.tsx", `import { OrdersView } from "../../components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(
    web,
    "components/OrdersView.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function OrdersView({ rows }) {\n  const [open, setOpen] = useDetailParam();\n  return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Đơn" /></>;\n}\n`,
  );
  // tool page: AppHeader + canvas in the view, whatever it maps
  put(web, "app/editor/page.tsx", `import CanvasEditor from "@/components/CanvasEditor";\nexport default function P() { return <CanvasEditor />; }\n`);
  put(web, "components/CanvasEditor.tsx", `import { AppHeader } from "@semi/ui";\nexport default function CanvasEditor({ parts = [] }) { return <><AppHeader title="x" /><canvas /><ul>{parts.map((p) => <li key={p}>{p}</li>)}</ul></>; }\n`);
  // login: a centring grid (not a card grid) around the sign-in providers
  // (in a view: the same markup in page.tsx is a 1.6.0 finding, which stays; see the "1.6.0 floor" test)
  put(web, "app/login/page.tsx", `import Login from "@/components/Login";\nexport default function P() { return <Login />; }\n`);
  put(web, "components/Login.tsx", `export default function L({ providers = [] }) { return <div className="grid min-h-dvh place-items-center">{providers.map((p) => <ProviderCard key={p} />)}<form /></div>; }\n`);
  // forms that import a shared menu with a mapped <ul> (6 of the 11 pages reach it): the menu does not make them list pages
  put(web, "components/UserMenu.tsx", `export function UserMenu({ links = [] }) { return <ul>{links.map((l) => <li key={l}>{l}</li>)}</ul>; }\n`);
  for (const f of ["profile", "settings", "billing", "team", "help", "faq"]) put(web, `app/${f}/page.tsx`, `import { UserMenu } from "@/components/UserMenu";\nexport default function F() { return <><UserMenu /><form /></>; }\n`);
  // a detail route: the table of its lines is part of the record (§4d), with MinimalHeader (#304)
  put(web, "app/orders/[id]/page.tsx", `import { DataTable, MinimalHeader } from "@semi/ui";\nexport default function D({ lines = [] }) { return <><MinimalHeader title="Đơn" backHref="/orders" /><DataTable label="Dòng" rows={lines} columns={[]} /></>; }\n`);
  // a form whose .map( builds data, with list items elsewhere in the file
  put(web, "app/tasks/new/page.tsx", `import N from "@/components/NewTask";\nexport default function P() { return <N />; }\n`);
  put(web, "components/NewTask.tsx", `export default function N({ text = "" }) {\n  const words = text.split(",").map((x) => x.trim());\n  const opts = words.map((w) => ({ key: w }));\n  return <form><ul><li>{words.length}</li></ul></form>;\n}\n`);
  const a = auditProject(root).apps[0];
  assert.deepEqual(a.issues, [], a.issues.map((i) => `${i.check}:${i.file}`).join());
  assert.equal(a.structure.listPagesCount, 1, "only the orders page is a list page");
  rmSync(root, { recursive: true });
});

test("#285 the route's layout belongs to the page: a toolbar in [id]/layout.tsx counts; a nav in a layout makes no list page", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/[id]/lines/page.tsx", `export default function P({ lines = [] }) { return <table><tbody>{lines.map((l) => <tr key={l} />)}</tbody></table>; }\n`);
  put(web, "app/orders/[id]/layout.tsx", `import { StickyContextBar } from "@semi/ui";\nexport default function L({ children }) { return <><StickyContextBar />{children}</>; }\n`);
  put(web, "app/about/page.tsx", `export default function A() { return <p>x</p>; }\n`);
  put(web, "app/about/layout.tsx", `import { Nav } from "@/components/Nav";\nexport default function L({ children }) { return <><Nav />{children}</>; }\n`);
  put(web, "components/Nav.tsx", `export function Nav({ items = [] }) { return <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>; }\n`);
  assert.deepEqual(toolbarIssues(root), []);
  rmSync(join(web, "app/orders/[id]/layout.tsx"));
  assert.deepEqual(toolbarIssues(root).map((i) => i.file), ["app/orders/[id]/lines/page.tsx"]);
  rmSync(root, { recursive: true });
});

test("#285 resolver: import cycle, barrels with export * (no depth), default re-export, lazy() registry, tsconfig extends", () => {
  const { root, web } = cleanApp();
  // tsconfig extends a base that holds the paths (with comments and trailing commas)
  writeFileSync(join(web, "tsconfig.base.json"), `{\n  /* base */\n  "compilerOptions": { "baseUrl": ".", "paths": { "~/*": ["./src/*"], }, },\n}\n`);
  writeFileSync(join(web, "tsconfig.json"), `{ "extends": "./tsconfig.base.json", "compilerOptions": { "strict": true } }\n`);
  // page → (barrel) → View (1) → (barrel) → Table (2) → Rows (3): the list sits at depth 3 behind two barrels
  put(web, "app/a/page.tsx", `import { AView } from "~/views";\nexport default function P() { return <AView />; }\n`);
  put(web, "src/views/index.ts", `export * from "./AView";\nexport { default as BView } from "./BView";\n`);
  put(web, "src/views/AView.tsx", `import { ATable } from "~/parts";\nexport function AView() { return <ATable />; }\n`);
  put(web, "src/parts/index.ts", `export * from "./ATable";\n`);
  put(web, "src/parts/ATable.tsx", `import { Rows } from "./Rows";\nexport function ATable() { return <Rows />; }\n`);
  put(web, "src/parts/Rows.tsx", `import { ATable } from "./ATable";\nexport function Rows({ rows = [] }) {\n  return <ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul>;\n}\nexport const again = ATable;\n`);
  // Semi's ItemGroup of Items is a list too
  put(web, "app/e/page.tsx", `import { ItemGroup, Item } from "@semi/ui";\nexport default function P({ projects = [] }) {\n  return <ItemGroup label="Dự án">{projects.map((p) => (\n    <Item key={p} title={p} />))}</ItemGroup>;\n}\n`);
  // default re-export through the barrel
  put(web, "app/b/page.tsx", `import { BView } from "~/views";\nexport default function P() { return <BView />; }\n`);
  put(web, "src/views/BView.tsx", `export default function BView({ rows = [] }) {\n  return <DataTable rows={rows} columns={[]} />;\n}\n`);
  // a lazy() registry of screens, and one screen mounted by a computed path
  put(web, "app/c/page.tsx", `import { lazy } from "react";\nconst SCREENS = { list: lazy(() => import("../../src/screens/CList")) };\nexport default function P({ id }) { const S = SCREENS[id]; return <S />; }\n`);
  put(web, "src/screens/CList.tsx", `export default function CList({ rows = [] }) {\n  return <div className="grid grid-cols-3">{rows.map((r) => <ProductCard key={r} />)}</div>;\n}\n`);
  put(web, "app/d/page.tsx", `export default function P({ name }) { const S = import(\`../../src/screens/\${name}\`); return null; }\n`);
  const a = auditProject(root).apps[0];
  const where = Object.fromEntries(a.issues.filter((i) => i.check === "subpage-toolbar").map((i) => [i.file, i.where]));
  assert.deepEqual(where, { "app/a/page.tsx": "src/parts/Rows.tsx:3", "app/b/page.tsx": "src/views/BView.tsx:2", "app/c/page.tsx": "src/screens/CList.tsx:2", "app/e/page.tsx": "app/e/page.tsx:3" });
  assert.match(a.structure.limits.join(), /import\(\) tính lúc chạy \(app\/d\/page\.tsx/);
  assert.match(formatSummary(auditProject(root)), /Audit không đọc được: .*import\(\) tính lúc chạy/);
  rmSync(root, { recursive: true });
});

test("#285 depth stops at 3 real hops", () => {
  const { root, web } = cleanApp();
  put(web, "app/a/page.tsx", `import { V1 } from "@/c/V1";\nexport default function P() { return <V1 />; }\n`);
  for (const [n, next] of [[1, 2], [2, 3], [3, 4]]) put(web, `c/V${n}.tsx`, `import { V${next} } from "./V${next}";\nexport function V${n}() { return <V${next} />; }\n`);
  put(web, "c/V4.tsx", `export function V4({ rows = [] }) { return <ul>{rows.map((r) => <li key={r} />)}</ul>; }\n`);
  assert.deepEqual(toolbarIssues(root), [], "the list at depth 4 is not read");
  writeFileSync(join(web, "c/V3.tsx"), `export function V3({ rows = [] }) { return <ul>{rows.map((r) => <li key={r} />)}</ul>; }\n`);
  assert.equal(toolbarIssues(root)[0]?.where, "c/V3.tsx:1");
  rmSync(root, { recursive: true });
});

test("#285 semi-lint warnings are listed in semi-check.md, are not issues and keep the file", () => {
  const { root, web } = cleanApp();
  put(web, "app/page.tsx", `export default function P() {\n  return <h1 className="font-semibold">T</h1>;\n}\n`);
  const r = auditProject(root);
  assert.deepEqual(r.apps[0].issues, []);
  assert.equal(totals(r).warnings, 1);
  assert.match(formatSummary(r), /Cảnh báo semi-lint: 1 \(không tính là vấn đề/);
  const path = writeAuditFile(r, root);
  assert.ok(path, "warnings keep semi-check.md");
  assert.match(readFileSync(path, "utf8"), /### Cảnh báo semi-lint \(1, không tính là vấn đề\)[\s\S]*- `heading-weight` ×1 trong 1 file: `app\/page\.tsx:2`/);
  assert.match(readFileSync(path, "utf8"), /Kiểm tra tĩnh: 0 vấn đề/);
  rmSync(root, { recursive: true });
});

test("#285 --ci and --verify: findings new in 1.x do not fail, an existing finding does", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", `import { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(web, "components/OrdersView.tsx", VIEW_LIST);
  put(web, "node_modules/@semi/ui/package.json", JSON.stringify({ name: "@semi/ui", version: "1.0.0" }));
  const a = auditProject(root).apps[0];
  assert.deepEqual(a.issues.map((i) => `${i.check}:${Boolean(i.warnOnly)}`).sort(), ["semi-version:true", "subpage-toolbar:true"]);
  assert.match(a.issues.find((i) => i.check === "semi-version").fix, /\/semi-sync/);
  const run = (args) => {
    try {
      execFileSync("node", args, { stdio: "pipe" });
      return 0;
    } catch (e) {
      return e.status;
    }
  };
  assert.equal(run([AUDIT, "--cwd", root, "--ci"]), 0, "only new findings: --ci passes");
  assert.equal(run([FIX, "--cwd", root, "--verify"]), 0, "only new findings: --verify passes");
  assert.ok(existsSync(join(root, "semi-check.md")), "and they are still written down");
  // the same list in page.tsx itself: 1.6.0 saw it, so it keeps failing --ci
  put(web, "app/orders/page.tsx", `export default function P({ rows = [] }) { return <ul>{rows.map((r) => <li key={r} />)}</ul>; }\n`);
  assert.equal(auditProject(root).apps[0].issues.find((i) => i.check === "subpage-toolbar").warnOnly, undefined);
  assert.equal(run([AUDIT, "--cwd", root, "--ci"]), 1);
  assert.equal(run([FIX, "--cwd", root, "--verify"]), 1);
  // an up-to-date @semi/ui is no finding
  put(web, "node_modules/@semi/ui/package.json", JSON.stringify({ name: "@semi/ui", version: "99.0.0" }));
  assert.ok(!auditProject(root).apps[0].issues.some((i) => i.check === "semi-version"));
  rmSync(root, { recursive: true });
});

test("#285 semi-check.md goes stale when a view outside the scan dirs changes", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", `import { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(web, "components/OrdersView.tsx", VIEW_LIST);
  writeAuditFile(auditProject(root), root);
  assert.equal(auditFileState(root).fresh, true);
  writeFileSync(join(web, "components/OrdersView.tsx"), VIEW_LIST + "// edit\n");
  assert.equal(auditFileState(root).fresh, false);
  rmSync(root, { recursive: true });
});

test("#285 what the audit cannot read is said: .jsx pages and a pages/ folder", () => {
  const { root, web } = cleanApp();
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app", "pages"] }));
  put(web, "app/x/page.jsx", `export default function P() { return <p>x</p>; }\n`);
  put(web, "pages/index.tsx", `export default function P() { return <p>x</p>; }\n`);
  const limits = auditProject(root).apps[0].structure.limits.join(" | ");
  assert.match(limits, /1 trang \.jsx \/ \.js/);
  assert.match(limits, /thư mục pages\//);
  rmSync(root, { recursive: true });
});

// ---- #285 review round: the 1.6.0 verdict is a floor, shared files, nav, warnings-only exit, staleness ----
const exitOf = (args) => {
  try {
    execFileSync("node", args, { stdio: "pipe" });
    return 0;
  } catch (e) {
    return e.status;
  }
};
const byFile = (root) => Object.fromEntries(toolbarIssues(root).map((i) => [i.file, Boolean(i.warnOnly)]));
const MAPPED_UL = (name) => `export function ${name}({ rows = [] }) {\n  return <ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul>;\n}\n`;

test("#285 1.6.0 floor: a [category] list route, a detail page.tsx with its own map, a root layout viewport, a toolbar in a dialog keep their blocking finding", () => {
  const { root, web } = cleanApp();
  // root layout: AppHeader + Next's `export const viewport` is no tool page
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { AppHeader, ThemeProvider } from "@semi/ui";\nexport const viewport = { themeColor: "#fff" };\n` + LAYOUT.replace("<body>", "<body><ThemeProvider><AppHeader title=\"x\" />").replace("</body>", "</ThemeProvider></body>"));
  // a list route under a parameter with no parent page (no app/shop/page.tsx): 1.6.0 flagged it
  put(web, "app/shop/[category]/page.tsx", `export default function P({ items = [] }) { return <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>; }\n`);
  // a detail route under a list page whose page.tsx maps its lines itself: 1.6.0 flagged it, it stays
  put(web, "app/orders/page.tsx", `import { StickyContextBar } from "@semi/ui";\nexport default function P() { return <StickyContextBar />; }\n`);
  put(web, "app/orders/[id]/page.tsx", `export default function D({ lines = [] }) { return <table><tbody>{lines.map((l) => <tr key={l} />)}</tbody></table>; }\n`);
  // a detail route whose lines sit in a view: a new finding, skipped (decision a)
  put(web, "app/orders/[id]/edit/page.tsx", `export default function E() { return <form />; }\n`);
  put(web, "app/invoices/page.tsx", `import { StickyContextBar } from "@semi/ui";\nexport default function P() { return <StickyContextBar />; }\n`);
  put(web, "app/invoices/[id]/page.tsx", `import { Lines } from "@/components/Lines";\nexport default function D() { return <Lines />; }\n`);
  put(web, "components/Lines.tsx", MAPPED_UL("Lines"));
  // a parameter route with no parent page whose list sits in a view: a list route, a new finding (decision a)
  put(web, "app/catalog/[slug]/page.tsx", `import { Products } from "@/components/Products";\nexport default function P() { return <Products />; }\n`);
  put(web, "components/Products.tsx", MAPPED_UL("Products"));
  // a list page.tsx that renders a dialog importing SubpageToolbar: 1.6.0 flagged it
  put(web, "app/tasks/page.tsx", `import { FilterDialog } from "@/components/FilterDialog";\nexport default function P({ rows = [] }) { return <><FilterDialog /><ul>{rows.map((r) => <li key={r} />)}</ul></>; }\n`);
  put(web, "components/FilterDialog.tsx", `import { Modal, SubpageToolbar } from "@semi/ui";\nexport function FilterDialog() { return <Modal><SubpageToolbar /></Modal>; }\n`);
  // a view list under the AppHeader + viewport root layout: a new finding, not hidden as a tool page
  put(web, "app/people/page.tsx", `import { People } from "@/components/People";\nexport default function P() { return <People />; }\n`);
  put(web, "components/People.tsx", MAPPED_UL("People"));
  assert.deepEqual(byFile(root), {
    "app/shop/[category]/page.tsx": false,
    "app/catalog/[slug]/page.tsx": true,
    "app/orders/[id]/page.tsx": false,
    "app/tasks/page.tsx": false,
    "app/people/page.tsx": true,
  });
  // the page's own layout clears a 1.6.0 finding
  put(web, "app/tasks/layout.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport default function L({ children }) { return <><SubpageToolbar />{children}</>; }\n`);
  assert.equal(byFile(root)["app/tasks/page.tsx"], undefined);
  // a real tool file (AppHeader + canvas in one file) still exempts a new finding
  writeFileSync(join(web, "components/People.tsx"), `import { AppHeader } from "@semi/ui";\n` + MAPPED_UL("People").replace("return <ul>", "return <><AppHeader title=\"x\" /><canvas /><ul>").replace("</ul>;", "</ul></>;"));
  assert.equal(byFile(root)["app/people/page.tsx"], undefined);
  // a tool page: its header component (AppHeader) and a <Viewport3D> in the page, a list in a modal it renders
  put(web, "app/editor/page.tsx", `import { ToolHeader } from "@/components/ToolHeader";\nimport { ExportDialog } from "@/components/ExportDialog";\nexport default function P() { return <><ToolHeader /><Viewport3D /><ExportDialog /></>; }\n`);
  put(web, "components/ToolHeader.tsx", `import { AppHeader } from "@semi/ui";\nexport function ToolHeader() { return <AppHeader title="x" />; }\n`);
  put(web, "components/ExportDialog.tsx", MAPPED_UL("ExportDialog"));
  assert.equal(byFile(root)["app/editor/page.tsx"], undefined);
  writeFileSync(join(web, "app/editor/page.tsx"), readFileSync(join(web, "app/editor/page.tsx"), "utf8").replace("<Viewport3D />", ""));
  assert.equal(byFile(root)["app/editor/page.tsx"], true, "without the viewport it is a list page");
  rmSync(root, { recursive: true });
});

test("#285 shared = 3 pages or more and more than half: a view on 2 of 3 pages flags both; a DataTable view is never shared", () => {
  const { root, web } = cleanApp();
  put(web, "components/ListView.tsx", MAPPED_UL("ListView"));
  for (const f of ["a", "b"]) put(web, `app/${f}/page.tsx`, `import { ListView } from "@/components/ListView";\nexport default function P() { return <ListView />; }\n`);
  put(web, "app/c/page.tsx", `export default function P() { return <p>c</p>; }\n`);
  assert.deepEqual(byFile(root), { "app/a/page.tsx": true, "app/b/page.tsx": true });
  // a DataTable view reached by 3 of 4 pages: still a list on each
  put(web, "components/Table.tsx", VIEW_LIST);
  for (const f of ["a", "b", "c"]) put(web, `app/${f}/page.tsx`, `import { OrdersView } from "@/components/Table";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(web, "app/d/page.tsx", `export default function P() { return <p>d</p>; }\n`);
  assert.deepEqual(Object.keys(byFile(root)).sort(), ["app/a/page.tsx", "app/b/page.tsx", "app/c/page.tsx"]);
  rmSync(root, { recursive: true });
});

test("#285 a 1-2 page app with a nav component does not become a list page", () => {
  const { root, web } = cleanApp();
  put(web, "components/SideNav.tsx", MAPPED_UL("SideNav"));
  put(web, "components/Links.tsx", `export function Links({ items = [] }) {\n  return <nav><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></nav>;\n}\n`);
  put(web, "app/page.tsx", `import { SideNav } from "@/components/SideNav";\nexport default function P() { return <><SideNav /><form /></>; }\n`);
  put(web, "app/about/page.tsx", `import { Links } from "@/components/Links";\nexport default function P() { return <><Links /><p>x</p></>; }\n`);
  assert.deepEqual(byFile(root), {});
  rmSync(root, { recursive: true });
});

// ---- #285 review round 2: nav, Next's viewport types, shared toolbar, header depth, root layout ----
test("#285 a list view with a pagination <nav> and a *Tabs.tsx holding <DataTable rows= are lists, not nav", () => {
  const { root, web } = cleanApp();
  put(web, "components/OrdersList.tsx", `export function OrdersList({ rows = [] }) {\n  return <><ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul>\n    <nav aria-label="Trang"><button>1</button></nav></>;\n}\n`);
  put(web, "app/orders/page.tsx", `import { OrdersList } from "@/components/OrdersList";\nexport default function P() { return <OrdersList />; }\n`);
  put(web, "components/ProductTabs.tsx", VIEW_LIST.replace("OrdersView", "ProductTabs"));
  put(web, "app/products/page.tsx", `import { ProductTabs } from "@/components/ProductTabs";\nexport default function P() { return <ProductTabs rows={[]} />; }\n`);
  assert.deepEqual(byFile(root), { "app/orders/page.tsx": true, "app/products/page.tsx": true });
  // the same mapped list inside the <nav> is a nav (the 1-2 page nav test has the plain case)
  writeFileSync(join(web, "components/OrdersList.tsx"), `export function OrdersList({ rows = [] }) {\n  return <div role="navigation"><ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul></div>;\n}\n`);
  assert.deepEqual(byFile(root), { "app/products/page.tsx": true });
  rmSync(root, { recursive: true });
});

test("#285 Next's viewport API in a page is no viewport: export, generateViewport, import type { Viewport }, : Viewport", () => {
  const list = `export default function P({ rows = [] }) { return <><AppHeader title="x" /><ul>{rows.map((r) => <li key={r} />)}</ul></>; }\n`;
  const head = `import { AppHeader } from "@semi/ui";\n`;
  assert.equal(isListPage(head + `export const viewport = { themeColor: "#fff" };\n` + list), true, "export const viewport");
  assert.equal(isListPage(head + `import type { Metadata, Viewport } from "next";\n` + list), true, "import type { Viewport }");
  assert.equal(isListPage(head + `export function generateViewport(): Viewport { return {}; }\n` + list), true, "generateViewport(): Viewport");
  assert.equal(isListPage(head + `const v = { themeColor: "#fff" } satisfies Viewport;\n` + list), true, "satisfies Viewport");
  // a viewport of the page's own is still a tool page
  assert.equal(isListPage(head + `const viewport = useRef(null);\n` + list), false);
  assert.equal(isListPage(head + `<Viewport3D />\n` + list), false);
});

test("#285 a shared file gives no toolbar; the header of a tool page comes only from a file the page renders directly", () => {
  const { root, web } = cleanApp();
  // a frame with a toolbar on all 3 pages is shared: the list page with its own list view stays flagged
  put(web, "components/Frame.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport function Frame({ children }) { return <div><SubpageToolbar />{children}</div>; }\n`);
  for (const f of ["a", "b", "c"]) put(web, `app/${f}/page.tsx`, `import { Frame } from "@/components/Frame";\n${f === "a" ? `import { AList } from "@/components/AList";\n` : ""}export default function P() { return <Frame>${f === "a" ? "<AList />" : "<p />"}</Frame>; }\n`);
  put(web, "components/AList.tsx", MAPPED_UL("AList"));
  assert.deepEqual(byFile(root), { "app/a/page.tsx": true });
  // a page with a bare `viewport` word and AppHeader two hops away (page → ToolFrame → ToolBar) is no tool page
  put(web, "app/d/page.tsx", `import { useRef } from "react";\nimport { ToolFrame } from "@/components/ToolFrame";\nimport { DList } from "@/components/DList";\nexport default function P() { const viewport = useRef(null); return <><ToolFrame /><DList /></>; }\n`);
  put(web, "components/ToolFrame.tsx", `import { ToolBar } from "@/components/ToolBar";\nexport function ToolFrame() { return <ToolBar />; }\n`);
  put(web, "components/ToolBar.tsx", `import { AppHeader } from "@semi/ui";\nexport function ToolBar() { return <AppHeader title="x" />; }\n`);
  put(web, "components/DList.tsx", MAPPED_UL("DList"));
  assert.equal(byFile(root)["app/d/page.tsx"], true, "AppHeader at depth 2 is no header of the page");
  writeFileSync(join(web, "components/ToolFrame.tsx"), `import { AppHeader } from "@semi/ui";\nexport function ToolFrame() { return <AppHeader title="x" />; }\n`);
  assert.equal(byFile(root)["app/d/page.tsx"], undefined, "AppHeader at depth 1 is the page's header: a tool page");
  rmSync(root, { recursive: true });
});

test("#285 a toolbar in the root layout clears no page; a route segment's own layout does", () => {
  const { root, web } = cleanApp();
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { AppShell, SubpageToolbar } from "@semi/ui";\nimport { Shell } from "@/components/Shell";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider><AppShell><SubpageToolbar /><Shell />").replace("</body>", "</AppShell></ThemeProvider></body>"));
  put(web, "components/Shell.tsx", `import { StickyContextBar } from "@semi/ui";\nexport function Shell() { return <StickyContextBar />; }\n`);
  // a 1.6.0 finding (the list in page.tsx) and a new one (the list in a view)
  put(web, "app/tasks/page.tsx", `export default function P({ rows = [] }) { return <ul>{rows.map((r) => <li key={r} />)}</ul>; }\n`);
  put(web, "app/people/page.tsx", `import { People } from "@/components/People";\nexport default function P() { return <People />; }\n`);
  put(web, "components/People.tsx", MAPPED_UL("People"));
  assert.deepEqual(byFile(root), { "app/tasks/page.tsx": false, "app/people/page.tsx": true });
  put(web, "app/tasks/layout.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport default function L({ children }) { return <><SubpageToolbar />{children}</>; }\n`);
  put(web, "app/people/layout.tsx", `import { Shell } from "@/components/Shell";\nexport default function L({ children }) { return <><Shell />{children}</>; }\n`);
  assert.deepEqual(byFile(root), {});
  rmSync(root, { recursive: true });
});

test("#285 only warnings left: --ci and --verify exit 0 and semi-check.md says it is kept for the warnings", () => {
  const { root, web } = cleanApp();
  put(web, "app/page.tsx", `export default function P() {\n  return <h1 className="font-semibold">T</h1>;\n}\n`);
  assert.equal(totals(auditProject(root)).total, 0);
  assert.equal(totals(auditProject(root)).warnings, 1);
  assert.equal(exitOf([AUDIT, "--cwd", root, "--ci"]), 0);
  assert.equal(exitOf([FIX, "--cwd", root, "--verify"]), 0);
  assert.match(readFileSync(join(root, "semi-check.md"), "utf8"), /File được xoá khi audit không còn vấn đề và không còn cảnh báo semi-lint\./);
  rmSync(root, { recursive: true });
});

test("#285 semi-check.md goes stale after an edit to a layout's import or to a tsconfig extends parent", () => {
  const { root, web } = cleanApp();
  writeFileSync(join(web, "tsconfig.base.json"), `{ "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./*"] } } }\n`);
  writeFileSync(join(web, "tsconfig.json"), `{ "extends": "./tsconfig.base.json" }\n`);
  // a semi-lint warning keeps semi-check.md
  put(web, "app/x/page.tsx", `export default function P() {\n  return <h1 className="font-semibold">T</h1>;\n}\n`);
  put(web, "app/x/layout.tsx", `import { Frame } from "@/components/Frame";\nexport default function L({ children }) { return <Frame>{children}</Frame>; }\n`);
  put(web, "components/Frame.tsx", `export function Frame({ children }) { return <div>{children}</div>; }\n`);
  writeAuditFile(auditProject(root), root);
  assert.equal(auditFileState(root).fresh, true);
  writeFileSync(join(web, "components/Frame.tsx"), `export function Frame({ children }) { return <section>{children}</section>; }\n`);
  assert.equal(auditFileState(root).fresh, false, "a layout's import changed");
  writeAuditFile(auditProject(root), root);
  assert.equal(auditFileState(root).fresh, true);
  // a change that moves no file this app reaches today (the next import of "#lib/x" would)
  writeFileSync(join(web, "tsconfig.base.json"), `{ "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./*"], "#lib/*": ["./lib/*"] } } }\n`);
  assert.equal(auditFileState(root).fresh, false, "the tsconfig extends parent changed");
  rmSync(root, { recursive: true });
});

test("#285 semi-version reads the app's own @semi/ui (not a brand kit's) and foundation hands it to /semi-sync", () => {
  const { root, web } = cleanApp();
  put(web, "node_modules/@semi/ui/package.json", JSON.stringify({ name: "@semi/ui", version: "1.0.0" }));
  const out = execFileSync("node", [FIX, "--cwd", root, "foundation"], { encoding: "utf8" });
  assert.match(out, /Làm tay:[\s\S]*@semi\/ui 1\.0\.0 cũ hơn plugin[^\n]*chạy \/semi-sync/);
  // the app pins its own @semi/ui by tag, with no copy in its node_modules
  rmSync(join(web, "node_modules"), { recursive: true });
  const pkg = JSON.parse(readFileSync(join(web, "package.json"), "utf8"));
  pkg.dependencies["@semi/ui"] = "github:hoanghuynh296/semi-ui-kit#v1.0.0";
  writeFileSync(join(web, "package.json"), JSON.stringify(pkg));
  assert.ok(auditProject(root).apps[0].issues.some((i) => i.check === "semi-version"));
  // only a brand kit depends on @semi/ui (an old pin in node_modules): not the app's, no finding
  delete pkg.dependencies["@semi/ui"];
  pkg.dependencies["@acme/brand"] = "1.0.0";
  writeFileSync(join(web, "package.json"), JSON.stringify(pkg));
  put(web, "node_modules/@semi/ui/package.json", JSON.stringify({ name: "@semi/ui", version: "1.0.0" }));
  assert.ok(!auditProject(root).apps[0].issues.some((i) => i.check === "semi-version"));
  rmSync(root, { recursive: true });
});

// ---- #306 re-review: shared toolbar reached through a segment layout is filtered out of `chrome` ----
test("#306 a shared toolbar file reached through a segment layout does not clear a list page", () => {
  const { root, web } = cleanApp();
  // 3 of 4 pages import SharedChrome directly → graph.shared contains SharedChrome.tsx
  put(web, "components/SharedChrome.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport function SharedChrome({ children }) { return <div><SubpageToolbar />{children}</div>; }\n`);
  for (const f of ["a", "b", "c"]) {
    put(web, `app/${f}/page.tsx`, `import { SharedChrome } from "@/components/SharedChrome";\nexport default function P() { return <SharedChrome><p>${f}</p></SharedChrome>; }\n`);
  }
  // 4th page does NOT import SharedChrome directly; its segment layout does, so only `chrome` filtering catches it
  put(web, "app/orders/layout.tsx", `import { SharedChrome } from "@/components/SharedChrome";\nexport default function L({ children }) { return <SharedChrome>{children}</SharedChrome>; }\n`);
  put(web, "app/orders/page.tsx", `import { OrdersList } from "@/components/OrdersList";\nexport default function P() { return <OrdersList />; }\n`);
  put(web, "components/OrdersList.tsx", MAPPED_UL("OrdersList"));
  assert.deepEqual(byFile(root), { "app/orders/page.tsx": true });
  rmSync(root, { recursive: true });
});

// ---- #304: structure checks on the resolved page (all warnOnly: true in 1.x, honour semi-lint.json `keep`) ----
const checkIssues = (root, check) => auditProject(root).apps[0].issues.filter((i) => i.check === check);

test("#304 list-filter-url: useState search/filter on a list page fires (bare useSearchParams stays red); Modal/picker and useFilterParams stay clean", () => {
  const { root, web } = cleanApp();
  // fires: useState passed to SearchInput in a reached list view, even with bare useSearchParams
  put(web, "app/orders/page.tsx", `import { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(
    web,
    "components/OrdersView.tsx",
    `import { useState } from "react";\nimport { useSearchParams } from "next/navigation";\nimport { DataTable, DetailOverlay, SearchInput, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function OrdersView({ rows }) {\n  const params = useSearchParams();\n  const [q, setQ] = useState(params.get("q") ?? "");\n  const [open, setOpen] = useDetailParam();\n  return <><StickyContextBar><SearchInput value={q} onChange={setQ} /></StickyContextBar><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Đơn" /></>;\n}\n`,
  );
  // clean: search inside a Modal and inside a *Picker.tsx file, and a page using useFilterParams
  put(web, "app/customers/page.tsx", `import { CustomersView } from "@/components/CustomersView";\nexport default function P() { return <CustomersView rows={[]} />; }\n`);
  put(
    web,
    "components/CustomersView.tsx",
    `import { useState } from "react";\nimport { DataTable, DetailOverlay, Modal, SearchInput, SearchPill, StickyContextBar, useDetailParam, useFilterParams } from "@semi/ui";\nimport { MemberPicker } from "./MemberPicker";\nexport function CustomersView({ rows }) {\n  const f = useFilterParams({ q: "" });\n  const [open, setOpen] = useDetailParam();\n  const [pick, setPick] = useState("");\n  return <><StickyContextBar><SearchPill value={f.values.q} onChange={(v) => f.set("q", v)} /></StickyContextBar><DataTable label="Khách" rows={rows} columns={[]} /><Modal open={false} onClose={() => {}} title="Chọn"><SearchInput value={pick} onChange={setPick} /></Modal><MemberPicker /><DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Khách" /></>;\n}\n`,
  );
  put(web, "components/MemberPicker.tsx", `import { useState } from "react";\nimport { SearchInput } from "@semi/ui";\nexport function MemberPicker() { const [q, setQ] = useState(""); return <SearchInput value={q} onChange={setQ} />; }\n`);
  // clean: list page with no useFilterParams whose SearchInput lives only inside a Modal
  put(web, "app/teams/page.tsx", `import { TeamsView } from "@/components/TeamsView";\nexport default function P() { return <TeamsView rows={[]} />; }\n`);
  put(
    web,
    "components/TeamsView.tsx",
    `import { useState } from "react";\nimport { DataTable, DetailOverlay, Modal, SearchInput, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function TeamsView({ rows }) {\n  const [q, setQ] = useState("");\n  const [open, setOpen] = useDetailParam();\n  return <><StickyContextBar /><DataTable label="Nhóm" rows={rows} columns={[]} /><Modal open={false} onClose={() => {}} title="Mời"><SearchInput value={q} onChange={setQ} /></Modal><DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Nhóm" /></>;\n}\n`,
  );
  const hits = checkIssues(root, "list-filter-url");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/orders/page.tsx");
  assert.equal(hits[0].where, "components/OrdersView.tsx:8");
  assert.equal(hits[0].warnOnly, true);
  assert.equal(hits[0].kind, "decision");
  rmSync(root, { recursive: true });
});

test("#304 tab-url: page-level PillTabs / Tabs without useTabParam fires; Tabs in Card/Modal, href items and useFilterParams stay clean", () => {
  const { root, web } = cleanApp();
  // fires: page-level PillTabs driven by useState
  put(web, "app/settings/page.tsx", `import { SettingsView } from "@/components/SettingsView";\nexport default function P() { return <SettingsView />; }\n`);
  put(
    web,
    "components/SettingsView.tsx",
    `import { useState } from "react";\nimport { PillTabs } from "@semi/ui";\nexport function SettingsView() {\n  const [tab, setTab] = useState("general");\n  return <PillTabs label="Cài đặt" value={tab} onChange={setTab} items={[{ key: "general", label: "Chung" }]} />;\n}\n`,
  );
  // clean: Tabs inside a Card and inside a Modal
  put(
    web,
    "app/billing/page.tsx",
    `import { useState } from "react";\nimport { Card, Modal, Tabs } from "@semi/ui";\nexport default function P() {\n  const [t, setT] = useState("a");\n  return <><Card><Tabs label="Mục" value={t} onChange={setT} items={[{ key: "a", label: "A" }]} /></Card><Modal open={false} onClose={() => {}} title="Chi tiết"><Tabs label="Hộp" value={t} onChange={setT} items={[{ key: "a", label: "A" }]} /></Modal></>;\n}\n`,
  );
  // clean: PillTabs with href items, and TextTabs with useFilterParams
  put(
    web,
    "app/docs/page.tsx",
    `import { PillTabs } from "@semi/ui";\nconst TABS = [{ key: "api", label: "API", href: "/docs/api" }];\nexport default function P() { return <PillTabs label="Tài liệu" value="api" onChange={() => {}} items={TABS} />; }\n`,
  );
  put(
    web,
    "app/reports/page.tsx",
    `import { TextTabs, useFilterParams } from "@semi/ui";\nexport default function P() { const f = useFilterParams({ tab: "all" }); return <TextTabs label="Báo cáo" value={f.values.tab} onChange={(k) => f.set("tab", k)} items={[{ key: "all", label: "Tất cả" }]} />; }\n`,
  );
  const hits = checkIssues(root, "tab-url");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/settings/page.tsx");
  assert.equal(hits[0].where, "components/SettingsView.tsx:5");
  assert.equal(hits[0].warnOnly, true);
  rmSync(root, { recursive: true });
});

test("#304 table-fold: DataTable with >= 6 columns or button/PageActions column and no priority fires; 5 plain cols, priority, imported and useMemo columns stay clean", () => {
  const { root, web } = cleanApp();
  const basePage = (view) => `import { ${view} } from "@/components/${view}";\nexport default function P() { return <${view} rows={[]} />; }\n`;
  // fires: 6 columns under 1.6.0 dense default, no priority
  put(web, "app/six/page.tsx", basePage("SixCols"));
  put(
    web,
    "components/SixCols.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nconst COLS = [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }, { key: "d", header: "D" }, { key: "e", header: "E" }, { key: "f", header: "F" }];\nexport function SixCols({ rows }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Sáu" rows={rows} columns={COLS} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Sáu" /></>; }\n`,
  );
  // fires: 3 columns, one holding PageActions, no priority
  put(web, "app/actions/page.tsx", basePage("ActCols"));
  put(
    web,
    "components/ActCols.tsx",
    `import { Button, DataTable, DetailOverlay, PageActions, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function ActCols({ rows }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Hành động" rows={rows} columns={[{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "act", header: "", cell: () => <PageActions><Button size="sm">Sửa</Button></PageActions> }]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Hành động" /></>; }\n`,
  );
  // clean: 5 plain columns fit 820px under 1.6.0 dense; 6 columns with priority; imported columns; useMemo columns
  put(web, "app/five/page.tsx", basePage("FiveCols"));
  put(
    web,
    "components/FiveCols.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nconst COLS = [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }, { key: "d", header: "D" }, { key: "e", header: "E" }];\nexport function FiveCols({ rows }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Năm" rows={rows} columns={COLS} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Năm" /></>; }\n`,
  );
  put(web, "app/prio/page.tsx", basePage("PrioCols"));
  put(
    web,
    "components/PrioCols.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nconst COLS = [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }, { key: "d", header: "D" }, { key: "e", header: "E" }, { key: "f", header: "F", priority: 2 }];\nexport function PrioCols({ rows }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Gập" rows={rows} columns={COLS} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Gập" /></>; }\n`,
  );
  put(web, "components/sharedCols.ts", `export const IMPORTED = [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }, { key: "d", header: "D" }, { key: "e", header: "E" }, { key: "f", header: "F" }];\n`);
  put(web, "app/unreadable/page.tsx", basePage("UnreadableCols"));
  put(
    web,
    "components/UnreadableCols.tsx",
    `import { useMemo } from "react";\nimport { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nimport { IMPORTED } from "./sharedCols";\nexport function UnreadableCols({ rows }) {\n  const [o, setO] = useDetailParam();\n  const built = useMemo(() => [{ key: "a", header: "A" }, { key: "b", header: "B" }, { key: "c", header: "C" }, { key: "d", header: "D" }, { key: "e", header: "E" }, { key: "f", header: "F" }], []);\n  return <><StickyContextBar /><DataTable label="Nhập" rows={rows} columns={IMPORTED} /><DataTable label="Tính" rows={rows} columns={built} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="x" /></>;\n}\n`,
  );
  const hits = checkIssues(root, "table-fold");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/actions/page.tsx", "app/six/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true));
  rmSync(root, { recursive: true });
});

test("#304 detail-header: dynamic [id] route and static-export ?id= view fire (fix offers DetailOverlay first); [locale], redirect, (.)/@slot and MinimalHeader stay clean", () => {
  const { root, web } = cleanApp();
  writeFileSync(join(web, "next.config.mjs"), `export default { output: "export", transpilePackages: ["@semi/ui"] };\n`);
  // fires: dynamic [id] with only PageTitle, and static-export ?id= view without header
  put(web, "app/invoices/[id]/page.tsx", `import { PageTitle } from "@semi/ui";\nexport default function P() { return <PageTitle title="Hoá đơn" />; }\n`);
  put(web, "app/item/page.tsx", `import { useSearchParams } from "next/navigation";\nexport default function P() { const id = useSearchParams().get("id"); return <div>{id}</div>; }\n`);
  // clean: [locale], redirect-only, (.) intercepting, @modal parallel slot, and MinimalHeader
  put(web, "app/[locale]/page.tsx", `export default function P() { return <p>Xin chào</p>; }\n`);
  put(web, "app/old/[id]/page.tsx", `import { redirect } from "next/navigation";\nexport default function P() { redirect("/invoices"); }\n`);
  put(web, "app/(.)preview/[id]/page.tsx", `import { Modal } from "@semi/ui";\nexport default function P() { return <Modal open onClose={() => {}} title="Xem" />; }\n`);
  put(web, "app/@modal/photo/[id]/page.tsx", `import { Modal } from "@semi/ui";\nexport default function P() { return <Modal open onClose={() => {}} title="Ảnh" />; }\n`);
  put(web, "app/tickets/[id]/page.tsx", `import { MinimalHeader } from "@semi/ui";\nexport default function P() { return <MinimalHeader title="Phiếu" backHref="/tickets" />; }\n`);
  const hits = checkIssues(root, "detail-header");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/invoices/[id]/page.tsx", "app/item/page.tsx"]);
  assert.match(hits[0].fix, /^DetailOverlay/);
  assert.ok(hits.every((h) => h.warnOnly === true));
  rmSync(root, { recursive: true });
});

test("#304 record-overlay: list record opened in Drawer, Modal or child [id] page fires; DetailOverlay, create Modal form and WorkspaceHeader [id] stay clean", () => {
  const { root, web } = cleanApp();
  // fires: Drawer viewing a row, and a list page with a child [id]/page.tsx instead of DetailOverlay
  put(web, "app/shifts/page.tsx", `import { ShiftsView } from "@/components/ShiftsView";\nexport default function P() { return <ShiftsView rows={[]} />; }\n`);
  put(
    web,
    "components/ShiftsView.tsx",
    `import { useState } from "react";\nimport { DataTable, Drawer, StickyContextBar } from "@semi/ui";\nexport function ShiftsView({ rows }) {\n  const [selected, setSelected] = useState(null);\n  return <><StickyContextBar /><DataTable label="Ca" rows={rows} columns={[]} onRowClick={setSelected} /><Drawer open={selected !== null} onClose={() => setSelected(null)} title="Chi tiết ca"><p /></Drawer></>;\n}\n`,
  );
  put(web, "app/quotes/page.tsx", `import { DataTable, StickyContextBar } from "@semi/ui";\nexport default function P({ rows = [] }) { return <><StickyContextBar /><DataTable label="Báo giá" rows={rows} columns={[]} /></>; }\n`);
  put(web, "app/quotes/[id]/page.tsx", `import { MinimalHeader } from "@semi/ui";\nexport default function D() { return <MinimalHeader title="Báo giá" backHref="/quotes" />; }\n`);
  // clean: DetailOverlay + useDetailParam, a create Modal with <form> + FormActions, and a child [id] workspace with WorkspaceHeader
  put(web, "app/orders/page.tsx", `import { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(
    web,
    "components/OrdersView.tsx",
    `import { useState } from "react";\nimport { DataTable, DetailOverlay, FormActions, Modal, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function OrdersView({ rows }) {\n  const [open, setOpen] = useDetailParam();\n  const [createOpen, setCreateOpen] = useState(false);\n  return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Đơn" /><Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Tạo đơn" footer={<FormActions placement="modal" create onCancel={() => setCreateOpen(false)} />}><form /></Modal></>;\n}\n`,
  );
  put(web, "app/deals/page.tsx", `import { DataTable, StickyContextBar } from "@semi/ui";\nexport default function P({ rows = [] }) { return <><StickyContextBar /><DataTable label="Thương vụ" rows={rows} columns={[]} /></>; }\n`);
  put(web, "app/deals/[id]/page.tsx", `import { WorkspaceHeader } from "@semi/ui";\nexport default function W() { return <WorkspaceHeader title="Thương vụ" backHref="/deals" />; }\n`);
  const hits = checkIssues(root, "record-overlay");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/quotes/page.tsx", "app/shifts/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true));
  rmSync(root, { recursive: true });
});

test("#304 nav-account: theme toggle or account/sign-out in AppShell footer or nav items fires; header.account stays clean", () => {
  const { root, web } = cleanApp();
  put(web, "app/page.tsx", `export default function P() { return <p>Trang chủ</p>; }\n`);
  writeFileSync(
    join(web, "app/layout.tsx"),
    `// fonts: --font-geist\nimport { AppShell, ThemeProvider, ThemeToggle } from "@semi/ui";\n` +
      LAYOUT.replace("<body>", `<body><ThemeProvider><AppShell productName="Demo" sections={[]} activeId="home" navFooter={<ThemeToggle />}>`).replace("</body>", "</AppShell></ThemeProvider></body>"),
  );
  let hits = checkIssues(root, "nav-account");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/layout.tsx");
  assert.equal(hits[0].warnOnly, true);
  // clean: account and theme choices sit in header.account (AccountMenu)
  writeFileSync(
    join(web, "app/layout.tsx"),
    `// fonts: --font-geist\nimport { AppShell, ThemeProvider } from "@semi/ui";\n` +
      LAYOUT.replace("<body>", `<body><ThemeProvider><AppShell productName="Demo" sections={[{ items: [{ id: "home", label: "Trang chủ", href: "/" }] }]} activeId="home" header={{ account: { name: "Lan", onSignOut: () => {} } }}>`).replace("</body>", "</AppShell></ThemeProvider></body>"),
  );
  assert.deepEqual(checkIssues(root, "nav-account"), []);
  rmSync(root, { recursive: true });
});

test("#304 screen-state: MobileTabBar / whole screens switched with useState fire; pathname AppShell and list/grid view toggles stay clean", () => {
  const { root, web } = cleanApp();
  // fires: MobileTabBar driven by useState without routes, and whole *Screen components switched by useState
  put(
    web,
    "app/pos/page.tsx",
    `import { useState } from "react";\nfunction SellScreen() { return <div />; }\nfunction ReturnScreen() { return <div />; }\nexport default function P() {\n  const [screen, setScreen] = useState("sell");\n  return <>{screen === "sell" && <SellScreen />}{screen === "return" && <ReturnScreen />}<button type="button" className="hidden" onClick={() => setScreen("return")} /></>;\n}\n`,
  );
  put(
    web,
    "app/hub/page.tsx",
    `import { useState } from "react";\nimport { MobileTabBar } from "@semi/ui";\nexport default function P() {\n  const [activeTab, setActiveTab] = useState("home");\n  return <MobileTabBar tabs={[{ id: "home", icon: "home", title: "Chính" }]} active={activeTab} onSelect={setActiveTab} />;\n}\n`,
  );
  // clean: list <-> grid ViewSwitch state, and AppShell reading usePathname() while resetting local prefill in onSelect
  put(
    web,
    "app/catalog/page.tsx",
    `import { useState } from "react";\nfunction GridView() { return <div />; }\nfunction TableView() { return <div />; }\nexport default function P() {\n  const [mode, setMode] = useState("grid");\n  return <>{mode === "grid" && <GridView />}{mode === "table" && <TableView />}</>;\n}\n`,
  );
  writeFileSync(
    join(web, "app/layout.tsx"),
    `// fonts: --font-geist\nimport { useState } from "react";\nimport { usePathname } from "next/navigation";\nimport { AppShell, ThemeProvider } from "@semi/ui";\nexport default function L({ children }) {\n  const pathname = usePathname();\n  const [, setPrefill] = useState(null);\n  return <html lang="vi" suppressHydrationWarning><body><ThemeProvider><AppShell productName="Demo" sections={[]} activeId={pathname} onSelect={() => setPrefill(null)}>{children}</AppShell></ThemeProvider></body></html>;\n}\n`,
  );
  const hits = checkIssues(root, "screen-state");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/hub/page.tsx", "app/pos/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true));
  rmSync(root, { recursive: true });
});

test("#304 route-states: route group with list/detail pages and missing loading/error/not-found fires; full state trio and non-list groups stay clean", () => {
  const { root, web } = cleanApp();
  rmSync(join(web, "app/loading.tsx"));
  rmSync(join(web, "app/error.tsx"));
  rmSync(join(web, "app/not-found.tsx"));
  // fires: (console) has a list page and only loading.tsx (missing error.tsx, not-found.tsx)
  put(web, "app/(console)/layout.tsx", `export default function L({ children }) { return <>{children}</>; }\n`);
  put(web, "app/(console)/loading.tsx", `import { PageSkeleton } from "@semi/ui";\nexport default function Loading() { return <PageSkeleton shape="list" inShell />; }\n`);
  put(
    web,
    "app/(console)/orders/page.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nexport default function P({ rows = [] }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Đơn" /></>; }\n`,
  );
  // clean: (marketing) has only a static reading page, no list or detail page
  put(web, "app/(marketing)/layout.tsx", `export default function L({ children }) { return <>{children}</>; }\n`);
  put(web, "app/(marketing)/about/page.tsx", `export default function A() { return <p>Giới thiệu</p>; }\n`);
  let hits = checkIssues(root, "route-states");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/(console)/layout.tsx");
  assert.match(hits[0].what, /error\.tsx, not-found\.tsx/);
  assert.equal(hits[0].warnOnly, true);
  // adding error.tsx and not-found.tsx clears it
  put(web, "app/(console)/error.tsx", `"use client";\nimport { ErrorState } from "@semi/ui";\nexport default function E({ reset }) { return <ErrorState headingLevel={1} onRetry={reset} />; }\n`);
  put(web, "app/(console)/not-found.tsx", `import { NotFound } from "@semi/ui";\nexport default function NF() { return <NotFound />; }\n`);
  assert.deepEqual(checkIssues(root, "route-states"), []);
  rmSync(root, { recursive: true });
});

test("#304 loading-shape: tall <Skeleton> slab and grey animate-pulse block fire; SkeletonList / PageSkeleton and status dots stay clean", () => {
  const { root, web } = cleanApp();
  // fires: plain h-32 Skeleton slab, and an animate-pulse grey block
  put(web, "app/slab/page.tsx", `import { Skeleton } from "@semi/ui";\nexport default function P({ loading = false }) { return loading ? <Skeleton className="h-32 w-full" /> : <p>Xong</p>; }\n`);
  put(web, "app/pulse/page.tsx", `export default function P({ loading = false }) { return loading ? <div className="h-20 rounded-card bg-field animate-pulse" /> : <p>Xong</p>; }\n`);
  // clean: SkeletonList on a list page, small inline Skeleton text + status dot animate-pulse
  put(
    web,
    "app/shaped/page.tsx",
    `import { Skeleton, SkeletonList } from "@semi/ui";\nexport default function P({ loading = false }) {\n  return loading ? <SkeletonList count={5} /> : <div><span className="w-2 h-2 rounded-full bg-inverted animate-pulse" /><Skeleton className="h-4 w-24" /></div>;\n}\n`,
  );
  const hits = checkIssues(root, "loading-shape");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/pulse/page.tsx", "app/slab/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true));
  rmSync(root, { recursive: true });
});

test("#304 app-shell per page: hand-made <aside> sidebar on one screen fires warnOnly even when another page uses AppHeader; app-wide floor stays blocking", () => {
  const { root, web } = cleanApp();
  // root layout without AppShell; /studio uses AppHeader, /library renders a hand-made collapsible <aside> without border-r
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { ThemeProvider } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
  put(web, "app/studio/page.tsx", `import { AppHeader, SidePanel } from "@semi/ui";\nexport default function S() { return <><AppHeader title="Studio" /><SidePanel title="Công cụ"><p /></SidePanel><canvas /></>; }\n`);
  put(
    web,
    "app/library/page.tsx",
    `import { LibraryShell } from "@/components/LibraryShell";\nexport default function L() { return <LibraryShell />; }\n`,
  );
  put(
    web,
    "components/LibraryShell.tsx",
    `export function LibraryShell({ sidebarCollapsed = false }) {\n  return <div className="flex"><aside className={\`max-md:hidden bg-panel \${sidebarCollapsed ? "w-14" : "w-56"}\`}><nav><a href="/library">Thư viện</a></nav></aside><main /></div>;\n}\n`,
  );
  // clean: /login auth route needs no AppShell
  put(web, "app/login/page.tsx", `export default function Login() { return <form />; }\n`);
  let hits = checkIssues(root, "app-shell");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/library/page.tsx");
  assert.equal(hits[0].where, "components/LibraryShell.tsx:2");
  assert.equal(hits[0].warnOnly, true, "per-page hit beyond the 379f82d floor is warnOnly");
  // removing AppHeader from /studio restores the blocking app-wide floor (!usesAppShell)
  rmSync(join(web, "app/studio"), { recursive: true });
  hits = checkIssues(root, "app-shell");
  assert.ok(hits.some((h) => h.file === "app/layout.tsx" && !h.warnOnly), "whole-app missing shell stays blocking");
  rmSync(root, { recursive: true });
});

test("#304 a compliant multi-route app stays 100% clean; `keep` silences #304 checks and --ci / --verify exit 0 on warnOnly decisions", () => {
  const { root, web } = cleanApp();
  writeFileSync(
    join(web, "app/layout.tsx"),
    `// fonts: --font-geist\nimport { AppShell, ThemeProvider } from "@semi/ui";\n` +
      LAYOUT.replace("<body>", `<body><ThemeProvider><AppShell productName="Acme" sections={[{ items: [{ id: "orders", label: "Đơn hàng", href: "/orders" }] }]} activeId="orders" header={{ account: { name: "An", onSignOut: () => {} } }}>`).replace("</body>", "</AppShell></ThemeProvider></body>"),
  );
  put(web, "app/orders/page.tsx", `import { OrdersScreen } from "@/components/OrdersScreen";\nexport default function P() { return <OrdersScreen rows={[]} />; }\n`);
  put(
    web,
    "components/OrdersScreen.tsx",
    `import { Card, DataTable, DetailOverlay, FilterChipRow, SearchPill, SkeletonTable, StickyContextBar, Tabs, useDetailParam, useFilterParams } from "@semi/ui";\nconst COLS = [{ key: "code", header: "Mã" }, { key: "name", header: "Khách" }, { key: "status", header: "Trạng thái" }, { key: "total", header: "Tổng", numeric: true }, { key: "owner", header: "Phụ trách", priority: 1 }, { key: "note", header: "Ghi chú", priority: 2 }];\nexport function OrdersScreen({ rows, loading = false }) {\n  const f = useFilterParams({ q: "" });\n  const [open, setOpen] = useDetailParam();\n  return <><StickyContextBar><SearchPill value={f.values.q} onChange={(v) => f.set("q", v)} /><FilterChipRow label="Lọc" filters={[]} onChange={() => {}} onClear={() => {}} /></StickyContextBar>{loading ? <SkeletonTable rows={5} /> : <DataTable label="Đơn hàng" rows={rows} columns={COLS} />}<DetailOverlay open={Boolean(open)} onClose={() => setOpen(null)} title="Chi tiết"><Card><Tabs label="Mục" value="info" onChange={() => {}} items={[{ key: "info", label: "Thông tin" }]} /></Card></DetailOverlay></>;\n}\n`,
  );
  put(
    web,
    "app/settings/page.tsx",
    `import { PillTabs, useTabParam } from "@semi/ui";\nexport default function S() {\n  const [tab, setTab] = useTabParam("general", { values: ["general", "security"] });\n  return <PillTabs label="Cài đặt" value={tab} onChange={setTab} items={[{ key: "general", label: "Chung" }, { key: "security", label: "Bảo mật" }]} />;\n}\n`,
  );
  assert.deepEqual(auditProject(root).apps[0].issues, []);
  assert.equal(totals(auditProject(root)).warnings, 0);

  // add a #304 warnOnly decision: --ci and --verify still exit 0, and `keep` silences it
  put(web, "app/reports/page.tsx", `import { useState } from "react";\nimport { PillTabs } from "@semi/ui";\nexport default function R() { const [t, setT] = useState("a"); return <PillTabs label="Báo cáo" value={t} onChange={setT} items={[{ key: "a", label: "A" }]} />; }\n`);
  assert.equal(checkIssues(root, "tab-url").length, 1);
  assert.equal(exitOf([AUDIT, "--cwd", root, "--ci"]), 0);
  assert.equal(exitOf([FIX, "--cwd", root, "--verify"]), 0);
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { "tab-url": ["app/reports/"] } }));
  assert.equal(checkIssues(root, "tab-url").length, 0);
  assert.ok(auditProject(root).apps[0].kept.some((k) => k.check === "tab-url" && k.file === "app/reports/page.tsx"));
  rmSync(root, { recursive: true });
});

// ---- #304 review round: shared shells/frames, [category] list route, ancestor route-states & /app URL segment,
// UI open={open} prop span, onRowClick form/workspace filters, and useMemo / segChrome href tabs ----

test("#304 review: shared >= 3-page <aside> shell fires app-shell & screen-state; shared AppShell / MinimalHeader frames and [category] list routes stay clean", () => {
  // 1) Shared >= 3-page hand-made <aside> shell (3 of 4 pages, > 50% → graph.shared) still fires per-page app-shell + screen-state
  {
    const { root, web } = cleanApp();
    writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { ThemeProvider } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
    put(web, "app/studio/page.tsx", `import { AppHeader } from "@semi/ui";\nexport default function S() { return <><AppHeader title="Studio" /><canvas /></>; }\n`);
    put(
      web,
      "components/SharedAside.tsx",
      `import { useState } from "react";\nimport { MobileTabBar } from "@semi/ui";\nexport function SharedAside({ children, sidebarCollapsed = false }) {\n  const [tab, setTab] = useState("a");\n  return <div className="flex"><aside className={\`max-md:hidden bg-panel \${sidebarCollapsed ? "w-14" : "w-56"}\`}><nav><a href="/a">A</a></nav></aside>{children}<MobileTabBar tabs={[{ id: "a", icon: "home", title: "A" }]} active={tab} onSelect={setTab} /></div>;\n}\n`,
    );
    for (const seg of ["a", "b", "c"]) {
      put(web, `app/${seg}/page.tsx`, `import { SharedAside } from "@/components/SharedAside";\nexport default function P() { return <SharedAside><main /></SharedAside>; }\n`);
    }
    assert.deepEqual(checkIssues(root, "app-shell").map((h) => h.file).sort(), ["app/a/page.tsx", "app/b/page.tsx", "app/c/page.tsx"]);
    assert.equal(checkIssues(root, "screen-state").length, 1);
    assert.equal(checkIssues(root, "screen-state")[0].where, "components/SharedAside.tsx:5");
    rmSync(root, { recursive: true });
  }
  // 2) Shared AppShell frame and shared MinimalHeader frame (imported by >= 3 pages) stay clean, and [category] list route is no detail-header
  {
    const { root, web } = cleanApp();
    writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { ThemeProvider } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
    put(web, "app/studio/page.tsx", `import { AppHeader } from "@semi/ui";\nexport default function S() { return <><AppHeader title="Studio" /><canvas /></>; }\n`);
    put(
      web,
      "components/SharedShell.tsx",
      `import { usePathname } from "next/navigation";\nimport { AppShell } from "@semi/ui";\nexport function SharedShell({ children }) { const p = usePathname(); return <AppShell productName="Demo" sections={[]} activeId={p}>{children}</AppShell>; }\n`,
    );
    for (const seg of ["orders", "customers", "products"]) {
      put(
        web,
        `app/${seg}/page.tsx`,
        `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nimport { SharedShell } from "@/components/SharedShell";\nexport default function P({ rows = [] }) { const [o, setO] = useDetailParam(); return <SharedShell><StickyContextBar /><DataTable label="${seg}" rows={rows} columns={[]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Chi tiết" /></SharedShell>; }\n`,
      );
    }
    put(
      web,
      "components/SharedDetailFrame.tsx",
      `import { MinimalHeader } from "@semi/ui";\nexport function SharedDetailFrame({ title, children }) { return <><MinimalHeader title={title} backHref="/" />{children}</>; }\n`,
    );
    for (const seg of ["d1", "d2", "d3", "d4", "d5"]) {
      put(web, `app/docs/${seg}/[id]/page.tsx`, `import { SharedDetailFrame } from "@/components/SharedDetailFrame";\nexport default function D() { return <SharedDetailFrame title="${seg}"><p /></SharedDetailFrame>; }\n`);
    }
    // [category] list route with no parent app/shop/page.tsx (#285): list route, NOT a detail-header finding
    put(
      web,
      "app/shop/[category]/page.tsx",
      `import { PageTitle, StickyContextBar } from "@semi/ui";\nimport { SharedShell } from "@/components/SharedShell";\nexport default function C({ items = [] }) { return <SharedShell><PageTitle title="Mục" /><StickyContextBar /><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></SharedShell>; }\n`,
    );
    assert.deepEqual(checkIssues(root, "app-shell"), []);
    assert.deepEqual(checkIssues(root, "detail-header"), []);
    rmSync(root, { recursive: true });
  }
});

test("#304 review: route-states walks up to shell layout / appRoot over app/(group)/ and does not stop early on /app URL segments", () => {
  const { root, web } = cleanApp();
  // cleanApp() mounts AppShell + loading/error/not-found in app/: both app/(group)/orders and app/app/orders are covered
  put(
    web,
    "app/(group)/orders/page.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nexport default function P({ rows = [] }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Đơn" /></>; }\n`,
  );
  put(
    web,
    "app/app/orders/page.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nexport default function P({ rows = [] }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Đơn" /></>; }\n`,
  );
  assert.deepEqual(checkIssues(root, "route-states"), []);

  // When AppShell moves into app/(console)/layout.tsx (bare app/layout.tsx), state files outside the shell in app/ do not clear (console)
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { ThemeProvider } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider>").replace("</body>", "</ThemeProvider></body>"));
  rmSync(join(web, "app/(group)"), { recursive: true });
  rmSync(join(web, "app/app"), { recursive: true });
  put(web, "app/(console)/layout.tsx", `import { AppShell } from "@semi/ui";\nexport default function L({ children }) { return <AppShell productName="Demo" sections={[]} activeId="orders">{children}</AppShell>; }\n`);
  put(
    web,
    "app/(console)/app/orders/page.tsx",
    `import { DataTable, DetailOverlay, StickyContextBar, useDetailParam } from "@semi/ui";\nexport default function P({ rows = [] }) { const [o, setO] = useDetailParam(); return <><StickyContextBar /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(o)} onClose={() => setO(null)} title="Đơn" /></>; }\n`,
  );
  const hits = checkIssues(root, "route-states");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].file, "app/(console)/layout.tsx", "/app segment inside (console) still resolves to (console)");
  rmSync(root, { recursive: true });
});

test("#304 review: list-filter-url strips full open={open} and filtersOpen={filtersOpen} prop spans", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", `import { OrdersView } from "@/components/OrdersView";\nexport default function P() { return <OrdersView rows={[]} />; }\n`);
  put(
    web,
    "components/OrdersView.tsx",
    `import { useState } from "react";\nimport { DataTable, DetailOverlay, FilterChipRow, FilterPanel, StickyContextBar, useDetailParam } from "@semi/ui";\nexport function OrdersView({ rows }) {\n  const [open, setOpen] = useState(false);\n  const [filtersOpen, setFiltersOpen] = useState(false);\n  const [detail, setDetail] = useDetailParam();\n  return <><StickyContextBar><FilterChipRow label="Lọc" filters={[]} filtersOpen={filtersOpen} onOpenFilters={() => setFiltersOpen(true)} onChange={() => {}} onClear={() => {}} /></StickyContextBar><FilterPanel open={open} onClose={() => setOpen(false)} filters={[]} values={{}} onChange={() => {}} onReset={() => {}} /><DataTable label="Đơn" rows={rows} columns={[]} /><DetailOverlay open={Boolean(detail)} onClose={() => setDetail(null)} title="Đơn" /></>;\n}\n`,
  );
  assert.deepEqual(checkIssues(root, "list-filter-url"), []);
  rmSync(root, { recursive: true });
});

test("#304 review: record-overlay ignores onRowClick paired with a create <form> Modal or pushing to a WorkspaceHeader [id] route", () => {
  const { root, web } = cleanApp();
  // 1) DataTable onRowClick selecting a row inline alongside a create <form> Modal (named `open`, not `createOpen`)
  put(web, "app/items/page.tsx", `import { ItemsView } from "@/components/ItemsView";\nexport default function P() { return <ItemsView rows={[]} />; }\n`);
  put(
    web,
    "components/ItemsView.tsx",
    `import { useState } from "react";\nimport { DataTable, Modal, StickyContextBar } from "@semi/ui";\nexport function ItemsView({ rows }) {\n  const [, setActiveId] = useState(null);\n  const [open, setOpen] = useState(false);\n  return <><StickyContextBar /><DataTable label="Mục" rows={rows} columns={[]} onRowClick={(r) => setActiveId(r.id)} /><Modal open={open} onClose={() => setOpen(false)} title="Thêm mục"><form /></Modal></>;\n}\n`,
  );
  // 2) DataTable onRowClick pushing to a child [id] workspace route that uses WorkspaceHeader
  put(
    web,
    "app/deals/page.tsx",
    `import { useRouter } from "next/navigation";\nimport { DataTable, StickyContextBar } from "@semi/ui";\nexport default function Deals({ rows = [] }) { const router = useRouter(); return <><StickyContextBar /><DataTable label="Thương vụ" rows={rows} columns={[]} onRowClick={(r) => router.push(\`/deals/\${r.id}\`)} /></>; }\n`,
  );
  put(web, "app/deals/[id]/page.tsx", `import { WorkspaceHeader } from "@semi/ui";\nexport default function DealWorkspace() { return <WorkspaceHeader title="Thương vụ" backHref="/deals" />; }\n`);
  assert.deepEqual(checkIssues(root, "record-overlay"), []);
  rmSync(root, { recursive: true });
});

test("#304 review: tab-url recognises useMemo / .map href tab arrays and segChrome layout tab items", () => {
  const { root, web } = cleanApp();
  // 1) useMemo building href tab items
  put(
    web,
    "app/analytics/page.tsx",
    `import { useMemo } from "react";\nimport { PillTabs } from "@semi/ui";\nexport default function P() {\n  const tabs = useMemo(() => [{ key: "overview", label: "Tổng quan", href: "/analytics" }, { key: "funnel", label: "Phễu", href: "/analytics/funnel" }], []);\n  return <PillTabs label="Phân tích" value="overview" onChange={() => {}} items={tabs} />;\n}\n`,
  );
  // 2) Segment layout importing href tab items from a helper module (segChrome)
  put(web, "components/docsTabs.ts", `const SECTIONS = ["intro", "api"];\nexport const DOCS_TABS = SECTIONS.map((s) => ({ key: s, label: s, href: \`/docs/\${s}\` }));\n`);
  put(
    web,
    "app/docs/layout.tsx",
    `import { TextTabs } from "@semi/ui";\nimport { DOCS_TABS } from "@/components/docsTabs";\nexport default function L({ children }) { return <><TextTabs label="Tài liệu" value="intro" onChange={() => {}} items={DOCS_TABS} />{children}</>; }\n`,
  );
  put(web, "app/docs/page.tsx", `export default function D() { return <p>Tài liệu</p>; }\n`);
  assert.deepEqual(checkIssues(root, "tab-url"), []);
  rmSync(root, { recursive: true });
});

test("rules blocks stay where they are; a new one prefers the web app's own AGENTS.md (#326)", () => {
  const root = mkdtempSync(join(tmpdir(), "semi-rules-place-"));
  try {
    const web = join(root, "apps/web");
    const kit = join(root, "kit");
    mkdirSync(web, { recursive: true });
    mkdirSync(kit, { recursive: true });
    writeFileSync(join(kit, "AGENTS.brand.md"), "<!-- semi-brand:start -->\n## Brand\n<!-- semi-brand:end -->\n");
    writeFileSync(join(root, "AGENTS.md"), "# Backend and web\n");
    assert.deepEqual(agentRuleDirs(root, [web]), [root], "no file of its own: the root");

    writeFileSync(join(web, "AGENTS.md"), "# Web\n");
    assert.deepEqual(agentRuleDirs(root, [web]), [web]);
    for (const d of agentRuleDirs(root, [web])) wireAgentsMd(d, "1.9.0", [web]);
    wireBrandAgents(root, kit, web);
    assert.match(readFileSync(join(web, "AGENTS.md"), "utf8"), /semi-design-system:start[\s\S]*semi-brand:start/);
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "# Backend and web\n", "the root file does not grow");

    writeFileSync(join(root, "AGENTS.md"), "<!-- semi-design-system:start -->\n<!-- semi-design-system:end -->\n");
    writeFileSync(join(web, "AGENTS.md"), "# Web\n");
    assert.deepEqual(agentRuleDirs(root, [web]), [root], "a block that is in the root stays there");
    wireBrandAgents(root, kit, web);
    assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /semi-brand:start/);
    assert.equal(readFileSync(join(web, "AGENTS.md"), "utf8"), "# Web\n");
    assert.equal(rulesInBoth(root, web), false);
    wireAgentsMd(web, "1.9.0", [web]);
    assert.equal(rulesInBoth(root, web), true, "both files hold it: /semi-sync says so");
    assert.equal(rulesInBoth(web, web), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the rules block stays within 6k characters (#326)", () => {
  const block = readFileSync(new URL("../../plugin/rules/AGENTS.md", import.meta.url), "utf8");
  assert.ok(block.length <= 6000, `plugin/rules/AGENTS.md is ${block.length} characters`);
});

test("#343 page-wrapper: PageTitle / SubpageToolbar under an AppShell layout with no <Page> in the rendered files fires warnOnly; a Page (page or imported view), a page outside a shell and a kept page stay clean", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", `import { PageTitle } from "@semi/ui";\nexport default function P() { return <><PageTitle title="Đơn hàng" /><div /></>; }\n`);
  put(web, "app/tools/page.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport default function P() { return <><SubpageToolbar title="Công cụ" /><div /></>; }\n`);
  put(web, "app/ok/page.tsx", `import { Page } from "@semi/ui";\nexport default function P() { return <Page title="Ổn"><div /></Page>; }\n`);
  put(web, "app/view/page.tsx", `import { View } from "@/components/View";\nexport default function P() { return <View />; }\n`);
  put(web, "components/View.tsx", `import { Page, PageTitle } from "@semi/ui";\nexport function View() { return <Page><PageTitle title="V" /></Page>; }\n`);
  const hits = checkIssues(root, "page-wrapper");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/orders/page.tsx", "app/tools/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true && h.where));
  // `keep` silences it
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { "page-wrapper": "legacy screens" } }));
  assert.deepEqual(checkIssues(root, "page-wrapper"), []);
  rmSync(root, { recursive: true });
});

test("#343 page-wrapper: an AppHeader-only app and an app with no shell stay clean", () => {
  const { root, web } = cleanApp();
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { AppHeader } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider><AppHeader title=\"Studio\" />").replace("</body>", "</ThemeProvider></body>"));
  put(web, "app/studio/page.tsx", `import { PageTitle } from "@semi/ui";\nexport default function P() { return <><PageTitle title="Studio" /><canvas /></>; }\n`);
  assert.deepEqual(checkIssues(root, "page-wrapper"), []);
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\n` + LAYOUT);
  assert.deepEqual(checkIssues(root, "page-wrapper"), []);
  rmSync(root, { recursive: true });
});

// ---- #341: tab-url follows one wrapper hook; subpage-toolbar leaves form pages and allow comments out ----
const TABS_VIEW = (hookImport, hookCall) =>
  `import { PillTabs } from "@semi/ui";\n${hookImport}\nexport function View() {\n  const [tab, setTab] = ${hookCall};\n  return <PillTabs label="Mục" value={tab} onChange={setTab} items={[{ key: "a", label: "A" }]} />;\n}\n`;
const viewPage = (view) => `import { View } from "${view}";\nexport default function P() { return <View />; }\n`;

/** page -> V1 -> V2 -> V3 (the tab strip, depth 3) -> the hook file (depth 4, past MAX_DEPTH). */
function deepTabs(web, route, hookImport, hookCall) {
  put(web, `app/${route}/page.tsx`, viewPage(`@/components/${route}/V1`));
  put(web, `components/${route}/V1.tsx`, `import { V2 } from "./V2";\nexport function View() { return <V2 />; }\n`);
  put(web, `components/${route}/V2.tsx`, `import { V3 } from "./V3";\nexport function V2() { return <V3 />; }\n`);
  put(web, `components/${route}/V3.tsx`, TABS_VIEW(hookImport, hookCall).replace("function View", "function V3"));
}

test("#341 tab-url: a project hook that wraps useTabParam counts (shared file, past depth 3, default arrow, renamed barrel re-export); one that does not stays reported", () => {
  const { root, web } = cleanApp();
  put(web, "hooks/useLinkedTab.ts", `import { useTabParam } from "@semi/ui";\nexport function useLinkedTab(d: string) {\n  const x = useTabParam("tab", d);\n  return x;\n}\n`);
  put(web, "hooks/useDefaultTab.ts", `import { useTabParam } from "@semi/ui";\nconst useDefaultTab = (d: string) => useTabParam("tab", d);\nexport default useDefaultTab;\n`);
  put(web, "hooks/index.ts", `export { useLinkedTab as useTab } from "./useLinkedTab";\n`);
  put(web, "hooks/useLocalTab.ts", `import { useState } from "react";\nexport function useLocalTab(d: string) { return useState(d); }\n`);
  // the wrapper's file is reached by 3 pages of 6: shared, so the page's own files no longer hold it
  for (const n of ["a", "a2", "c"]) put(web, `app/${n}/page.tsx`, viewPage(`@/components/${n}View`));
  put(web, "components/aView.tsx", TABS_VIEW(`import { useLinkedTab } from "@/hooks/useLinkedTab";`, `useLinkedTab("a")`));
  put(web, "components/a2View.tsx", TABS_VIEW(`import { useLinkedTab } from "@/hooks/useLinkedTab";`, `useLinkedTab("a")`));
  put(web, "components/cView.tsx", TABS_VIEW(`import { useTab } from "@/hooks";`, `useTab("a")`));
  deepTabs(web, "b", `import useDefaultTab from "@/hooks/useDefaultTab";`, `useDefaultTab("a")`);
  // a generic call, `useTabParam<(typeof TABS)[number]>(...)`, directly and in a wrapper (a real app wrote both)
  put(web, "app/h/page.tsx", viewPage("@/components/hView"));
  put(web, "components/hView.tsx", TABS_VIEW(`import { useTabParam } from "@semi/ui";`, `useTabParam<(typeof TABS)[number]>("a", { values: [...TABS] })`));
  put(web, "hooks/useGenericTab.ts", `import { useTabParam } from "@semi/ui";\nexport function useGenericTab<T extends string>(values: readonly [T, ...T[]]) {\n  return useTabParam<T>(values[0], { values });\n}\n`);
  deepTabs(web, "i", `import { useGenericTab } from "@/hooks/useGenericTab";`, `useGenericTab(["a"] as const)`);
  // negative: a wrapper that does not call useTabParam
  put(web, "app/d/page.tsx", viewPage("@/components/dView"));
  put(web, "components/dView.tsx", TABS_VIEW(`import { useLocalTab } from "@/hooks/useLocalTab";`, `useLocalTab("a")`));
  const hits = checkIssues(root, "tab-url");
  assert.deepEqual(hits.map((h) => h.file), ["app/d/page.tsx"]);
  assert.equal(hits[0].warnOnly, true);
  rmSync(root, { recursive: true });
});

test("#341 tab-url: a hook in a sibling file the page renders counts; an unimported sibling does not; a wrapper past depth 3 is read and hashed", () => {
  const { root, web } = cleanApp();
  put(web, "hooks/useLinkedTab.ts", `import { useTabParam } from "@semi/ui";\nexport const useLinkedTab = (d: string) => useTabParam("tab", d);\n`);
  // e1 renders ETabs (own) + EShell (shared by e1..e3, so not part of e1's own files); the hook is called in EShell
  put(web, "components/e/EShell.tsx", `import { useLinkedTab } from "@/hooks/useLinkedTab";\nexport function EShell({ children }) { useLinkedTab("a"); return <section>{children}</section>; }\n`);
  put(web, "components/e/ETabs.tsx", `import { PillTabs } from "@semi/ui";\nexport function ETabs({ tab, setTab }) { return <PillTabs label="Mục" value={tab} onChange={setTab} items={[{ key: "a", label: "A" }]} />; }\n`);
  put(web, "app/e1/page.tsx", `import { EShell } from "@/components/e/EShell";\nimport { ETabs } from "@/components/e/ETabs";\nexport default function P() { return <EShell><ETabs tab="a" setTab={() => {}} /></EShell>; }\n`);
  for (const n of ["e2", "e3"]) put(web, `app/${n}/page.tsx`, `import { EShell } from "@/components/e/EShell";\nexport default function P() { return <EShell />; }\n`);
  // negative: the hook is in a file of the folder that nothing imports
  put(web, "components/f/Orphan.tsx", `import { useTabParam } from "@semi/ui";\nexport function Orphan() { useTabParam("tab", "a"); return null; }\n`);
  put(web, "components/f/FTabs.tsx", `import { PillTabs } from "@semi/ui";\nexport function FTabs({ tab, setTab }) { return <PillTabs label="Mục" value={tab} onChange={setTab} items={[{ key: "a", label: "A" }]} />; }\n`);
  put(web, "app/f/page.tsx", `import { FTabs } from "@/components/f/FTabs";\nexport default function P() { return <FTabs tab="a" setTab={() => {}} />; }\n`);
  assert.deepEqual(checkIssues(root, "tab-url").map((h) => h.file), ["app/f/page.tsx"]);
  // depth: page -> V1 -> V2 -> V3 (the tab strip, depth 3) -> hook (depth 4, past MAX_DEPTH, read as the definition)
  deepTabs(web, "g", `import { useDeep } from "@/hooks/useDeep";`, `useDeep("a")`);
  put(web, "hooks/useDeep.ts", `import { useTabParam } from "@semi/ui";\nexport const useDeep = (d: string) => useTabParam("tab", d);\n`);
  assert.deepEqual(checkIssues(root, "tab-url").map((h) => h.file), ["app/f/page.tsx"]);
  const before = fingerprint(web);
  put(web, "hooks/useDeep.ts", `import { useState } from "react";\nexport const useDeep = (d: string) => useState(d);\n`);
  assert.notEqual(fingerprint(web), before, "the definition file read past depth 3 is hashed");
  assert.deepEqual(checkIssues(root, "tab-url").map((h) => h.file).sort(), ["app/f/page.tsx", "app/g/page.tsx"], "and the audit follows the edit");
  rmSync(root, { recursive: true });
});

const FORM_VIEW = `import { DataTable, Field, FormActions } from "@semi/ui";\nexport function NewTaskForm({ rows }) {\n  return <form><Field label="Tên" /><DataTable label="Đã chọn" rows={rows} columns={[]} /><FormActions /></form>;\n}\n`;
const pageOf = (view, name) => `import { ${name} } from "${view}";\nexport default function P() { return <${name} rows={[]} />; }\n`;

test("#341 subpage-toolbar: a form page with a table is no list page; search <form>, a create Modal with FormActions, a legacy list with <form> stay reported", () => {
  const { root, web } = cleanApp();
  put(web, "app/tasks/new/page.tsx", pageOf("@/components/NewTaskForm", "NewTaskForm"));
  put(web, "components/NewTaskForm.tsx", FORM_VIEW);
  // a useUnsavedGuard call alone is a form signal
  put(web, "app/tasks/edit/page.tsx", pageOf("@/components/EditTask", "EditTask"));
  put(web, "components/EditTask.tsx", `import { DataTable, useUnsavedGuard } from "@semi/ui";\nexport function EditTask({ rows }) { useUnsavedGuard(true); return <DataTable label="x" rows={rows} columns={[]} />; }\n`);
  // negatives
  put(web, "app/people/page.tsx", pageOf("@/components/People", "People"));
  put(web, "components/People.tsx", `import { DataTable } from "@semi/ui";\nexport function People({ rows }) { return <><form role="search"><input name="q" /></form><DataTable label="Người" rows={rows} columns={[]} /></>; }\n`);
  put(web, "app/orders/page.tsx", pageOf("@/components/Orders", "Orders"));
  put(web, "components/Orders.tsx", `import { DataTable, FormActions, Modal } from "@semi/ui";\nexport function Orders({ rows }) { return <><Modal open onClose={() => {}} title="Tạo"><FormActions /></Modal><DataTable label="Đơn" rows={rows} columns={[]} /></>; }\n`);
  // a Field row is a filter bar as often as a form; a useUnsavedGuard next to a create Drawer guards the Drawer's form
  put(web, "app/trade/page.tsx", pageOf("@/components/Trade", "Trade"));
  put(web, "components/Trade.tsx", `import { DataTable, Field } from "@semi/ui";\nexport function Trade({ rows }) { return <><Field label="Quốc gia"><input /></Field><DataTable label="Đối tác" rows={rows} columns={[]} /></>; }\n`);
  put(web, "app/keys/page.tsx", pageOf("@/components/Keys", "Keys"));
  put(web, "components/Keys.tsx", `import { DataTable, Drawer, Field, FormActions, useUnsavedGuard } from "@semi/ui";\nexport function Keys({ rows }) { useUnsavedGuard(false); return <><Drawer open onClose={() => {}} title="Tạo"><Field label="Tên"><input /></Field><FormActions /></Drawer><DataTable label="Key" rows={rows} columns={[]} /></>; }\n`);
  // a create form written as a component of the same file and rendered inside an overlay
  put(web, "app/staff/page.tsx", pageOf("@/components/Staff", "Staff"));
  put(web, "components/Staff.tsx", `import { DataTable, FormActions, Modal } from "@semi/ui";\nfunction CreateForm() { return <form><FormActions /></form>; }\nexport function Staff({ rows }) { return <><Modal open onClose={() => {}} title="Tạo"><CreateForm /></Modal><DataTable label="Nhân viên" rows={rows} columns={[]} /></>; }\n`);
  // the same create form with other signatures: `() => (` body, inline-typed props, a return type, React.FC
  const forms = {
    arrow: `const CreateForm = () => (<form><FormActions /></form>);`,
    typed: `function CreateForm({ onDone }: { onDone: () => void }) { return <form><FormActions /></form>; }`,
    ret: `function CreateForm(p: Props): JSX.Element { return <form><FormActions /></form>; }`,
    fc: `const CreateForm: React.FC = () => { return <form><FormActions /></form>; };`,
    memo: `const CreateForm = memo(function CreateForm() { return <form><FormActions /></form>; });`,
  };
  for (const [k, decl] of Object.entries(forms)) {
    put(web, `app/s-${k}/page.tsx`, pageOf(`@/components/S${k}`, "S"));
    put(web, `components/S${k}.tsx`, `import { DataTable, FormActions, Modal } from "@semi/ui";\ntype Props = { a?: string };\n${decl}\nexport function S({ rows }) { return <><Modal open onClose={() => {}} title="Tạo"><CreateForm /></Modal><DataTable label="x" rows={rows} columns={[]} /></>; }\n`);
  }
  // a Field type or identifier is no form signal
  put(web, "app/fields/page.tsx", pageOf("@/components/Fields", "Fields"));
  put(web, "components/Fields.tsx", `import { DataTable } from "@semi/ui";\ntype Field = { id: string };\nexport function Fields({ rows }: { rows: Field[] }) { return <DataTable label="Trường" rows={rows} columns={[]} />; }\n`);
  // a legacy list in page.tsx: <form alone does not clear it, it stays blocking
  put(web, "app/legacy/page.tsx", `export default function P({ rows = [] }) { return <form><ul>{rows.map((r) => <li key={r} />)}</ul></form>; }\n`);
  const issues = toolbarIssues(root);
  assert.deepEqual(issues.map((i) => i.file).sort(), ["app/fields/page.tsx", "app/keys/page.tsx", "app/legacy/page.tsx", "app/orders/page.tsx", "app/people/page.tsx", "app/s-arrow/page.tsx", "app/s-fc/page.tsx", "app/s-memo/page.tsx", "app/s-ret/page.tsx", "app/s-typed/page.tsx", "app/staff/page.tsx", "app/trade/page.tsx"]);
  assert.equal(issues.find((i) => i.file === "app/legacy/page.tsx").warnOnly, undefined, "legacy floor: still blocking");
  const a = auditProject(root).apps[0];
  assert.match(a.questions.find((q) => q.id === "page-headers-and-wrappers").question, /12\/12 list pages without/, "the form pages leave the question's counts");
  assert.ok(a.structure.listPagesCount >= 14, "list / isList stay: the form pages are still list pages for the other checks");
  rmSync(root, { recursive: true });
});

test("#341 subpage-toolbar: // semi-check-allow subpage-toolbar: <reason> moves the page to kept with its reason (also a legacy one); no reason does not count", () => {
  const { root, web } = cleanApp();
  put(web, "app/import/page.tsx", pageOf("@/components/import/Report", "Report"));
  put(web, "components/import/Report.tsx", `import { DataTable } from "@semi/ui";\n// semi-check-allow subpage-toolbar: wizard result step, a toolbar would be wrong\nexport function Report({ rows }) { return <DataTable label="Kết quả" rows={rows} columns={[]} />; }\n`);
  put(web, "app/people/page.tsx", pageOf("@/components/People", "People"));
  put(web, "components/People.tsx", `import { DataTable } from "@semi/ui";\n// semi-check-allow subpage-toolbar:\nexport function People({ rows }) { return <DataTable label="Người" rows={rows} columns={[]} />; }\n`);
  // a legacy page.tsx list: the allow comment, like keep, clears the blocking finding too
  put(web, "app/old/page.tsx", `// semi-check-allow subpage-toolbar: one-off import log\nexport default function P({ rows = [] }) { return <ul>{rows.map((r) => <li key={r} />)}</ul>; }\n`);
  // a legacy list whose toolbar is in a child file (1.6.0 still flags it): the allow comment clears it too
  put(web, "app/bar/page.tsx", `import { Bar } from "@/components/Bar";\n// semi-check-allow subpage-toolbar: toolbar lives in the child on purpose\nexport default function P({ rows = [] }) { return <><Bar /><ul>{rows.map((r) => <li key={r} />)}</ul></>; }\n`);
  put(web, "components/Bar.tsx", `import { SubpageToolbar } from "@semi/ui";\nexport function Bar() { return <SubpageToolbar />; }\n`);
  put(web, "app/bar2/page.tsx", `import { Bar } from "@/components/Bar";\nexport default function P({ rows = [] }) { return <><Bar /><ul>{rows.map((r) => <li key={r} />)}</ul></>; }\n`);
  const r = auditProject(root);
  const a = r.apps[0];
  assert.ok(a.kept.some((k) => k.allow && k.file === "app/bar/page.tsx"), "legacy with a child toolbar and the comment is kept");
  assert.ok(toolbarIssues(root).some((i) => i.file === "app/bar2/page.tsx" && !i.warnOnly), "the same page without the comment stays blocking");
  assert.deepEqual(toolbarIssues(root).filter((i) => i.file !== "app/bar2/page.tsx").map((i) => i.file), ["app/people/page.tsx"], "an empty reason does not count");
  assert.deepEqual(a.kept.filter((k) => k.allow).map((k) => `${k.file}|${k.reason}`).sort(), ["app/bar/page.tsx|toolbar lives in the child on purpose", "app/import/page.tsx|wizard result step, a toolbar would be wrong", "app/old/page.tsx|one-off import log"]);
  assert.match(a.questions.find((q) => q.id === "page-headers-and-wrappers").question, /2\/2 list pages without/, "allowed pages leave the count");
  assert.match(formatSummary(r), /semi-check-allow subpage-toolbar.*app\/import\/page\.tsx.*wizard result step/);
  assert.match(formatDetails(r), /`subpage-toolbar` `app\/import\/page\.tsx`: wizard result step, a toolbar would be wrong/);
  rmSync(root, { recursive: true });
});

test("#341 tab-url: in a file without semicolons the local-state hook does not borrow the next hook's useTabParam", () => {
  const { root, web } = cleanApp();
  put(web, "hooks/mixed.ts", `import { useState } from "react"\nimport { useTabParam } from "@semi/ui"\nexport const useLocal = (d: string) => useState(d)\nexport const useLinked = (d: string) => useTabParam("tab", d)\n`);
  // the hooks file is reached by 4 pages of 4: shared, so only the definition body can clear a page
  for (const n of ["j1", "j2", "j3"]) {
    put(web, `app/${n}/page.tsx`, viewPage(`@/components/${n}View`));
    put(web, `components/${n}View.tsx`, TABS_VIEW(`import { useLocal } from "@/hooks/mixed";`, `useLocal("a")`));
  }
  put(web, "app/k/page.tsx", viewPage("@/components/kView"));
  put(web, "components/kView.tsx", TABS_VIEW(`import { useLinked } from "@/hooks/mixed";`, `useLinked("a")`));
  assert.deepEqual(checkIssues(root, "tab-url").map((h) => h.file).sort(), ["app/j1/page.tsx", "app/j2/page.tsx", "app/j3/page.tsx"]);
  rmSync(root, { recursive: true });
});

const SHELL_LAYOUT = (shellTag) => `// fonts: --font-geist\nimport { AppShell } from "@semi/ui";\n` + LAYOUT.replace("<body>", `<body><ThemeProvider>${shellTag}`).replace("</body>", "</AppShell></ThemeProvider></body>");
const MH_CRUMB = `import { Breadcrumb, MinimalHeader, Page } from "@semi/ui";\nexport default function P() {\n  return <Page><MinimalHeader\n    left={<Breadcrumb items={[{ label: "A" }]} />}\n    primary={<b />} /></Page>;\n}\n`;

test("#344 duplicate-breadcrumb: a Breadcrumb in the left of a MinimalHeader (page or imported view) under an AppShell that shows the trail fires warnOnly with file:line; text left, Breadcrumb elsewhere and keep stay clean", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", MH_CRUMB);
  put(web, "app/view/page.tsx", `import { View } from "@/components/View";\nexport default function P() { return <View />; }\n`);
  put(web, "components/View.tsx", MH_CRUMB.replace("function P", "function View").replace("export default", "export"));
  put(web, "app/text/page.tsx", `import { MinimalHeader, Page } from "@semi/ui";\nexport default function P() { return <Page><MinimalHeader left="Cài đặt" primary={<b />} /></Page>; }\n`);
  put(web, "app/none/page.tsx", `import { MinimalHeader, Page } from "@semi/ui";\nexport default function P() { return <Page><MinimalHeader primary={<b />} /></Page>; }\n`);
  put(web, "app/folder/page.tsx", `import { Breadcrumb, MinimalHeader, Page } from "@semi/ui";\nexport default function P() { return <Page><MinimalHeader left="Tệp" primary={<b />} /><Breadcrumb items={[]} /></Page>; }\n`);
  const hits = checkIssues(root, "duplicate-breadcrumb");
  assert.deepEqual(hits.map((h) => h.file).sort(), ["app/orders/page.tsx", "app/view/page.tsx"]);
  assert.ok(hits.every((h) => h.warnOnly === true && h.phase === "structure"));
  assert.equal(hits.find((h) => h.file === "app/orders/page.tsx").where, "app/orders/page.tsx:4");
  assert.equal(hits.find((h) => h.file === "app/view/page.tsx").where, "components/View.tsx:4");
  // warn-only: not counted by the --ci / --verify exit code
  const r = auditProject(root);
  const dup = hits.length;
  assert.equal(totals(r).total - totals(r).blocking >= dup, true);
  assert.ok(!r.apps[0].issues.some((i) => i.check === "duplicate-breadcrumb" && !i.warnOnly));
  // `keep` silences it
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { "duplicate-breadcrumb": "owner wants both" } }));
  assert.deepEqual(checkIssues(root, "duplicate-breadcrumb"), []);
  rmSync(root, { recursive: true });
});

test("#344 duplicate-breadcrumb: header={false}, a header with its own left, an AppHeader-only app and an app with no shell stay clean", () => {
  const { root, web } = cleanApp();
  put(web, "app/orders/page.tsx", MH_CRUMB);
  writeFileSync(join(web, "app/layout.tsx"), SHELL_LAYOUT("<AppShell header={false}>"));
  assert.deepEqual(checkIssues(root, "duplicate-breadcrumb"), []);
  writeFileSync(join(web, "app/layout.tsx"), SHELL_LAYOUT(`<AppShell header={{ left: <Logo /> }}>`));
  assert.deepEqual(checkIssues(root, "duplicate-breadcrumb"), []);
  // control: an inline header without left still shows the trail
  writeFileSync(join(web, "app/layout.tsx"), SHELL_LAYOUT(`<AppShell header={{ actions: <b /> }}>`));
  assert.equal(checkIssues(root, "duplicate-breadcrumb").length, 1);
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\nimport { AppHeader } from "@semi/ui";\n` + LAYOUT.replace("<body>", "<body><ThemeProvider><AppHeader title=\"Studio\" />").replace("</body>", "</ThemeProvider></body>"));
  assert.deepEqual(checkIssues(root, "duplicate-breadcrumb"), []);
  writeFileSync(join(web, "app/layout.tsx"), `// fonts: --font-geist\n` + LAYOUT);
  assert.deepEqual(checkIssues(root, "duplicate-breadcrumb"), []);
  rmSync(root, { recursive: true });
});

test("what the app's user asked to keep stands: `keep` on a setup check, a recorded lint exception", () => {
  const { root, web } = app();
  writeFileSync(join(web, "semi-lint.json"), JSON.stringify({ scan: ["app"], keep: { providers: "the user asked for no theme provider" } }));
  writeFileSync(join(web, "app/page.tsx"), `export default function Page() {\n  // semi-lint-allow no-literal-palette: the user asked for a white page\n  return <main className="bg-white">T</main>;\n}\n`);
  const a = auditProject(root).apps[0];
  assert.ok(!a.issues.some((i) => i.check === "providers"), "kept");
  assert.ok(!a.issues.some((i) => i.file === "app/page.tsx" && i.line === 3 && i.phase !== "structure"), JSON.stringify(a.issues.filter((i) => i.line === 3)));
  rmSync(root, { recursive: true });
});
