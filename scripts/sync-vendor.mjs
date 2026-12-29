#!/usr/bin/env node
// The plugin ships on its own (marketplace source ./plugin), so /semi-check carries copies of the lint and tokens.
// This keeps those copies identical to the sources (/semi-new-app imports the codemod from the same folder), and
// generates the Antigravity forms of the plugin's rules, hooks and MCP config from the Claude Code files.
//   node scripts/sync-vendor.mjs           copy lint/*.mjs + tokens/tokens.json into the plugin
//   node scripts/sync-vendor.mjs --check   exit 1 when a copy is stale (npm run check)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR = "plugin/skills/semi-check/scripts/vendor";
// Antigravity reads its own file names and formats; these are generated from the Claude Code sources.
// Rules need a `trigger` in their frontmatter (the AGENTS.md block is copied into apps' AGENTS.md, so it has none).
const antigravityRule = (src) => `---\ntrigger: always_on\n---\n${src}`;
// Hooks: one named hook per entry at the top level (not wrapped in "hooks"), matching Antigravity's tool names too.
const AG_EDIT_TOOLS = ["replace_file_content", "multi_replace_file_content", "write_to_file", "edit_file", "write_file"];
const CC_EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit"]);
const antigravityHooks = (src) => {
  const out = {};
  for (const [event, entries] of Object.entries(JSON.parse(src).hooks)) {
    const ag = entries.map((e) => {
      const names = (e.matcher ?? "").split("|").filter(Boolean);
      const edits = names.some((n) => CC_EDIT_TOOLS.has(n)) ? AG_EDIT_TOOLS : [];
      const matcher = [...new Set([...edits, ...names.filter((n) => !CC_EDIT_TOOLS.has(n))])].join("|");
      // Hook commands run in the plugin folder (older Antigravity builds do not set ${PLUGIN_ROOT} for them).
      return {
        ...(matcher ? { matcher } : {}),
        hooks: e.hooks.map((h) => ({ ...h, command: h.command.replaceAll("${CLAUDE_PLUGIN_ROOT:-.}", ".") })),
      };
    });
    out["semi-lint"] = { ...(out["semi-lint"] ?? {}), [event]: ag };
  }
  return `${JSON.stringify(out, null, 2)}\n`;
};
// MCP: Antigravity never loads .mcp.json; it reads mcp_config.json and expands ${PLUGIN_ROOT}.
const antigravityMcp = (src) => src.replaceAll("${CLAUDE_PLUGIN_ROOT}", "${PLUGIN_ROOT}");

const COPIES = [
  ["lint/semi-lint.mjs", `${VENDOR}/semi-lint.mjs`],
  ["lint/classes.mjs", `${VENDOR}/classes.mjs`],
  ["lint/codemod.mjs", `${VENDOR}/codemod.mjs`],
  ["lint/density.mjs", `${VENDOR}/density.mjs`],
  ["lint/a11y.mjs", `${VENDOR}/a11y.mjs`],
  ["lint/shots.mjs", `${VENDOR}/shots.mjs`],
  ["tokens/tokens.json", `${VENDOR}/tokens.json`],
  // Antigravity loads every file in plugin/rules; semi-ui.md is AGENTS.md with an always_on trigger.
  ["plugin/rules/AGENTS.md", "plugin/rules/semi-ui.md", antigravityRule],
  // Claude Code reads hooks/hooks.json and .mcp.json, Antigravity hooks.json and mcp_config.json at the plugin root.
  ["plugin/hooks/hooks.json", "plugin/hooks.json", antigravityHooks],
  ["plugin/.mcp.json", "plugin/mcp_config.json", antigravityMcp],
];

const check = process.argv.includes("--check");
const stale = [];
for (const [src, dst, transform = (s) => s] of COPIES) {
  const want = transform(readFileSync(join(root, src), "utf8"));
  const same = existsSync(join(root, dst)) && readFileSync(join(root, dst), "utf8") === want;
  if (same) continue;
  if (check) stale.push(dst);
  else {
    writeFileSync(join(root, dst), want);
    console.log(`synced ${dst}`);
  }
}
if (stale.length) {
  console.error(`stale plugin copies (run node scripts/sync-vendor.mjs):\n  ${stale.join("\n  ")}`);
  process.exit(1);
}
if (check) console.log("plugin vendor copies up to date");
