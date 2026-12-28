# Agent tools (`semi` CLI, MCP server, blocks)

Semi is built for agents first: an agent should never guess a component from memory or grep the package. It asks
the docs, which ship inside `@semi/ui` and so always match the installed version.

## The questions an agent asks

| Question | MCP tool | CLI (`npx semi …`, add `--json` for structured output) |
|---|---|---|
| Which component fits this need? | `semi_search { query, limit? }` | `semi search "<need in words>"` |
| How do I use it (when, instead, import, API, a11y)? | `semi_docs { name }` | `semi docs <doc id or Component>` |
| What code do I start from? | `semi_example { name, file? }` | `semi example <id> [file]` |
| What props does an export take? | `semi_props { name }` | `semi props <Component>` |
| What exists, by group? | `semi_list { group? }` | `semi list [--group AI]` |
| A whole page? | `semi_block { id? }` | `semi blocks`, `semi add <id> [--out path] [--force]` |
| Which logo is this bank, merchant or product? | `semi_logo { query, kind?, limit? }` | `semi logos search <words>`, `semi logos add <id…>` |
| How does this app's brand write, use colour, place its logo? | `semi_brand { topic? }` (`voice`, `color`, `logo`, `brief`, `tokens`; none = BRAND.md) | `semi brand [topic]` |

**Search** takes plain words in Vietnamese or English ("bảng có sắp xếp và chọn dòng", "agent asks before sending
email"). Vietnamese UI terms map to the English docs (bảng → table, sắp xếp → sort, biểu đồ → chart …), filler words
are dropped, rare words weigh more (IDF), names weigh more than descriptions. A hit on another doc's *Use something
else when* row points to the component that row names, with the row as `why` — that is how "pick a date range"
lands on `Calendar` even though `DatePicker` mentions dates more.

## MCP server

`semi mcp` (also `node node_modules/@semi/ui/cli/mcp.mjs`) speaks MCP over stdio (newline-delimited JSON-RPC, no
SDK). The `ui-kit` plugin registers it as `semi` (`plugin/.mcp.json` → `plugin/mcp/launch.mjs`): the launcher
finds the project's `node_modules/@semi/ui` (the folder, its parents, `apps/*`, `packages/*`); without it the server
offers one tool, `semi_status`, that says how to add Semi.

## Rules blocks in a product's `AGENTS.md`

Two managed blocks, re-read by every agent call, so both stay small:

| Block | Markers | Source | Budget |
|---|---|---|---|
| Semi rules | `semi-design-system` | `plugin/rules/AGENTS.md` | 6,000 characters |
| Brand | `semi-brand` | the kit's `AGENTS.brand.md` (`semi-brand build`) | 2,500 characters |

The Semi block holds the rules that apply to any UI edit and that `semi-lint` cannot check; the rules for choosing and
building (layout, buttons, tabs, and one file per kind of screen in `references/`) are the `semi-ui` skill. Agents read the
package's copy, `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`, because it matches the app's version; the package also
has the rules block itself (`plugin/rules/AGENTS.md`), `/semi-sync`, and the scripts the skill runs (`look.mjs` and its imports; a test
fails when the skill points to a file the package does not ship). A rule has one home between the two.

**Where they live.** `/semi-sync` and `/semi-check` refresh a block where it already is. A new block goes to the web
app's own `AGENTS.md` when the app folder has one, else to the repo root's. So in a repo whose root `AGENTS.md` also
serves backend agents, keep both blocks in the web app's `AGENTS.md` (e.g. `apps/web/AGENTS.md`): move them there once,
markers included, and they stay. The sync puts `@AGENTS.md` in a `CLAUDE.md` beside them; Claude Code reads it when it
works on files in that folder.

## Pictures: `semi shots`

`semi shots <name>=<url>… --out <dir>` takes one picture per page, width (1440, 820, 375) and theme (`--theme light,dark`);
`--state <storage.json>` for pages behind a login, `--full` for the whole page. `semi shots --compare <before> <after>` writes one
sheet per pair (before, after, what changed marked) and prints how much changed. Two uses: the build next to the approved draft
(`docs/ui-approved/<screen>/` in the app, pictures and the done list, committed when the owner approves), and an app before and
after an upgrade. It reports and never fails: the data differs, so someone looks.

## Upgrades: `semi upgrade`

The script of `/semi-sync` without the plugin: installs the newest `@semi/ui` (and brand kit), and the installed release goes on
with its own rules, migrations and searches. It leaves `semi-upgrade.md` in the app: each thing the skipped releases ask of an app
by hand, with the places found. `semi upgrade --finish` checks that every line is answered, prints the answers for the pull request
and deletes the file; `semi-lint --ci` fails while it exists. For maintainers: `migrations/README.md`.

## Blocks

Page-level compositions in the docs group **Blocks** (`examples/<id>/`, one `page.tsx`-shaped example each):
`dashboard` (KPIs, charts, latest orders), `list-page` (toolbar, data table, bulk actions), `settings-page` (form,
switch rows, danger zone), `agent-run` (an agent turn with every AI part). `semi add <id>` writes the block to
`app/<id>/page.tsx` (`src/app` when it exists) and refuses to overwrite without `--force`. They are page bodies: the
app's layout gives the `AppShell`.

## For maintainers

- The CLI and the server read `examples/list.generated.json`, `examples/<id>/meta.json`, `docs/components/<id>.md`
  and `components.json` through `cli/core.mjs`; `npm run build:manifest` keeps them fresh. A new doc needs nothing
  else to be searchable — but its `when` and `instead` are what search ranks on, so write them well.
- A block is a doc with `"group": "Blocks"`, `"components": []` and one `"preview": "frame"` example.
- Search vocabulary (Vietnamese → English terms, stop words) lives in `cli/core.mjs`; `lint/test/cli.test.mjs` pins
  the queries agents rely on.
