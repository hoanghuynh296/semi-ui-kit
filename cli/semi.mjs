#!/usr/bin/env node
// `semi`: the Semi docs from the terminal, for agents first (plain markdown out, `--json` for structured output).
//   semi search "bảng có sắp xếp"     which component fits a need (ranked, with why)
//   semi docs DataTable               the component's page: when / instead / import / examples / API / a11y
//   semi example data-table [file]    the example code to start from
//   semi props Button                 props from components.json
//   semi list [--group AI]            every doc by group
//   semi blocks / semi add <block>    page-level blocks; add copies one into the app
//   semi brand [voice|color|logo|brief|tokens]   this app's brand kit (voice, colour use, logo), or its BRAND.md
//   semi logos search <words>         bank, merchant and tech logos: the id to pass <Logo name>
//   semi logos add <id…>              copy those logo files into this app's public/logos
//   semi density <url…>               the density budgets (§4c) measured on rendered pages
//   semi a11y <url…>                  accessibility (§18) checked on rendered pages, in both themes
//   semi shots <url…> --out <dir>     pictures of rendered pages; --compare <before> <after> puts two sets side by side
//   semi upgrade [--finish]           /semi-sync without the plugin: newest @semi/ui, its rules, migrations and hand list
//   semi mcp                          the same tools as an MCP server on stdio
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import * as core from "./core.mjs";
import { KINDS, addLogos, logoLine, logos, searchLogos, usedLogos } from "./logos.mjs";

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--") && !a.includes("=")));
const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const valued = new Set(["--group", "--out", "--kind", "--dir"]);
const args = argv.filter((a, i) => !a.startsWith("--") && !valued.has(argv[i - 1]));
const [cmd, ...rest] = args;
const json = flags.has("--json");

const out = (data, text) => process.stdout.write((json ? JSON.stringify(data, null, 2) : text) + "\n");
const fail = (msg, code = 1) => {
  process.stderr.write(msg + "\n");
  process.exit(code);
};
const need = (doc, name) => doc ?? fail(`No Semi doc for "${name}". Try: semi search "${name}"`);

const HELP = `semi ${core.version()} — Semi Design System docs for agents

  semi search <need…>          which component fits (words in Vietnamese or English)
  semi docs <id|Component>     the component page (markdown)
  semi example <id> [file]     example code (all examples when no file)
  semi props <Component>       props and summary
  semi list [--group <name>]   every doc, by group
  semi blocks                  page-level blocks
  semi add <block> [--out <path>] [--force]   copy a block into this app
  semi brand [topic]           this app's brand: voice | color | logo | brief | tokens (default: BRAND.md)
  semi logos search <words>    find a bank / merchant / tech logo by name or statement spelling (--kind bank|brand|tech)
  semi logos add <id…>         copy logo files into public/logos (--used: the ids in the code; --banks | --brands | --tech | --all; --dir)
  semi density <url…>          density budgets on rendered pages (--width, --theme, --scope; --snippet for a browser tool)
  semi a11y <url…>             contrast, field edges, names, focus, targets on rendered pages, both themes (+ axe-core if installed)
  semi shots <url…> --out <dir>   pictures at 1440, 820, 375 (--width, --theme, --state for a login)
  semi shots --compare <before> <after>   the same pages side by side, what changed marked
  semi upgrade [--finish]      newest @semi/ui with its rules, migrations and list of hand work; --finish checks the list
  semi mcp                     run as an MCP server (stdio)

Add --json for structured output.`;

switch (cmd) {
  case "brand": {
    const r = core.brand(rest[0] ?? "all");
    if (r.error) fail(r.error);
    out(r, r.markdown ?? JSON.stringify(r, null, 2));
    break;
  }
  case "search": {
    const q = rest.join(" ");
    if (!q) fail("semi search <need…>");
    const res = core.search(q);
    out(res, res.length ? res.map((r, i) => `${i + 1}. ${r.title} (${r.id}) — ${r.components.join(", ") || "pattern"}\n   ${r.when}${r.why ? `\n   ↳ ${r.why}` : ""}`).join("\n") + `\n\nNext: semi docs ${res[0].id}` : `Nothing matches "${q}". semi list shows every doc.`);
    break;
  }
  case "docs": {
    const d = need(core.findDoc(rest.join(" ")), rest.join(" "));
    const md = core.docMarkdown(d.id);
    out({ ...d, markdown: md }, md);
    break;
  }
  case "example":
  case "examples": {
    const d = need(core.findDoc(rest[0] ?? ""), rest[0]);
    let ex = core.examples(d.id);
    if (rest[1]) ex = ex.filter((e) => e.file === rest[1]);
    if (!ex.length) fail(`No example "${rest[1]}" in ${d.id}. Examples: ${core.examples(d.id).map((e) => e.file).join(", ")}`);
    out(ex, ex.map((e) => `// ${e.title} — ${e.path}\n${e.code}`).join("\n"));
    break;
  }
  case "props": {
    const c = core.component(rest[0] ?? "") ?? fail(`No export "${rest[0]}". Try: semi search ${rest[0] ?? ""}`);
    out(c, `${c.name} (${c.kind}, ${c.module})\n${c.summary}\n${c.props ? `props: ${c.props.join(", ")}\n` : ""}${c.doc ? `full API: semi docs ${c.name}` : ""}`);
    break;
  }
  case "list": {
    const g = opt("group");
    const groups = [...core.groups()].filter(([name]) => !g || core.normalize(name) === core.normalize(g));
    out(
      Object.fromEntries(groups.map(([name, ds]) => [name, ds.map((d) => ({ id: d.id, title: d.title, components: d.components, when: d.when?.[0] }))])),
      groups.map(([name, ds]) => `## ${name}\n${ds.map((d) => `- ${d.id}: ${d.components.join(", ") || d.title} — ${d.when?.[0] ?? d.description}`).join("\n")}`).join("\n\n"),
    );
    break;
  }
  case "blocks": {
    const bs = core.blocks();
    out(bs.map((b) => ({ id: b.id, title: b.title, description: b.description })), bs.map((b) => `- ${b.id}: ${b.description}`).join("\n") + "\n\nAdd one: semi add <id>");
    break;
  }
  case "add": {
    const b = core.blocks().find((x) => x.id === rest[0]) ?? fail(`No block "${rest[0] ?? ""}". Blocks: ${core.blocks().map((x) => x.id).join(", ")}`);
    const [ex] = core.examples(b.id);
    const target = resolve(opt("out") ?? join(existsSync("src/app") ? "src/app" : "app", b.id, "page.tsx"));
    if (existsSync(target) && !flags.has("--force")) fail(`${target} exists. Pass --force to replace it, or --out <path>.`, 2);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, ex.code);
    out({ block: b.id, file: target }, `Added ${b.title} → ${target}\nReplace the sample data with the app's own; keep the Semi components.`);
    break;
  }
  case "logos": {
    const [sub, ...words] = rest;
    if (sub === "add") {
      const kinds = KINDS.filter((k) => flags.has("--all") || flags.has(k === "tech" ? "--tech" : `--${k}s`));
      const ids = [...words, ...logos().filter((l) => kinds.includes(l.kind)).map((l) => l.id), ...(flags.has("--used") ? usedLogos() : [])];
      if (!ids.length) fail(flags.has("--used") ? 'No <Logo name="…"> found in files that import @semi/ui/logos.' : "semi logos add <id…> | --used | --banks | --brands | --tech | --all");
      const dir = opt("dir") ?? join("public", "logos");
      const r = addLogos(ids, resolve(dir));
      out({ ...r, dir }, `${r.added.length} logo(s) → ${dir}`);
      if (r.unknown.length) fail(`No logo "${r.unknown.join('", "')}". Try: semi logos search ${r.unknown[0]}`);
      break;
    }
    const q = (sub === "search" ? words : rest).join(" ");
    if (!q) fail("semi logos search <words> | semi logos add <id…>");
    const kind = opt("kind");
    if (kind && !KINDS.includes(kind)) fail(`--kind is one of ${KINDS.join(", ")}`);
    const res = searchLogos(q, { kind });
    out(res, res.length ? `${res.map(logoLine).join("\n")}\n\nUse: import { Logo } from "@semi/ui/logos"; <Logo name="${res[0].id}" />\nThen: npx semi logos add ${res[0].id}` : `No logo matches "${q}". Show the name as text; do not draw or hotlink a logo.`);
    break;
  }
  case "density": {
    const { runDensity } = await import("../lint/density.mjs");
    process.exitCode = await runDensity(argv.slice(1));
    break;
  }
  case "a11y": {
    const { runA11y } = await import("../lint/a11y.mjs");
    process.exitCode = await runA11y(argv.slice(1));
    break;
  }
  case "shots": {
    const { runShots } = await import("../lint/shots.mjs");
    process.exitCode = await runShots(argv.slice(1));
    break;
  }
  case "upgrade":
    // The same script /semi-sync runs; it reads its own flags (--cwd, --accept-major, --finish) from the command line.
    await import("../plugin/skills/semi-sync/scripts/update.mjs");
    break;
  case "mcp":
    await import("./mcp.mjs");
    break;
  case undefined:
  case "help":
  case "--help":
    out({ version: core.version() }, HELP);
    break;
  default:
    fail(`Unknown command "${cmd}".\n\n${HELP}`);
}
