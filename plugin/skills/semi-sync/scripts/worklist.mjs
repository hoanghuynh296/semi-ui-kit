// The hand work of an upgrade, as a file the agent has to answer line by line: `semi-upgrade.md` in the app.
// What a migration cannot rewrite used to be prose inside a CHANGELOG print that ran past what an agent can read (1.13.0:
// 139k characters), so it was skipped or answered from memory. Here every numbered item of "What apps must do" of every
// release in between is one line, with the places in this app it is about (migrations/checks/<version>.mjs). The
// upgrade is over when each line has an answer: `semi upgrade --finish`. `semi-lint --ci` fails while the file exists.
//
// Its first comment is also the state of the upgrade, written before the install, so a run that stops anywhere is taken up by
// the next one (which may be another release's copy of this file: keep the format):
//   <!-- semi-upgrade from=1.12.0 to=1.14.0 migrated=1.14.0 step=lint -->
//   from: the version the hand work starts at. to: "?" until the list is written. migrated: the version up to which the
//   migrations have run (what they flagged stands in the file already). step=lint: the list is there, the release's lint has
//   not run yet.
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { scanTargets } from "../../semi-check/scripts/audit.mjs";
import { findUp } from "../../semi-new-app/scripts/setup.mjs";
import { changelogVersion, cmpVersion } from "./migrate.mjs";

export const WORKLIST = "semi-upgrade.md";
const MAX_HITS = 30;

/** The numbered items of a release's "What apps must do" (their full text), or its one paragraph as item 0 when it asks for something. */
export function noteItems(section) {
  const start = section.indexOf("**What apps must do.**");
  if (start < 0) return [];
  const body = section.slice(start + "**What apps must do.**".length);
  const end = body.search(/\n\*\*(?:What the migration cannot do|Verified|UNVERIFIED)|\n###? /);
  const text = (end < 0 ? body : body.slice(0, end)).trim();
  const items = [...text.matchAll(/^(\d+)\. ([\s\S]*?)(?=\n\d+\. |\s*$(?![\s\S]))/gm)].map((m) => ({ n: +m[1], text: m[2].replace(/\s*\n\s*/g, " ").trim() }));
  if (items.length) return items;
  // "Nothing ..." asks for nothing; any other paragraph is one item.
  return /^(?:Nothing|Run `\/semi-sync`[^.]*\.\s*$)/.test(text) ? [] : [{ n: 0, text: text.replace(/\s*\n\s*/g, " ") }];
}

const TEST_DIRS = ["e2e", "tests", "test", "__tests__", "playwright", "cypress"];
/**
 * Test files of the app (not in `scan`): *.spec / *.test and every code file of a test folder (page objects, helpers), under the
 * app and, in a monorepo, in the test folders beside and above it.
 */
function testFiles(appDir) {
  const out = new Set();
  const walk = (dir, depth, all = false) => {
    if (depth > 6 || !existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || ["node_modules", "dist", "build", "out", "public"].includes(name)) continue;
      const p = join(dir, name);
      const stat = statSync(p, { throwIfNoEntry: false }); // undefined: a link to nothing
      if (stat?.isDirectory()) walk(p, depth + 1, all || TEST_DIRS.includes(name));
      else if (stat && (all ? /\.[cm]?[jt]sx?$/ : /\.(?:spec|test)\.[cm]?[jt]sx?$/).test(name)) out.add(p);
    }
  };
  walk(appDir, 0);
  const top = findUp(appDir, (d) => existsSync(join(d, ".git")));
  for (let d = appDir; top && d !== top; ) {
    d = dirname(d);
    for (const name of TEST_DIRS) walk(join(d, name), 0, true);
  }
  return [...out];
}

/** Every { file, line, text } where `what` is in `files`: a regular expression, or a component name (its opening tags, filtered by keep(props, tag)). */
const finder = (appDir) => (files, what, keep = () => true) => {
  const out = [];
  const at = (p, src, index, text) => ({ file: relative(appDir, p).split(sep).join("/"), line: src.slice(0, index).split("\n").length, text: text.replace(/\s+/g, " ").slice(0, 80) });
  for (const p of files) {
    const src = readFileSync(p, "utf8");
    if (typeof what === "string") {
      for (const t of openTags(src, what)) if (keep(propsOf(t.text), t.text)) out.push(at(p, src, t.index, t.text));
    } else for (const m of src.matchAll(new RegExp(what.source, [...new Set(what.flags + "g")].join("")))) out.push(at(p, src, m.index, m[0]));
  }
  return out;
};

/** The index of the quote that ends the string starting at `i`; `i` itself when it has none (an apostrophe in JSX text). */
function stringEnd(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q && !(q !== "`" && src[j] === "\n")) j += src[j] === "\\" ? 2 : 1;
  return src[j] === q ? j : i;
}

/** The index after the type arguments that start at `i` (`<Order>`, `<Map<string, () => void>>`); `i` when there are none. */
function afterTypeArgs(src, i) {
  if (src[i] !== "<") return i;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '"' || src[j] === "'") j = stringEnd(src, j);
    else if (src[j] === "<") depth++;
    else if (src[j] === ">" && src[j - 1] !== "=" && --depth === 0) return j + 1;
  }
  return i;
}

/** The opening tags `<Name …>` in `src`, whole (props with nested braces, strings and arrow functions), without type arguments. */
export function openTags(src, name) {
  const out = [];
  for (const m of src.matchAll(new RegExp(`<${name}(?=[\\s/><])`, "g"))) {
    let depth = 0;
    const props = afterTypeArgs(src, m.index + m[0].length);
    for (let i = props; i < src.length; i++) {
      const c = src[i];
      if (c === '"' || c === "'" || c === "`") i = stringEnd(src, i);
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) {
        out.push({ index: m.index, text: m[0] + src.slice(props, i + 1) });
        break;
      }
    }
  }
  return out;
}

/** The props an opening tag sets itself (not those of an element inside one of its props). */
export function propsOf(tag) {
  let depth = 0;
  let flat = "";
  for (let i = 0; i < tag.length; i++) {
    const c = tag[i];
    if (c === '"' || c === "'" || c === "`") i = stringEnd(tag, i);
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (!depth) flat += c;
  }
  return new Set([...flat.matchAll(/\s([A-Za-z][\w-]*)/g)].map((m) => m[1]));
}

/** migrations/checks/<version>.mjs: { [item number]: { find(ctx), zero?, look? } } ({} when the release ships none). */
async function loadChecks(dir, version) {
  const p = join(dir, "checks", `${version}.mjs`);
  return existsSync(p) ? (await import(pathToFileURL(p).href)).checks : {};
}

const flagItem = (f) => ({ id: f.id, version: f.version, text: f.text ?? `${f.description}: what the migration could not change by itself.`, hits: f.hits, zero: false, once: true });

/**
 * The hand items between `from` and `to`: [{ id, version, text, hits, zero }]. hits: null = no detector (read it and
 * look), [] = looked for and not in this app. zero: a hit left after the work needs a reason. A check with `look` covers only
 * part of its item: with nothing found the item is still one to look at.
 */
export async function collectItems({ appDir, dir, changelog, from, to, flags = [] }) {
  const files = scanTargets(appDir).files;
  const ctx = { appDir, files, tests: testFiles(appDir), read: (p) => readFileSync(p, "utf8"), find: finder(appDir) };
  const out = flags.map(flagItem);
  const sections = changelog
    .split(/^(?=## )/m)
    .map((s) => ({ s, v: changelogVersion(s) }))
    .filter(({ v }) => v && cmpVersion(v, from) > 0 && cmpVersion(v, to) <= 0)
    .sort((a, b) => cmpVersion(a.v, b.v));
  for (const { s, v } of sections) {
    const checks = await loadChecks(dir, v);
    for (const { n, text } of noteItems(s)) {
      const c = checks[n];
      const hits = c ? c.find(ctx) : null;
      out.push({ id: `${v}#${n}`, version: v, text, hits: hits?.length || !c?.look ? hits : null, zero: Boolean(c?.zero) });
    }
  }
  return out;
}

const HEAD = /<!-- semi-upgrade from=(\S+) to=(\S+)(?: migrated=(\S+))?(?: step=(\S+))? -->/;
const IDS = /<!-- semi-upgrade-lines (.*?) -->/;
// Only the list's own ids: a checklist inside an answer is part of the answer.
const ITEM = /^\s{0,3}- \[([^\]]*)\]\s+`(eye|\d+\.\d+\.\d+[^`\s]*[#/][^`\s]+)`/;
/** Git on Windows may check the file out with CRLF. */
export const lf = (text) => text.replace(/\r\n?/g, "\n");
const ANSWER = /^\s*(?:[-*]\s+)?\**Answer\**\s*:\**/i;
/** What the script itself wrote right under an item: its places (a file, or a lint rule with its count). */
const PLACE = /^  - (?:\S*[./]\S* `[^`]*`|\S+ `[^`]*\(npx semi-lint\)`|and \d+ more: search the app for the same text)$/;
const SECTION = /^## (?:Found in this app|Only a look can tell|Looked for, not in this app)/;
const headLine = ({ from, to, migrated, step }) => `<!-- semi-upgrade from=${from} to=${to} migrated=${migrated}${step ? ` step=${step}` : ""} -->`;

/**
 * A worklist read back: the state in its first comment (from, to, migrated, step; null when it is gone), the ids it was written
 * with, and answers: Map(id → { mark, given, answer, raw }). mark: "x", "-", " " (open), or null when what stands in the brackets
 * (`given`) is none of them. answer: all that stands after "Answer:" up to the next item, blank lines too, and any other line
 * someone wrote under the item. places: the script's own lines under it. raw: all the item's lines.
 */
export function parseWorklist(text) {
  text = lf(text);
  const head = text.match(HEAD);
  const answers = new Map();
  let a = null;
  for (const line of text.split("\n")) {
    const m = line.match(ITEM);
    if (m) {
      const given = m[1].trim().toLowerCase();
      answers.set(m[2], (a = { mark: given === "" ? " " : ["x", "-"].includes(given) ? given : null, given: m[1], answer: null, places: [], loose: [], raw: [line] }));
    } else if (SECTION.test(line)) a = null;
    else if (a) {
      a.raw.push(line);
      if (a.answer) a.answer.push(line);
      else if (ANSWER.test(line)) a.answer = [line.replace(ANSWER, "")];
      else if (!a.loose.length && PLACE.test(line)) a.places.push(line);
      else if (line.trim()) a.loose.push(line.trim());
    }
  }
  for (const it of answers.values()) {
    it.answer = [...it.loose, (it.answer ?? []).join("\n").trim()].filter(Boolean).join("\n");
    delete it.loose;
    it.raw = it.raw.join("\n").trimEnd();
  }
  return { from: head?.[1] ?? null, to: head?.[2] ?? null, migrated: head ? (head[3] ?? head[2]) : null, step: head?.[4] ?? null, ids: text.match(IDS)?.[1].split(" ") ?? [], answers };
}

/** The unfinished upgrade of an app: { from, to, migrated, step }, or null when there is none (or its first lines are gone). */
export function readState(appDir) {
  const path = join(appDir, WORKLIST);
  if (!existsSync(path)) return null;
  const { from, to, migrated, step } = parseWorklist(readFileSync(path, "utf8"));
  return from ? { from, to, migrated, step } : null;
}

/** Whether a list's text is that of an upgrade that only waits for its answers. */
export const isComplete = (text) => {
  const { from, to, step } = parseWorklist(text);
  return Boolean(from) && to !== "?" && !step;
};

/** Before the install: note where the upgrade starts, so that a run that stops anywhere is not lost. Returns the file as it was (null: none). */
export function startWorklist(appDir, from) {
  const path = join(appDir, WORKLIST);
  const before = existsSync(path) ? readFileSync(path, "utf8") : null;
  const old = readState(appDir);
  // On top of an unfinished upgrade: its start and its answers stay.
  const line = headLine({ from: old && cmpVersion(old.from, from) < 0 ? old.from : from, to: "?", migrated: old?.migrated ?? from });
  if (old) writeFileSync(path, before.replace(HEAD, () => line));
  else
    writeFileSync(
      path,
      `# Upgrade @semi/ui ${from}: not finished\n${line}\n\n` +
        "The upgrade stopped before it could list the hand work. Run it again (/semi-sync, or `npm install` and then `npx semi upgrade`): it goes on from here. Only when\n" +
        "the upgrade is given up and package.json is back on the old version, delete this file.\n" +
        (before === null ? "" : `\n${before}`),
    );
  return before;
}

/** While the migrations run: `migrated` is done, and what they flagged stands in the file (known only now: they changed the code). */
export function noteProgress(appDir, { from, migrated, flags }) {
  const path = join(appDir, WORKLIST);
  if (!readState(appDir)) startWorklist(appDir, from);
  let text = lf(readFileSync(path, "utf8"));
  const { answers } = parseWorklist(text);
  text = text.replace(HEAD, () => headLine({ from: readState(appDir).from, to: "?", migrated }));
  for (const f of flags) {
    const a = answers.get(f.id);
    const lines = itemLines(flagItem(f), a);
    text = a ? text.replace(a.raw, () => lines) : `${text.trimEnd()}\n\n${lines}\n`;
  }
  writeFileSync(path, text);
}

/** Nothing newer was installed: the file is again what startWorklist found. */
export function restoreWorklist(appDir, before) {
  if (before === null) rmSync(join(appDir, WORKLIST), { force: true });
  else writeFileSync(join(appDir, WORKLIST), before);
}

const EYE = {
  id: "eye",
  text:
    "**Compare the pictures.** Same pages, before and after, at 1440, 820 and 375 (`semi shots`, then `semi shots --compare`). " +
    "Open every sheet. A page with an approved picture (`docs/ui-approved/`) must still look like it: a new Semi default that moves, hides or restyles something in it is set back with the component's own prop, or shown to the owner. Answer: the folder of the sheets, and each difference kept with who approved it.",
};

/** An item as it stands in the file: the question, its places, the answer. */
function itemLines(it, a) {
  const hits = it.hits ?? [];
  const places = [
    ...hits.slice(0, MAX_HITS).map((h) => `  - ${h.file.replaceAll(" ", "%20")}${h.line ? `:${h.line}` : ""} \`${h.text.replace(/\s+/g, " ").replaceAll("`", "'")}\``),
    ...(hits.length > MAX_HITS ? [`  - and ${hits.length - MAX_HITS} more: search the app for the same text`] : []),
  ];
  // A migration that runs again finds less in code it already changed: what it flagged the first time stays.
  const all = it.once && a ? [...new Set([...a.places, ...places])] : places;
  return [`- [${a?.mark ?? " "}] \`${it.id}\` ${it.text}`, ...all, `  Answer: ${a?.answer ?? ""}`].join("\n");
}

/** The file. Order: what was found in this app, what only a look can tell, then what is not in the app. */
export function renderWorklist({ from, to, items, answers = new Map(), ids = [], step = null }) {
  const row = (it) => itemLines(it, answers.get(it.id));
  const found = items.filter((i) => i.hits?.length);
  // What only the first run knew (a migration's flags, the lint counts), and an answered item that is gone from the code.
  const known = new Set(["eye", ...items.map((i) => i.id)]);
  const listed = new Set(["eye", ...items.filter((i) => i.hits === null || i.hits.length).map((i) => i.id)]);
  const kept = [...answers].filter(([id]) => !listed.has(id)).map(([, a]) => a.raw);
  // A line of that kind that someone deleted: its places are lost, the question is not.
  const lost = ids.filter((id) => !known.has(id) && !answers.has(id));
  kept.push(...lost.map((id) => row({ id, text: "**This line was deleted from the list.** Its places are lost: read this release in `node_modules/@semi/ui/CHANGELOG.md`, look for it in the app, then answer.", hits: [] })));
  const all = [...new Set([...[...answers.keys()].filter((id) => !listed.has(id)), ...lost, ...listed])];
  const look = items.filter((i) => i.hits === null);
  const none = items.filter((i) => i.hits && !i.hits.length && !answers.has(i.id));
  return [
    `# Upgrade @semi/ui ${from} to ${to}`,
    headLine({ from, to, migrated: to, step }),
    `<!-- semi-upgrade-lines ${all.join(" ")} -->`,
    "",
    "The migrations have run. This is the rest. Commit this file with the upgrade. Open every place, then answer every line: `[x]`",
    "done, `[-]` does not apply or kept as it was, and after `Answer:` say what you changed, or why not (as many lines as it needs;",
    "a note above it may be lost).",
    "Then `npx semi upgrade --finish` (or the command the upgrade printed): it looks again, prints the answers for the pull request",
    "and deletes this file. `semi-lint --ci` fails while the file is here. Do not delete it by hand. How, step by step:",
    "`node_modules/@semi/ui/plugin/skills/semi-sync/SKILL.md`.",
    "",
    `## Found in this app (${found.length + kept.length})`,
    "",
    ...(found.length + kept.length ? [...kept, ...found.map(row)] : ["None."]),
    "",
    `## Only a look can tell (${look.length + 1})`,
    "",
    row({ ...EYE, hits: [] }),
    ...look.map(row),
    ...(none.length ? ["", `## Looked for, not in this app (${none.length})`, "", "Nothing to do: " + none.map((i) => `\`${i.id}\``).join(", ") + "."] : []),
    "",
  ].join("\n");
}

/** Write (or refresh, keeping the answers of an unfinished one) the worklist of an app. Returns { path, from, found, look }. */
export async function writeWorklist({ appDir, dir, changelog, from, to, flags, step = null }) {
  const path = join(appDir, WORKLIST);
  const old = existsSync(path) ? parseWorklist(readFileSync(path, "utf8")) : null;
  // A second upgrade before the first was finished: the list starts at the first one's old version.
  const start = old?.from && cmpVersion(old.from, from) < 0 ? old.from : from;
  const items = await collectItems({ appDir, dir, changelog, from: start, to, flags });
  const text = renderWorklist({ from: start, to, items, answers: old?.answers, ids: old?.ids, step });
  writeFileSync(path, text);
  const count = (heading) => Number(text.match(new RegExp(`^## ${heading} \\((\\d+)\\)`, "m"))[1]);
  return { path, from: start, found: count("Found in this app"), look: count("Only a look can tell") };
}

/** What still stands in the way of finishing: one sentence per line of the worklist. installed: the @semi/ui the app has now. */
export async function openPoints({ appDir, dir, changelog, installed = null }) {
  const { from, to, step, ids, answers } = parseWorklist(readFileSync(join(appDir, WORKLIST), "utf8"));
  if (!from) return [`${WORKLIST} has lost its first lines (the <!-- semi-upgrade … --> comments): put them back from git, then finish.`];
  if (to === "?" || step) return [`the upgrade from ${from} stopped before its list was complete. Run it again: it goes on where it stopped.`];
  if (installed && installed !== to) return [`the list is for ${to}, the app has ${installed}. ${cmpVersion(installed, to) > 0 ? "Run the upgrade again: it does the rest and keeps the answers." : `Install ${to} again, or, when the upgrade is given up, delete ${WORKLIST}.`}`];
  const items = new Map((await collectItems({ appDir, dir, changelog, from, to })).map((i) => [i.id, i]));
  const out = [];
  // An item that was "not in this app" and is now.
  for (const it of items.values()) if (it.hits?.length && !answers.has(it.id) && !ids.includes(it.id)) out.push(`${it.id}: now found at ${it.hits[0].file}:${it.hits[0].line}, and it has no line in the list. Run the upgrade again to refresh it.`);
  const asked = new Set(["eye", ...ids, ...[...items.values()].filter((i) => i.hits === null).map((i) => i.id)]);
  for (const id of asked) if (!answers.has(id) && !(items.get(id)?.hits && !items.get(id).hits.length)) out.push(`${id}: its line is gone. Run the upgrade again to put it back.`);
  for (const [id, { mark, given, answer }] of answers) {
    const it = items.get(id);
    if (mark === null) out.push(`${id}: "[${given}]" is no mark. Use [x] (done) or [-] (does not apply, or kept).`);
    else if (mark === " ") out.push(`${id}: not answered.`);
    else if (answer.length < 8) out.push(`${id}: marked, but "Answer:" does not say what was done or why not.`);
    else if (mark === "x" && it?.zero && it.hits?.length) out.push(`${id}: marked done, still at ${it.hits.slice(0, 3).map((h) => `${h.file}:${h.line}`).join(", ")}. Fix it, or mark it [-] with the reason.`);
  }
  return out;
}

/** The answers as a list for the pull request. The caller deletes the file once they are printed. */
export function answersForPr(appDir) {
  const { from, to, answers } = parseWorklist(readFileSync(join(appDir, WORKLIST), "utf8"));
  return [`## @semi/ui ${from} to ${to}`, "", ...[...answers].map(([id, a]) => `- ${id}: ${a.mark === "x" ? "done" : "not changed"}. ${a.answer.replace(/\n(?=.)/g, "\n  ")}`)].join("\n");
}
