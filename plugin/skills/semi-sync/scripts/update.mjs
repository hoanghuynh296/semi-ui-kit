#!/usr/bin/env node
// /semi-sync helper (also `npx semi upgrade`): moves every app that uses @semi/ui to the latest release tag, then lets the
// release it just installed do the rest with its own copy of this script (--resume): the Semi rules block, the release
// migrations (node_modules/@semi/ui/migrations), the list of hand work (semi-upgrade.md, worklist.mjs), lint and tsc. So
// the rules and steps are always the ones of the version the app now has, whatever version the plugin is.
//   update.mjs [--cwd <dir>] [--accept-major]      upgrade
//   update.mjs --finish [--cwd <dir>]              check that every line of semi-upgrade.md is answered, print it, delete it
// What an agent must act on is printed last and short: runs are often read through `tail`.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { discoverFrontendApps } from "../../semi-check/scripts/audit.mjs";
import {
  addPackageCommand,
  appFonts,
  cmpSemver,
  GITHUB_SPEC_BASE,
  gitTags,
  installPackage,
  installSemiUi,
  installedSemiVersion,
  fontHint,
  missingFonts,
  parseGithubSpec,
  PLUGIN_ROOT,
  readBrand,
  readLookState,
  resolveTargetSpec,
  runLocal,
  runTool,
  satisfies,
  agentRuleDirs,
  rulesInBoth,
  wireAgentsMd,
  textSizeDefaultNote,
  wireBrand,
} from "../../semi-new-app/scripts/setup.mjs";
import { cmpVersion, runMigrations } from "./migrate.mjs";
import { WORKLIST, closeWorklist, openPoints, writeWorklist } from "./worklist.mjs";
import { pluginBehindNotice, renameStep, runningPluginId } from "./plugin-id.mjs";

let cwd = process.cwd();
const argv = process.argv.slice(2);
let acceptMajor = false;
let finish = false;
let resume = null; // { app, from }: the second half, run by the release the first half installed
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--cwd" && argv[i + 1]) cwd = resolve(argv[++i]);
  else if (argv[i] === "--accept-major") acceptMajor = true;
  else if (argv[i] === "--finish") finish = true;
  else if (argv[i] === "--resume" && argv[i + 2]) resume = { app: resolve(argv[++i]), from: argv[++i] };
  else if (!(i === 0 && argv[i] === "upgrade")) {
    // --help, or a mistyped flag: never start an upgrade the caller did not ask for.
    const help = ["--help", "-h"].includes(argv[i]);
    console.log(`${help ? "" : `Không hiểu "${argv[i]}".\n`}semi upgrade [--cwd <dir>] [--accept-major]   cài @semi/ui mới nhất, chạy migration, ghi việc sửa tay vào ${WORKLIST}
semi upgrade --finish [--cwd <dir>]         kiểm tra từng dòng của ${WORKLIST}, in ra cho pull request rồi xoá file`);
    process.exit(help ? 0 : 2);
  }
}

/** What semi-lint finds in an app by rule (warnings, and the hits a baseline hides), read with the @semi/ui it has now. */
function lintCounts(appDir) {
  if (!existsSync(join(appDir, "node_modules", ".bin", "semi-lint")) && process.platform !== "win32") return {};
  const r = runTool("semi-lint", ["--json"], { cwd: appDir, local: true, stdio: "pipe", encoding: "utf8" });
  try {
    const out = {};
    const found = JSON.parse(r.stdout);
    for (const w of found.warnings) out[w.rule] = (out[w.rule] ?? 0) + 1;
    for (const [rule, perFile] of Object.entries(found.ratchet)) out[rule] = Object.values(perFile).reduce((a, b) => a + b, 0);
    return out;
  } catch {
    return {};
  }
}

const allApps = discoverFrontendApps(cwd).filter((dir) => {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  return Boolean(pkg.dependencies?.["@semi/ui"] || pkg.devDependencies?.["@semi/ui"]);
});
const apps = resume ? allApps.filter((dir) => resolve(dir) === resume.app) : allApps;
if (!apps.length) {
  console.error(`Không có app nào dùng @semi/ui dưới ${cwd}. App có sẵn: /semi-check. App mới: /semi-new-app.`);
  process.exit(1);
}

let exitCode = 0;
const left = []; // the last lines of the run: what is still to do

if (finish) {
  const lists = apps.filter((dir) => existsSync(join(dir, WORKLIST)));
  if (!lists.length) console.log(`Không có ${WORKLIST} nào: không còn bản nâng cấp nào dở dang.`);
  for (const appDir of lists) {
    const pkg = join(appDir, "node_modules", "@semi", "ui");
    const open = await openPoints({ appDir, dir: join(pkg, "migrations"), changelog: readFileSync(join(pkg, "CHANGELOG.md"), "utf8") });
    const name = relative(cwd, appDir) || ".";
    if (open.length) {
      exitCode = 1;
      console.log(`${name}: chưa xong, còn ${open.length} dòng trong ${WORKLIST}:\n${open.map((o) => `  - ${o}`).join("\n")}`);
    } else console.log(`${closeWorklist(appDir)}\n\n${name}: xong, đã xoá ${WORKLIST}. Dán phần trên vào pull request.`);
  }
  process.exit(exitCode);
}

/** The command that closes the hand list: the app's own `semi` from 1.14 on, this script for an older @semi/ui. */
const finishCommand = (pkgDir) =>
  existsSync(join(pkgDir, "plugin", "skills", "semi-sync", "scripts", "update.mjs")) ? "npx semi upgrade --finish" : `node "${fileURLToPath(import.meta.url)}" --cwd "${cwd}" --finish`;

/** Install the latest @semi/ui this app may have. Returns { installed, to }. */
function installLatest(appDir, name, kit, from) {
  const target = resolveTargetSpec({ range: kit?.semi, handover: true });
  // Never move @semi/ui backwards: a brand range, a plugin or a SEMI_UI_SOURCE override older than the installed
  // version keeps the installed one. An override whose version cannot be read (no access, short sha) is installed as asked.
  const downgrade = Boolean(from && target.version && cmpSemver(target.version, from) < 0);
  const spec = downgrade ? `${GITHUB_SPEC_BASE}#v${from}` : target.spec;
  if (target.override && !target.version) console.log(`${name}: không đọc được phiên bản của SEMI_UI_SOURCE=${target.spec}: cài như yêu cầu.`);
  if (downgrade && target.override)
    console.log(`${name}: SEMI_UI_SOURCE=${target.spec} là @semi/ui ${target.version}, cũ hơn bản đang cài ${from}: KHÔNG hạ cấp, giữ ${from}.`);
  else if (downgrade && !(kit && !satisfies(from, kit.semi)))
    console.log(
      !target.pluginBehind
        ? `${name}: @semi/ui ${from} không cũ hơn bản phát hành mới nhất (${target.newest}): giữ ${from}.`
        : `${name}: @semi/ui ${from} mới hơn bản plugin ${pluginId} này hỗ trợ (${target.version}): KHÔNG hạ cấp, giữ ${from}. Cập nhật plugin: /plugin marketplace update semi, /plugin update ui-kit@semi, khởi động lại phiên, rồi /semi-sync lại.`,
    );
  else if (downgrade)
    console.log(`${name}: brand ${kit.name} khai báo @semi/ui ${kit.semi}, thấp hơn bản đang cài ${from}: KHÔNG hạ cấp, giữ ${from} (mới nhất là ${target.newest}). Sửa: chạy /semi-brand update trong repo brand (ghi dải ">=X.Y.0 <1.0.0"), phát hành, rồi /semi-sync lại.`);
  else if (target.limited) console.log(`${name}: brand ${kit.name} chỉ hỗ trợ @semi/ui ${kit.semi}: giữ ${target.version} (mới nhất là ${target.newest}). Chạy /semi-brand update trong repo brand, phát hành, rồi /semi-sync lại.`);
  else if (target.pluginBehind) console.log(pluginBehindNotice({ name, id: pluginId, newest: target.newest, version: target.version }));

  console.log(`\n=== ${name}: @semi/ui ${from || "?"} → ${downgrade ? from : spec} ===`);
  // On a downgrade guard the installed copy is kept as it is (reinstalled only when it is missing from node_modules).
  let installed = downgrade && existsSync(join(appDir, "node_modules", "@semi", "ui", "package.json")) ? true : installSemiUi(appDir, spec);
  if (!installed) {
    exitCode = 1;
    const appPkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
    const manual = addPackageCommand(appDir, `@semi/ui@${spec}`, { dev: Boolean(appPkg.devDependencies?.["@semi/ui"]) }).cmd;
    console.log(
      `${name}: cài @semi/ui lỗi nên package.json giữ nguyên. Tự chạy trong ${appDir}: ${manual}\n` +
        `Rồi chạy lại /semi-sync để có CHANGELOG, migration và tsc. Các bước không cần bản cài vẫn chạy bên dưới.`,
    );
  }
  return { installed, to: installed ? installedSemiVersion(appDir) : target.version };
}

// An install under the old id (#317): say once how to move to ui-kit.
const pluginId = runningPluginId(PLUGIN_ROOT);
const moveStep = renameStep(pluginId);
if (moveStep && !resume) console.log(moveStep);

for (const appDir of apps) {
  const name = relative(cwd, appDir) || ".";
  // Brand kit first (docs/BRANDS.md): its newest tag, unless that is a major change the user has not accepted; its
  // "semi" range then caps which @semi/ui this app may get.
  const brand = readBrand(appDir);
  if (brand && !resume) {
    const pkgJson = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
    const depSpec = pkgJson.dependencies?.[brand.pkg] ?? pkgJson.devDependencies?.[brand.pkg];
    const gh = depSpec ? parseGithubSpec(depSpec) : null;
    const current = brand.kit ? JSON.parse(readFileSync(join(brand.dir, "package.json"), "utf8")).version : null;
    const tags = gh ? gitTags(gh.url) : null;
    const latest = tags?.length ? tags[tags.length - 1].replace(/^v/, "") : null;
    if (gh && latest && current && cmpSemver(latest, current) <= 0) console.log(`${name}: brand ${brand.pkg} đã mới nhất (${current}).`);
    else if (gh && latest && current && +latest.split(".")[0] > +current.split(".")[0] && !acceptMajor) {
      console.log(`${name}: brand ${brand.pkg} ${current} → ${latest} là bản major (màu / font thương hiệu đổi, giao diện đổi). Hỏi người dùng; đồng ý thì chạy lại với --accept-major. Lần này giữ ${current}.`);
    } else if (depSpec) {
      const next = gh && latest ? `${gh.base}#v${latest}` : depSpec; // file: kits are simply reinstalled
      console.log(`${name}: brand ${brand.pkg} ${current || "?"} → ${latest || "bản mới nhất ở " + depSpec}`);
      const inst = installPackage(appDir, next);
      if (!inst.ok) {
        exitCode = 1;
        console.log(`${name}: không cài được brand ${brand.pkg}. Tự chạy trong ${appDir}: ${inst.cmd ?? addPackageCommand(appDir, next).cmd}`);
      }
    }
  }
  const kit = readBrand(appDir)?.kit ?? null;
  const pkgDir = join(appDir, "node_modules", "@semi", "ui");
  const from = resume ? (resume.from === "?" ? null : resume.from) : installedSemiVersion(appDir);
  const lintBefore = resume ? JSON.parse(process.env.SEMI_LINT_BEFORE || "{}") : lintCounts(appDir);
  let to = installedSemiVersion(appDir);
  let installed = true;
  if (!resume) {
    const step = installLatest(appDir, name, kit, from);
    ({ installed, to } = step);
    // The installed release goes on with its own copy of this script, so its rules and its steps are the ones used.
    const own = join(pkgDir, "plugin", "skills", "semi-sync", "scripts", "update.mjs");
    if (installed && existsSync(own) && realpathSync(own) !== realpathSync(fileURLToPath(import.meta.url))) {
      const env = { ...process.env, SEMI_LINT_BEFORE: JSON.stringify(lintBefore) };
      if (spawnSync(process.execPath, [own, "--cwd", cwd, "--resume", appDir, from ?? "?"], { stdio: "inherit", env }).status !== 0) exitCode = 1;
      // Several apps: each said its part above; name every open list again where the run ends.
      if (apps.length > 1 && existsSync(join(appDir, WORKLIST))) left.push(`${name}: làm nốt ${relative(cwd, join(appDir, WORKLIST))}, rồi: npx semi upgrade --finish`);
      continue;
    }
  }

  // Rules block: where it already is (the app's own AGENTS.md or the workspace's), else agentRuleDirs picks one.
  for (const d of agentRuleDirs(cwd, [appDir])) wireAgentsMd(d, to, d === appDir ? [appDir] : allApps);
  if (rulesInBoth(cwd, appDir))
    console.log(`${name}: khối luật Semi có ở cả AGENTS.md gốc và ${name}/AGENTS.md, nên agent đọc hai lần. Giữ một bản: xoá khối semi-design-system (và semi-brand) ở file gốc nếu không app nào khác cần.`);

  // Everything below needs the new @semi/ui on disk.
  if (!installed) continue;

  const upgraded = Boolean(from && to && cmpVersion(to, from) > 0);
  const flags = [];
  if (!from) console.log(`${name}: không biết phiên bản cũ, bỏ qua migration (xem CHANGELOG).`);
  else if (cmpVersion(to, from) <= 0) console.log(`${name}: đã ở bản mới nhất (${to}).`);
  else {
    const done = await runMigrations({ appDir, dir: join(pkgDir, "migrations"), from, to });
    if (!done.length) console.log(`${name}: các bản ${from} → ${to} không có migration.`);
    for (const m of done) {
      console.log(`${name}: migration ${m.version} ${m.id} (${m.description}): ${m.changed.length ? m.changed.join(", ") : "không có gì để đổi"}`);
      if (m.flags?.length)
        flags.push({ id: `${m.version}/${m.id}`, version: m.version, description: m.description, hits: m.flags.map((f) => ({ file: f.file, line: Number(f.message.match(/\bline (\d+)/)?.[1]) || 0, text: f.message })) });
    }
  }

  // Since 1.0 Semi has one look: a style left in semi-lint.json (the 1.0.0 migration removes data-style) is ignored.
  const look = readLookState(appDir);
  if (look.legacyStyle) console.log(`${name}: semi-lint.json / <html> còn style "${look.legacyStyle}" (Semi 1.0 bỏ qua; /semi-check foundation xoá).`);

  // Crossing 1.6.0: an app that sets no text size changes from the 1.4.0 sizes to dense. Say so, and give the one
  // command that keeps the old sizes (data-text-size="legacy" on <html> + "textSize": "legacy" in semi-lint.json).
  const textSizeNote = textSizeDefaultNote(appDir, from, look.layout);
  if (textSizeNote) console.log(`${name}: ${textSizeNote}`);

  // Re-wire the brand (brand.css import, rules block) and say which fonts the layout still needs (the brand kit's, or
  // the one look's: Geist, font-display falls back to it).
  if (kit) {
    const w = wireBrand(appDir, cwd, readBrand(appDir).pkg);
    if (!w.ok) exitCode = 1;
  }
  if (look.layout && missingFonts(appDir).length) console.log(`${name}: ${fontHint(look.layout, appFonts(appDir))}`);

  // Only checks the upgrade itself (an API the app uses changed and no migration covers it).
  // A newer Semi may bring new lint rules: what they find in code written before is recorded as debt (the baseline
  // shrinks from here as it is fixed); any other growth of the baseline is refused by semi-lint and by semi-lint --ci.
  if (upgraded) {
    const b = runLocal(appDir, "semi-lint", ["--update-baseline", "--accept-new"]);
    if (b.failed) {
      // runTool printed "could not run semi-lint: <error>": nothing was written.
      exitCode = 1;
      console.log(`${name}: semi-lint-baseline.json KHÔNG được ghi (semi-lint không chạy được). Tự chạy trong ${appDir}: npx semi-lint --update-baseline --accept-new`);
    } else if (!b.skipped) {
      console.log(`${name}: luật lint mới của ${to}: lỗi cũ được ghi vào semi-lint-baseline.json (sửa dần, baseline chỉ giảm)`);
      if (b.status !== 0) console.log(`${name}: semi-lint còn báo lỗi ngoài baseline (ở trên): sửa bằng /semi-check.`);
    }
  }
  const tsc = runLocal(appDir, "tsc", ["--noEmit"]).status;
  if (tsc !== 0) {
    exitCode = 1;
    left.push(`${name}: tsc còn lỗi (ở trên): sửa các chỗ gọi API đã đổi.`);
  }

  // The hand work: a file, not a print. A release without a CHANGELOG in its package (tests) has none.
  const changelogPath = join(pkgDir, "CHANGELOG.md");
  if (upgraded && existsSync(changelogPath)) {
    const after = lintCounts(appDir);
    const grew = Object.entries(after).filter(([rule, n]) => n > (lintBefore[rule] ?? 0));
    if (grew.length)
      flags.push({
        id: `${to}/lint`,
        version: to,
        text: "**What this release's lint finds in older code.** The counts that grew; the baseline now hides some of them. Run `npx semi-lint`, look up the rules in `semi-lint-baseline.json`, and fix them, or say which stay and why.",
        hits: grew.map(([rule, n]) => ({ file: rule, line: 0, text: `${lintBefore[rule] ?? 0} before, ${n} now (npx semi-lint)` })),
      });
    const w = await writeWorklist({ appDir, dir: join(pkgDir, "migrations"), changelog: readFileSync(changelogPath, "utf8"), from, to, flags });
    left.push(
      `${name}: @semi/ui ${from} → ${to} đã cài, CHƯA xong. Việc sửa tay nằm ở ${relative(cwd, w.path)}: ${w.found} mục tìm thấy trong app, ${w.look} mục phải tự nhìn.\n` +
        `  Trả lời từng dòng trong file, rồi: ${finishCommand(pkgDir)} (semi-lint --ci báo lỗi khi file còn đó).\n` +
        `  Ghi chú đầy đủ khi cần: ${relative(cwd, changelogPath)} (đọc theo số bản, đừng in cả file).`,
    );
  } else if (existsSync(join(appDir, WORKLIST)) && existsSync(changelogPath) && to) {
    // The upgrade before is not finished: look again, keep its answers.
    const w = await writeWorklist({ appDir, dir: join(pkgDir, "migrations"), changelog: readFileSync(changelogPath, "utf8"), from: to, to, flags });
    left.push(`${name}: bản nâng cấp ${w.from} → ${to} CHƯA xong: làm nốt ${relative(cwd, w.path)} (đã dò lại), rồi: ${finishCommand(pkgDir)}`);
  }
}

if (left.length) console.log(`\n=== CÒN PHẢI LÀM ===\n${left.join("\n")}`);
process.exit(exitCode);
