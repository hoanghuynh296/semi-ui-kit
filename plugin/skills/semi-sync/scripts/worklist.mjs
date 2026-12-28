// The hand work of an upgrade, as a file the agent has to answer line by line: `semi-upgrade.md` in the app.
// What a migration cannot rewrite used to be prose inside a CHANGELOG print that ran past what an agent can read (1.13.0:
// 139k characters), so it was skipped or answered from memory. Here every numbered item of "What apps must do" of every
// release in between is one line, with the places in this app it is about (migrations/checks/<version>.mjs). The
// upgrade is over when each line has an answer: `semi upgrade --finish`. `semi-lint --ci` fails while the file exists.
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { scanTargets } from "../../semi-check/scripts/audit.mjs";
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

/** Test files of the app (not in `scan`): *.spec / *.test under the app and, in a monorepo, e2e folders beside it. */
function testFiles(appDir) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 6 || !existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || ["node_modules", "dist", "build", "out", "public"].includes(name)) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p, depth + 1);
      else if (/\.(?:spec|test)\.[cm]?[jt]sx?$/.test(name)) out.push(p);
    }
  };
  walk(appDir, 0);
  return out;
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

/** The opening tags `<Name …>` in `src`, whole (props with nested braces, strings and arrow functions). */
export function openTags(src, name) {
  const out = [];
  for (const m of src.matchAll(new RegExp(`<${name}(?=[\\s/>])`, "g"))) {
    let depth = 0;
    for (let i = m.index + m[0].length; i < src.length; i++) {
      const c = src[i];
      if (c === '"' || c === "'" || c === "`") i = stringEnd(src, i);
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) {
        out.push({ index: m.index, text: src.slice(m.index, i + 1) });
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

/** migrations/checks/<version>.mjs: { [item number]: { find(ctx), zero? } } ({} when the release ships none). */
async function loadChecks(dir, version) {
  const p = join(dir, "checks", `${version}.mjs`);
  return existsSync(p) ? (await import(pathToFileURL(p).href)).checks : {};
}

/**
 * The hand items between `from` and `to`: [{ id, version, text, hits, zero }]. hits: null = no detector (read it and
 * look), [] = looked for and not in this app. zero: a hit left after the work needs a reason.
 */
export async function collectItems({ appDir, dir, changelog, from, to, flags = [] }) {
  const files = scanTargets(appDir).files;
  const ctx = { appDir, files, tests: testFiles(appDir), read: (p) => readFileSync(p, "utf8"), find: finder(appDir) };
  const out = flags.map((f) => ({ id: f.id, version: f.version, text: f.text ?? `${f.description}: what the migration could not change by itself.`, hits: f.hits, zero: false }));
  const sections = changelog
    .split(/^(?=## )/m)
    .map((s) => ({ s, v: changelogVersion(s) }))
    .filter(({ v }) => v && cmpVersion(v, from) > 0 && cmpVersion(v, to) <= 0)
    .sort((a, b) => cmpVersion(a.v, b.v));
  for (const { s, v } of sections) {
    const checks = await loadChecks(dir, v);
    for (const { n, text } of noteItems(s)) {
      const c = checks[n];
      out.push({ id: `${v}#${n}`, version: v, text, hits: c ? c.find(ctx) : null, zero: Boolean(c?.zero) });
    }
  }
  return out;
}

const LINE = /^- \[( |x|-)\] `([^`]+)`/;

/** The answers already in a worklist: { from, to, answers: Map(id → { mark, answer, raw }) } (raw: the item's own lines). */
export function parseWorklist(text) {
  const head = text.match(/<!-- semi-upgrade from=(\S+) to=(\S+) -->/);
  const answers = new Map();
  let id = null;
  for (const line of text.split("\n")) {
    const m = line.match(LINE);
    if (m) answers.set((id = m[2]), { mark: m[1], answer: "", raw: [line] });
    else if (id && /^\s/.test(line)) {
      const a = answers.get(id);
      a.raw.push(line);
      if (/^\s+Answer:/.test(line)) a.answer = line.replace(/^\s+Answer:/, "").trim();
      else if (a.raw.some((l) => /^\s+Answer:/.test(l))) a.answer += " " + line.trim(); // an answer of several lines
    } else id = null;
  }
  return { from: head?.[1] ?? null, to: head?.[2] ?? null, answers };
}

const EYE = {
  id: "eye",
  text:
    "**Compare the pictures.** Same pages, before and after, at 1440, 820 and 375 (`semi shots`, then `semi shots --compare`). " +
    "Open every sheet. A page with an approved picture (`docs/ui-approved/`) must still look like it: a new Semi default that moves, hides or restyles something in it is set back with the component's own prop, or shown to the owner. Answer: the folder of the sheets, and each difference kept with who approved it.",
};

/** The file. Order: what was found in this app, what only a look can tell, then what is not in the app. */
export function renderWorklist({ from, to, items, answers = new Map() }) {
  const row = (it) => {
    const a = answers.get(it.id);
    const hits = it.hits ?? [];
    return [
      `- [${a?.mark ?? " "}] \`${it.id}\` ${it.text}`,
      ...hits.slice(0, MAX_HITS).map((h) => `  - ${h.file}${h.line ? `:${h.line}` : ""} \`${h.text.replaceAll("`", "'")}\``),
      ...(hits.length > MAX_HITS ? [`  - and ${hits.length - MAX_HITS} more: search the app for the same text`] : []),
      `  Answer: ${a?.answer ?? ""}`,
    ].join("\n");
  };
  const found = items.filter((i) => i.hits?.length);
  // What only the first run knew (a migration's flags, the lint counts), and an answered item that is gone from the code.
  const listed = new Set(["eye", ...items.filter((i) => i.hits === null || i.hits.length).map((i) => i.id)]);
  const kept = [...answers].filter(([id]) => !listed.has(id)).map(([, a]) => a.raw.join("\n"));
  const look = items.filter((i) => i.hits === null);
  const none = items.filter((i) => i.hits && !i.hits.length && !answers.has(i.id));
  return [
    `# Upgrade @semi/ui ${from} to ${to}`,
    `<!-- semi-upgrade from=${from} to=${to} -->`,
    "",
    "The migrations have run. This is the rest. Open every place, then answer every line: `[x]` done, `[-]` does not apply or",
    "kept as it was, and after `Answer:` say what you changed, or why not. Then `npx semi upgrade --finish` (or the command the",
    "upgrade printed): it looks again, prints the answers for the pull request and deletes this file. `semi-lint --ci` fails while",
    "the file is here. Do not delete it by hand. How, step by step: `node_modules/@semi/ui/plugin/skills/semi-sync/SKILL.md`.",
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
export async function writeWorklist({ appDir, dir, changelog, from, to, flags }) {
  const path = join(appDir, WORKLIST);
  const old = existsSync(path) ? parseWorklist(readFileSync(path, "utf8")) : null;
  // A second upgrade before the first was finished: the list starts at the first one's old version.
  const start = old?.from && cmpVersion(old.from, from) < 0 ? old.from : from;
  const items = await collectItems({ appDir, dir, changelog, from: start, to, flags });
  writeFileSync(path, renderWorklist({ from: start, to, items, answers: old?.answers }));
  return { path, from: start, found: items.filter((i) => i.hits?.length).length, look: items.filter((i) => i.hits === null).length + 1 };
}

/** What still stands in the way of finishing: one sentence per line of the worklist. */
export async function openPoints({ appDir, dir, changelog }) {
  const { from, to, answers } = parseWorklist(readFileSync(join(appDir, WORKLIST), "utf8"));
  if (!from || !to) return [`${WORKLIST} has lost its first lines: run the upgrade again to write it anew.`];
  const items = new Map((await collectItems({ appDir, dir, changelog, from, to })).map((i) => [i.id, i]));
  const out = [];
  // An item that was "not in this app" and is now.
  for (const it of items.values()) if (it.hits?.length && !answers.has(it.id)) out.push(`${it.id}: now found at ${it.hits[0].file}:${it.hits[0].line}, and it has no line in the list. Run the upgrade again to refresh it.`);
  if (!answers.has("eye")) out.push("eye: the line is gone. Run the upgrade again to refresh the list.");
  for (const [id, { mark, answer }] of answers) {
    const it = items.get(id);
    if (mark === " ") out.push(`${id}: not answered.`);
    else if (answer.length < 8) out.push(`${id}: marked, but "Answer:" does not say what was done or why not.`);
    else if (mark === "x" && it?.zero && it.hits.length) out.push(`${id}: marked done, still at ${it.hits.slice(0, 3).map((h) => `${h.file}:${h.line}`).join(", ")}. Fix it, or mark it [-] with the reason.`);
  }
  return out;
}

/** The answers as a list for the pull request, then the file is gone. */
export function closeWorklist(appDir) {
  const path = join(appDir, WORKLIST);
  const { from, to, answers } = parseWorklist(readFileSync(path, "utf8"));
  rmSync(path);
  return [`## @semi/ui ${from} to ${to}`, "", ...[...answers].map(([id, a]) => `- ${id}: ${a.mark === "x" ? "done" : "not changed"}. ${a.answer}`)].join("\n");
}
