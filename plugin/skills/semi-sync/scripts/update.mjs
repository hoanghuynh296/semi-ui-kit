#!/usr/bin/env node
// /semi-sync helper (also `npx semi upgrade`): moves every app that uses @semi/ui to the latest release tag, then lets the
// release it just installed do the rest with its own copy of this script (--resume): the Semi rules block, the release
// migrations (node_modules/@semi/ui/migrations), the list of hand work (semi-upgrade.md, worklist.mjs), lint and tsc. So
// the rules and steps are always the ones of the version the app now has, whatever version the plugin is.
//   update.mjs [--cwd <dir>] [--accept-major]      upgrade
//   update.mjs --finish [--cwd <dir>]              check that every line of semi-upgrade.md is answered, print it, delete it
// What an agent must act on is printed last and short: runs are often read through `tail`.
// A run may stop anywhere (a failed install, a killed shell): semi-upgrade.md says from before the install where the upgrade
// started and how far its migrations are, and the next run goes on from there.
import { existsSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { discoverFrontendApps } from "../../semi-check/scripts/audit.mjs";
import {
  addPackageCommand,
  appFonts,
  askedSemiVersion,
  binHome,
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
  findUp,
  holdsRules,
  pluginVersion,
  semiPackageDir,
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
import { WORKLIST, answersForPr, isComplete, noteProgress, openPoints, readState, restoreWorklist, startWorklist, writeWorklist } from "./worklist.mjs";
import { pluginBehindNotice, renameStep, runningPluginId } from "./plugin-id.mjs";

// Read before the install: npm puts the new release at this very path, and a package manager may delete this file.
const SELF = realpathSync(fileURLToPath(import.meta.url));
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

/** What semi-lint finds in an app by rule (warnings, and the hits a baseline hides), read with the @semi/ui it has now; null: unknown. */
function lintCounts(appDir) {
  const home = binHome(appDir, "semi-lint");
  if (!home) return null;
  const r = runTool("semi-lint", ["--json"], { cwd: appDir, local: home, stdio: "pipe", encoding: "utf8", maxBuffer: 1 << 28 });
  try {
    const out = {};
    const found = JSON.parse(r.stdout);
    for (const w of found.warnings) out[w.rule] = (out[w.rule] ?? 0) + 1;
    for (const [rule, perFile] of Object.entries(found.ratchet)) out[rule] = Object.values(perFile).reduce((a, b) => a + b, 0);
    return out;
  } catch {
    return null;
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

/** Print and wait until it is out: a process that exits at once can lose the end of what it wrote to a pipe. */
const print = (text) => new Promise((done, failed) => process.stdout.write(`${text}\n`, (e) => (e ? failed(e) : done())));

if (finish) {
  const lists = apps.filter((dir) => existsSync(join(dir, WORKLIST)));
  if (!lists.length) console.log(`Không có ${WORKLIST} nào: không còn bản nâng cấp nào dở dang.`);
  for (const appDir of lists) {
    const pkg = semiPackageDir(appDir);
    if (!pkg) {
      exitCode = 1;
      console.log(`${relative(cwd, appDir) || "."}: @semi/ui chưa được cài. Cài các gói của app trước, rồi chạy lại.`);
      continue;
    }
    const open = await openPoints({ appDir, dir: join(pkg, "migrations"), changelog: readFileSync(join(pkg, "CHANGELOG.md"), "utf8"), installed: installedSemiVersion(appDir) });
    const name = relative(cwd, appDir) || ".";
    if (open.length) {
      exitCode = 1;
      console.log(`${name}: chưa xong, còn ${open.length} dòng trong ${WORKLIST}:\n${open.map((o) => `  - ${o}`).join("\n")}`);
    } else {
      await print(`${answersForPr(appDir)}\n\n${name}: xong, xoá ${WORKLIST}. Dán phần trên vào pull request.`);
      rmSync(join(appDir, WORKLIST));
    }
  }
  await print("");
  process.exit(exitCode);
}

/** The installed release's own copy of this script (1.14+), or null. */
const ownScript = (appDir) => {
  const pkgDir = semiPackageDir(appDir);
  const own = pkgDir && join(pkgDir, "plugin", "skills", "semi-sync", "scripts", "update.mjs");
  return own && existsSync(own) ? own : null;
};

/** The command that closes the hand list: the app's own `semi` from 1.14 on (run in the app), this script for an older @semi/ui. */
const finishCommand = (appDir) =>
  ownScript(appDir) ? `${relative(cwd, appDir) ? `cd ${relative(cwd, appDir)} && ` : ""}npx semi upgrade --finish` : `node "${SELF}" --cwd "${cwd}" --finish`;

/** The folder whose AGENTS.md speaks for the app: `cwd`, or the one above it that already holds the Semi block (run inside a monorepo's app). */
const inRepo = Boolean(findUp(cwd, (d) => existsSync(join(d, ".git")))); // outside one, a folder above is not this project's
const rulesRoot = (appDir) => (holdsRules(appDir) || holdsRules(cwd) || !inRepo ? cwd : (findUp(cwd, holdsRules) ?? cwd));

/**
 * Install the latest @semi/ui this app may have. from: the version its code is on, have: the one installed (newer when a workspace
 * shares it and another app was upgraded first). Returns { installed, to, fresh } (fresh: the package was written anew).
 */
function installLatest(appDir, name, kit, from, have) {
  const asked = askedSemiVersion(appDir); // newer than what is installed when package.json came in without an install
  const target = resolveTargetSpec({ range: kit?.semi, handover: true, have: asked && have && cmpSemver(asked, have) > 0 ? asked : have, acceptMajor });
  if (target.nextMajor) console.log(`${name}: có bản major mới @semi/ui ${target.nextMajor} (có thay đổi phá vỡ). Hỏi người dùng; đồng ý thì chạy lại với --accept-major. Lần này chỉ lấy tới ${target.version}.`);
  // Never move @semi/ui backwards: a brand range, a plugin or a SEMI_UI_SOURCE override older than the installed
  // version keeps the installed one. An override whose version cannot be read (no access, short sha) is installed as asked.
  const downgrade = Boolean(have && target.version && cmpSemver(target.version, have) < 0);
  const spec = downgrade ? `${GITHUB_SPEC_BASE}#v${have}` : target.spec;
  if (target.override && !target.version) console.log(`${name}: không đọc được phiên bản của SEMI_UI_SOURCE=${target.spec}: cài như yêu cầu.`);
  if (downgrade && target.override)
    console.log(`${name}: SEMI_UI_SOURCE=${target.spec} là @semi/ui ${target.version}, cũ hơn bản đang cài ${have}: KHÔNG hạ cấp, giữ ${have}.`);
  else if (downgrade && !(kit && !satisfies(have, kit.semi)))
    console.log(
      !target.pluginBehind
        ? `${name}: @semi/ui ${have} không cũ hơn bản phát hành mới nhất (${target.newest}): giữ ${have}.`
        : `${name}: @semi/ui ${have} mới hơn bản plugin ${pluginId} này hỗ trợ (${target.version}): KHÔNG hạ cấp, giữ ${have}. Cập nhật plugin: /plugin marketplace update semi, /plugin update ui-kit@semi, khởi động lại phiên, rồi /semi-sync lại.`,
    );
  else if (downgrade)
    console.log(`${name}: brand ${kit.name} khai báo @semi/ui ${kit.semi}, thấp hơn bản đang cài ${have}: KHÔNG hạ cấp, giữ ${have} (mới nhất là ${target.newest}). Sửa: chạy /semi-brand update trong repo brand (ghi dải ">=X.Y.0 <1.0.0"), phát hành, rồi /semi-sync lại.`);
  else if (target.limited) console.log(`${name}: brand ${kit.name} chỉ hỗ trợ @semi/ui ${kit.semi}: giữ ${target.version} (mới nhất là ${target.newest}). Chạy /semi-brand update trong repo brand, phát hành, rồi /semi-sync lại.`);
  else if (target.pluginBehind && !target.nextMajor) console.log(pluginBehindNotice({ name, id: pluginId, newest: target.newest, version: target.version }));

  console.log(`\n=== ${name}: @semi/ui ${from || "?"} → ${downgrade ? have : spec} ===`);
  // On a downgrade guard the installed copy is kept as it is (reinstalled only when it is missing from node_modules).
  const kept = downgrade && from === have && Boolean(semiPackageDir(appDir));
  const next = downgrade ? have : target.version;
  const upward = Boolean(from && (!next || cmpSemver(next, from) > 0));
  const before = upward ? startWorklist(appDir, from) : null;
  const installed = kept || installSemiUi(appDir, spec);
  const to = installed ? installedSemiVersion(appDir) : target.version;
  if (installed && upward && to && cmpVersion(to, from) <= 0) restoreWorklist(appDir, before);
  if (!installed) {
    exitCode = 1;
    // A list that was there and complete is still the one to answer: nothing changed under it.
    const restored = Boolean(before && isComplete(before) && installedSemiVersion(appDir) === have);
    if (restored) restoreWorklist(appDir, before);
    const appPkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
    const manual = addPackageCommand(appDir, `@semi/ui@${spec}`, { dev: Boolean(appPkg.devDependencies?.["@semi/ui"]) }).cmd;
    console.log(
      `${name}: cài @semi/ui lỗi nên package.json giữ nguyên. Tự chạy trong ${appDir}: ${manual}\n` +
        `Rồi chạy lại /semi-sync: ${restored ? `nó làm tiếp từ ${from}. ${WORKLIST} là việc còn lại của lần nâng cấp trước: vẫn phải làm nốt, đừng xoá` : from ? `nó làm tiếp migration và việc sửa tay từ ${from} (${WORKLIST} giữ chỗ này; bỏ hẳn lần nâng cấp thì xoá file đó)` : "nó làm tiếp phần còn lại"}.`,
    );
  }
  return { installed, to, fresh: installed && !kept };
}

// An install under the old id (#317): say once how to move to ui-kit.
const pluginId = runningPluginId(PLUGIN_ROOT);
const moveStep = renameStep(pluginId);
if (moveStep && !resume) console.log(moveStep);

// Before the first install: apps of a workspace may share one hoisted @semi/ui, which that install changes for all of them. An
// earlier run may have changed it too (for another app, or stopped there): the tag in the app's own package.json is then older
// than what is installed, and says which version its code is on.
const start = new Map(
  (resume ? [] : apps).map((dir) => {
    const [have, asked] = [installedSemiVersion(dir), askedSemiVersion(dir)];
    const from = have && asked && cmpVersion(asked, have) < 0 ? asked : have;
    return [dir, { from, have, lint: from === have ? lintCounts(dir) : null }];
  }),
);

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
  const from = resume ? (resume.from === "?" ? null : resume.from) : start.get(appDir).from;
  const lintBefore = resume ? JSON.parse(process.env.SEMI_LINT_BEFORE || "null") : start.get(appDir).lint;
  let to = resume ? installedSemiVersion(appDir) : from;
  let installed = true;
  if (!resume) {
    const step = installLatest(appDir, name, kit, from, start.get(appDir).have);
    ({ installed, to } = step);
    // The installed release goes on with its own copy of this script, so its rules and its steps are the ones used. Also when
    // the two stand at the same path: after `npx semi upgrade` what runs is still the old release, already loaded.
    const own = installed ? ownScript(appDir) : null;
    if (own && (step.fresh || realpathSync(own) !== SELF)) {
      const env = { ...process.env, SEMI_LINT_BEFORE: JSON.stringify(lintBefore) };
      if (spawnSync(process.execPath, [own, "--cwd", cwd, "--resume", appDir, from ?? "?"], { stdio: "inherit", env }).status !== 0) exitCode = 1;
      // Several apps: each said its part above; name every open list again where the run ends.
      if (apps.length > 1 && existsSync(join(appDir, WORKLIST))) left.push(`${name}: làm nốt ${relative(cwd, join(appDir, WORKLIST))}, rồi: ${finishCommand(appDir)}`);
      continue;
    }
    if (installed && !own && !process.env.SEMI_UI_SOURCE && to && cmpVersion(to, pluginVersion() ?? to) > 0) {
      exitCode = 1;
      left.push(`${name}: đã cài @semi/ui ${to} nhưng gói này không có script nâng cấp của nó, và plugin này (${pluginVersion()}) cũ hơn. Cập nhật plugin ui-kit rồi chạy lại /semi-sync: ${WORKLIST} giữ chỗ.`);
      continue;
    }
  }

  // Rules block: where it already is (the app's own AGENTS.md or the workspace's), else agentRuleDirs picks one. After a failed
  // install a block that is there still describes the version the app has: it stays.
  const top = rulesRoot(appDir);
  for (const d of agentRuleDirs(top, [appDir]))
    if (installed || !holdsRules(d)) wireAgentsMd(d, installed ? to : (from ?? to), d === appDir ? [appDir] : top === cwd ? allApps : discoverFrontendApps(top).filter((dir) => semiPackageDir(dir)));
  if (rulesInBoth(top, appDir))
    console.log(`${name}: khối luật Semi có ở cả AGENTS.md gốc và ${name}/AGENTS.md, nên agent đọc hai lần. Giữ một bản: xoá khối semi-design-system (và semi-brand) ở file gốc nếu không app nào khác cần.`);

  // Everything below needs the new @semi/ui on disk.
  if (!installed) {
    left.push(`${name}: @semi/ui CHƯA được nâng cấp (cài lỗi, xem ở trên).`);
    continue;
  }

  // Where the work goes on: an upgrade that stopped (its state is in semi-upgrade.md), else the version before this install.
  const pkgDir = semiPackageDir(appDir) ?? join(appDir, "node_modules", "@semi", "ui");
  const changelogPath = join(pkgDir, "CHANGELOG.md");
  const noted = readState(appDir);
  const state = noted && to && cmpVersion(to, noted.from) > 0 ? noted : null;
  if (noted && !state) left.push(`${name}: ${WORKLIST} còn từ lần nâng cấp chưa cài được (app vẫn ở ${to}). Bỏ hẳn lần đó thì xoá file.`);
  const begin = state?.from ?? from;
  const migrated = state?.migrated ?? from;
  const upgraded = Boolean(migrated && to && cmpVersion(to, migrated) > 0);
  const listed = existsSync(changelogPath); // a release without a CHANGELOG in its package (tests) has no hand list
  const list = (step, more = []) => writeWorklist({ appDir, dir: join(pkgDir, "migrations"), changelog: readFileSync(changelogPath, "utf8"), from: begin, to, flags: [...flags, ...more], step });
  const flags = [];
  if (!migrated) console.log(`${name}: không biết phiên bản cũ, bỏ qua migration (xem CHANGELOG).`);
  else if (!upgraded) console.log(`${name}: ${state ? `làm tiếp bản nâng cấp từ ${begin}` : "đã ở bản mới nhất"} (${to}).`);
  else {
    if (state && cmpVersion(to, from) <= 0) console.log(`${name}: làm tiếp bản nâng cấp từ ${begin} (${to}).`);
    let sofar = migrated;
    const done = await runMigrations({
      appDir,
      dir: join(pkgDir, "migrations"),
      from: migrated,
      to,
      before: (m) => {
        if (!m.flags.length) return;
        flags.push({ id: `${m.version}/${m.id}`, version: m.version, description: m.description, hits: m.flags.map((f) => ({ file: f.file, line: Number(f.message.match(/\bline (\d+)/)?.[1]) || 0, text: f.message })) });
        // Before its files are written: what it flagged is known only from the old code, and a run that stops must not lose it.
        if (listed) noteProgress(appDir, { from: begin, migrated: sofar, flags });
      },
      after: (m, last) => {
        console.log(`${name}: migration ${m.version} ${m.id} (${m.description}): ${m.changed.length ? m.changed.join(", ") : "không có gì để đổi"}`);
        if (last) sofar = m.version;
        if (listed) noteProgress(appDir, { from: begin, migrated: sofar, flags });
      },
    });
    if (!done.length) console.log(`${name}: các bản ${migrated} → ${to} không có migration.`);
    if (listed) await list("lint");
    else restoreWorklist(appDir, null);
  }

  // Since 1.0 Semi has one look: a style left in semi-lint.json (the 1.0.0 migration removes data-style) is ignored.
  const look = readLookState(appDir);
  if (look.legacyStyle) console.log(`${name}: semi-lint.json / <html> còn style "${look.legacyStyle}" (Semi 1.0 bỏ qua; /semi-check foundation xoá).`);

  // Crossing 1.6.0: an app that sets no text size changes from the 1.4.0 sizes to dense. Say so, and give the one
  // command that keeps the old sizes (data-text-size="legacy" on <html> + "textSize": "legacy" in semi-lint.json).
  const textSizeNote = textSizeDefaultNote(appDir, begin, look.layout);
  if (textSizeNote) console.log(`${name}: ${textSizeNote}`);

  // Re-wire the brand (brand.css import, rules block) and say which fonts the layout still needs (the brand kit's, or
  // the one look's: Geist, font-display falls back to it).
  if (kit) {
    const w = wireBrand(appDir, top, readBrand(appDir).pkg);
    if (!w.ok) exitCode = 1;
  }
  if (look.layout && missingFonts(appDir).length) console.log(`${name}: ${fontHint(look.layout, appFonts(appDir))}`);

  // A newer Semi may bring new lint rules: what they find in code written before is recorded as debt (the baseline
  // shrinks from here as it is fixed); any other growth of the baseline is refused by semi-lint and by semi-lint --ci.
  // tsc (an API the app uses changed and no migration covers it) comes last: it can take minutes, and a run killed there has a
  // complete list.
  // to=?: a run stopped after its last migration, before it could write that lint is next.
  const lintLeft = upgraded || state?.step === "lint" || state?.to === "?";
  let lintRan = !lintLeft;
  let w = null;
  if (lintLeft) {
    const b = runLocal(appDir, "semi-lint", ["--update-baseline", "--accept-new"]);
    if (b.failed) {
      // runTool printed "could not run semi-lint: <error>": nothing was written.
      exitCode = 1;
      console.log(`${name}: semi-lint-baseline.json KHÔNG được ghi (semi-lint không chạy được). Tự chạy trong ${appDir}: npx semi-lint --update-baseline --accept-new`);
    } else if (b.skipped && listed) {
      // A real @semi/ui always brings it: an install that was cut short.
      exitCode = 1;
      left.push(`${name}: semi-lint chưa chạy (không có trong node_modules/.bin). Cài lại các gói rồi chạy lại nâng cấp: nó làm nốt bước này.`);
    } else if (!b.skipped) {
      lintRan = true;
      console.log(`${name}: luật lint mới của ${to}: lỗi cũ được ghi vào semi-lint-baseline.json (sửa dần, baseline chỉ giảm)`);
      if (b.status !== 0) console.log(`${name}: semi-lint còn báo lỗi ngoài baseline (ở trên): sửa bằng /semi-check.`);
    }
  }
  if (listed && (lintLeft || state)) {
    const after = lintLeft ? lintCounts(appDir) : null;
    const before = upgraded && from && cmpVersion(to, from) > 0 ? lintBefore : null; // counted with this release already: not "before"
    const grew = Object.entries(after ?? {}).filter(([rule, n]) => n > (before?.[rule] ?? 0));
    const lint = {
      id: `${to}/lint`,
      version: to,
      text:
        "**What this release's lint finds in older code.** " +
        (!after ? "Its counts could not be read." : before ? "The counts that grew; the baseline now hides some of them." : "The counts before the upgrade are not known: `git diff semi-lint-baseline.json` shows what is new.") +
        " Run `npx semi-lint`, look up the rules in `semi-lint-baseline.json`, and fix them, or say which stay and why.",
      hits: grew.map(([rule, n]) => ({ file: rule, line: 0, text: `${before ? `${before[rule] ?? 0} before, ` : ""}${n} now (npx semi-lint)` })),
    };
    // It wrote the baseline, but its counts could not be read: say where to look instead of nothing.
    if (lintLeft && lintRan && !after) lint.hits = [{ file: "semi-lint-baseline.json", line: 0, text: "git diff shows what is new" }];
    w = await list(lintRan ? null : "lint", lint.hits.length ? [lint] : []);
  }
  if (runLocal(appDir, "tsc", ["--noEmit"]).status !== 0) {
    exitCode = 1;
    left.push(`${name}: tsc còn lỗi (ở trên): sửa các chỗ gọi API đã đổi.`);
  }
  if (w)
    left.push(
      `${name}: @semi/ui ${w.from} → ${to} đã cài, CHƯA xong. Việc sửa tay nằm ở ${relative(cwd, w.path)}${upgraded ? "" : " (đã dò lại, giữ các câu trả lời)"}: ${w.found} mục tìm thấy trong app, ${w.look} mục phải tự nhìn.\n` +
        `  Trả lời từng dòng trong file, rồi: ${finishCommand(appDir)} (semi-lint --ci báo lỗi khi file còn đó).\n` +
        `  Ghi chú đầy đủ khi cần: ${relative(cwd, changelogPath)} (đọc theo số bản, đừng in cả file).`,
    );
}

await print(left.length ? `\n=== CÒN PHẢI LÀM ===\n${left.join("\n")}` : "");
process.exit(exitCode);
