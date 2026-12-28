# Semi Design System — Maintainer Guide (`AGENTS.md`)

This repository (`hoanghuynh296/semi-ui-kit`) is the **single source of truth** for the Semi Design System:
- `@semi/ui` npm package (`src/`, `styles/`, `tokens/`, `lint/`, `docs/`)
- `ui-kit` agent plugin (`plugin/`, `.claude-plugin/`)

## Hard Rules for Maintaining This Repo

1. **Never edit `tokens/tokens.css` by hand:** Edit `tokens/tokens.json` and run `npm run build:tokens`.
2. **Docs and code change in the same commit:** see *Change checklist* below. A change is not done while a doc, an example or its meta still describes the old code.
3. **Keep components generic across Semi brands:** Do not add domain-specific logic (e.g. 3D printer MQTT/slicer APIs or local app stores) to `src/`. Components must only depend on React, Next.js (`next/link`), and `@semi/ui` internals.
4. **Always run `npm run check`** (`check:tokens` + `check:vendor` + `check:version` + `check:manifest` + `check:workflows` + `check:secrets` + `typecheck` + `semi-lint` + unit tests) before committing or tagging a release. After editing `lint/semi-lint.mjs` or `tokens/tokens.json`, run `npm run sync:vendor` (the plugin ships its own copies). `PW_CHROMIUM=<path to a chromium binary>` makes the browser checks (`npm test`, `test:ui`, `semi a11y`, `semi density`) start that binary and never Chrome.
5. **Versioning:** Run `npm run bump -- X.Y.Z` (updates `package.json`, `package-lock.json`, `plugin/plugin.json`, `plugin/.claude-plugin/plugin.json`, re-stamps `tokens.css` and moves the `changelog.d/` fragments into `CHANGELOG.md`), then head that section with the version and date. The marketplace installs the plugin from the release tag, never from `main` (`docs/PLUGIN.md`): push the tag right after merging the bump, then move the `ui-kit` pin in `semi-plugins` to it (until then every plugin keeps the old rules); test unreleased plugin changes as `docs/PLUGIN.md` says.
6. **Generated files:** `components.json`, the component inventory in `docs/QUICK_REF.md`, `public/llms.txt`, `public/llms-full.txt`, `public/components.json` and `public/docs/*` come from `npm run build:manifest`; never edit them by hand. `lint/*.mjs` changes need fixtures in `lint/test` (`npm test`).
7. **Docs site:** `deploy-storybook.yml` deploys on a release only: a push to main is built and tested (`check`, 8 browser shards) but not deployed, and a manual run deploys only on a release tag. It builds once with the Pages path (`NEXT_PUBLIC_BASE_PATH`), runs `test:ui` on that build (`serve-static.mjs` serves the prefix), and smoke-checks the live site after deploying. The live docs change only when a version is released.
8. **Browser checks:** after UI changes run `npm run build:storybook && npm run build:brand-book && npm run build:prerender-test && npm run test:ui` (the docs site: contrast AA on every page and every component doc in both themes, axe, phone width, theme before paint, keyboard flows; the server-rendered `tests/prerender-app` under Next's router, `tests/prerender.spec.ts`; the brand book of the sample kit `tests/fixtures/brand.json`: contrast in every allowed style, axe, nothing spilling from 320px up). In parallel worktrees, pick a distinct 3-port block with `SEMI_UI_PORT=<base> npm run test:ui` (alias `SEMI_PW_PORT_BASE`; default `4319` uses `4319`, `4320`, `4321`, e.g. `4340` / `4350`); `playwright.config.ts` sets `reuseExistingServer: false` so a local run never attaches to another worktree's servers. CI (`check.yml`, PRs only, stale runs cancelled) builds once, then runs `test:ui` as 8 `--shard=N/8` jobs; locally run it unsharded as above. New components get a doc in `examples/` (`docs/COMPONENT_DOCS.md`).
9. **Radii and card shadow are shape tokens** (`rounded-chip|control|card|panel`, `shadow-card`; `tokens.json` "shape", `docs/TOKENS.md`): never `rounded-lg/xl/2xl` or `rounded-[Npx]` in `src/` or `styles/` (`radius-token`).
10. **Contrast:** Shared UI uses themed tokens (`text-strong|body|muted|faint`, `text-*-fg`, `text-tone-*`, `bg-primary` + `text-on-primary`), never fixed `-300/-400` shades or `dark:` pairs; every text/background pair must reach 4.5:1 in both themes.
11. **The repo is public:** `check:secrets` rejects credentials in every file git would publish, and the words in the `SEMI_FORBIDDEN_WORDS` repository secret (private names and hosts: set it in GitHub, never write them here).
12. **Conflicts in generated files** (rule 6, `tokens.css`, `plugin/**/vendor/`): never merge by hand. Take either side (in `docs/QUICK_REF.md`, which is hand-written, only inside the `generated:components` block), resolve the sources, then `npm run build:tokens && npm run sync:vendor && npm run build:manifest`.

## Environment facts

- `tests/prerender-app` is for SSR and hydration: its root layout loads no CSS, so a route that needs styles imports its own `.css` (`app/large-title`).
- `PW_CHROMIUM` (rule 4) takes any Chromium build, e.g. Playwright's `chrome-headless-shell`.

## Change checklist (docs ↔ code)

"CHANGELOG" below means a fragment in `changelog.d/` (`changelog.d/README.md`), never an edit of `CHANGELOG.md`.

| You changed | Also update, in the same commit |
|---|---|
| A component's props or behaviour | TSDoc on the props (it becomes the API table), its examples / `meta.json` in `examples/<id>/`, its section in `docs/DESIGN_SYSTEM.md`, CHANGELOG |
| Added / removed / renamed an export | The above, plus the `src/index.ts` export, the doc that lists it (`"components"` of a `meta.json`; a new component gets its own `examples/<id>/`) and the §16 / §17 tables of `DESIGN_SYSTEM.md` |
| A UI rule | `docs/DESIGN_SYSTEM.md`, `docs/QUICK_REF.md`, `docs/DECISIONS.md` (why), `plugin/rules/AGENTS.md` (applies to any UI edit and lint cannot check it; at most 6k characters) or the `semi-ui` skill (choosing and building: `plugin/skills/semi-ui/SKILL.md` when it is for every screen, else its `references/<kind>.md`; one rule per bullet) when consumer agents must follow it, never both, `lint/semi-lint.mjs` when a regex can check it |
| A component doc | `examples/<id>/meta.json` (`when` and `instead` first: they are how agents pick) and its example files, `docs/COMPONENT_DOCS.md` if the format changes |
| A breaking change (renamed / removed component, prop, constant, token) | A release migration `migrations/<version>-<id>.mjs` (`migrations/README.md`) + its test in `lint/test/migrations.test.mjs`, and for what it cannot do a numbered item under "What apps must do" in the CHANGELOG with its search in `migrations/checks/<version>.mjs` |
| Something an app must look at or change by hand after upgrading (also a new default look) | The same numbered item and search: an upgrade shows an app nothing else |
| Tokens or lint | `npm run build:tokens` / `npm run sync:vendor` |
| The brand generator / kit format / kit preview site (`brand/`, `brand/preview`) | `lint/test/brand.test.mjs` (`brand/params.mjs` / `samples.mjs`: `brand-params.test.mjs`, `semi-brand compare`), `docs/BRANDS.md` (the user guide: keep its steps true), a real `semi-brand site` run on a sample kit when the preview template changes, `CHANGELOG.md` (kit format changes need `/semi-brand update` notes) |
| A shape token (radius, card shadow / border, fonts, control size) | `tokens/tokens.json` "shape" → `npm run build:tokens` + `npm run sync:vendor`, its line in `docs/TOKENS.md`, Storybook check in both themes, CHANGELOG (renamed / removed token: a release migration) |

Then run `npm run build:manifest` (regenerates the agent files) and `npm run check`. `check:manifest` fails when:
- a generated file is stale;
- an example imports a name `@semi/ui` does not export, imports a relative path, or has no default export;
- a component has no doc, or a `meta.json` names a component that does not exist;
- a component or hook is not named in `docs/DESIGN_SYSTEM.md`;
- a shape token in `tokens/tokens.json` (or its utility) is not named in `docs/TOKENS.md`.

It cannot check that prose still matches behaviour: when you change behaviour, reread the doc section yourself.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
