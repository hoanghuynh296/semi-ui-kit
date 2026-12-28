# The `ui-kit` plugin: pinned to the release tag

The marketplace is `semi`, held in the repo `hoanghuynh296/semi-plugins` (#320); this repo has no `marketplace.json`.
Apps install the plugin from it: `/plugin marketplace add hoanghuynh296/semi-plugins`, `/plugin install ui-kit@semi`.

**Its id is `ui-kit` (#317).** Installed under the old id `semi-design` or from the old marketplace `semi-marketplace`
(removed with this repo's `marketplace.json`)? Move once: `/plugin uninstall <id>@semi-marketplace`,
`/plugin marketplace add hoanghuynh296/semi-plugins`, `/plugin install ui-kit@semi`, restart the session
(`/semi-sync` prints this step when it runs under the old id).

The plugin's files come from the **release tag** pinned by the `ui-kit` entry in `semi-plugins` (a `git-subdir` source of
this repo, `path: plugin`, `ref: vX.Y.Z`), not from `main`. So rules, skills and scripts that are merged into `main` but
not released never reach apps that still use the last release of `@semi/ui`.

## What follows the pin

- **The plugin's files** (`plugin/`: rules, skills, hooks, the MCP launcher) come from the tag in `ref`.
- **The `@semi/ui` the plugin installs** (`/semi-new-app`, `/semi-check`, `/semi-sync`, `/semi-brand`) is the newest
  release tag **no newer than the plugin's own version** (`plugin/.claude-plugin/plugin.json`, `resolveTargetSpec` in
  `plugin/skills/semi-new-app/scripts/setup.mjs`). A user with an older plugin is told to run
  `/plugin marketplace update semi` and is never moved to a release whose rules they do not have; an app
  already on a newer `@semi/ui` is never downgraded.
- **Except the upgrade itself** (1.14.0+): `/semi-sync` may install a release newer than the plugin, because that release then
  does the rest with its own `plugin/skills/semi-sync` (`HANDOVER_SINCE`, `resolveTargetSpec({ handover: true })`). The same
  script runs without the plugin as `npx semi upgrade`.
- **The rules an agent reads** are the app's: the block in `AGENTS.md` is written from `node_modules/@semi/ui/plugin/rules/AGENTS.md`,
  and it sends agents to `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md` first. A plugin older than the app's `@semi/ui`
  leaves a newer block alone.
- **The docs the MCP server answers with** come from the app's installed `@semi/ui` (`plugin/mcp/launch.mjs`), so
  they already match the app.

## Releasing

`npm run bump -- X.Y.Z` writes the version to every manifest in this repo; `npm run check` (`check:version`) fails
when they disagree. Merge the release commit and push the tag `vX.Y.Z` right away, then move the `ui-kit` pin
(`version` and `ref`) in `semi-plugins` to it: the release is not done before that, and every installed plugin stays on the
old rules until its user updates it. Installs of the plugin fail if the pin names a tag that does not exist.

## Testing the plugin from `main` or a branch (maintainers)

The pin only applies to the published marketplace. To try unreleased plugin changes:

- One session, no install, from a checkout: `claude --plugin-dir ./plugin` (point it at `plugin/`, not the repo root;
  `/reload-plugins` after edits).
- The full install path: a local copy of `semi-plugins` with the `ui-kit` source set to this checkout's `plugin/`,
  then `claude plugin marketplace add <copy>` and `claude plugin install ui-kit@semi`. Never commit that to `semi-plugins`.
- `@semi/ui` from a checkout instead of a tag: `SEMI_UI_SOURCE=file:/path/to/semi-ui-kit` for the skills'
  scripts, or one commit: `SEMI_UI_SOURCE=github:hoanghuynh296/semi-ui-kit#<sha>`. The scripts read the
  source's own version from its `package.json` (a commit is fetched with `git fetch --depth 1`), so `/semi-sync` runs
  the migrations between the installed version and that one, and still refuses an older one. A version it cannot read
  (no access, a short sha) is installed as asked. A plugin from `main` still caps the release tag it installs at its
  own version until the bump.
- Validate the plugin: `claude plugin validate ./plugin` (the marketplace is validated in `semi-plugins`).

## Plugin scripts run on Windows too

Users run the skills' scripts from cmd.exe, PowerShell and agent hosts with the default Windows PATH (no `printf`,
no `/dev/null`, no POSIX pipes). Call programs with `execFileSync(cmd, [args], { input })` and `stdio: "ignore"`
instead of a shell string. `getGitHubToken()` is copied in `semi-propose/scripts/propose.mjs` and
`semi-triage/scripts/triage.mjs` (each skill installs as its own folder): edit both, `lint/test/github-token.test.mjs`
fails when they differ or use a shell. The `windows` job of `check.yml` runs that test and both scripts' `--help` on
`windows-latest` (#185).

npm, npx, pnpm, yarn and the app's `node_modules/.bin` tools are `.cmd` shims on Windows, and Node refuses to spawn a
`.cmd` without a shell (CVE-2024-27980: `EINVAL`, `status: null`). Start them with `runTool(bin, args, { cwd })` or
`runLocal(appDir, bin, args)` from `semi-new-app/scripts/setup.mjs`, never `spawnSync("npm" | pm, …)`: on Windows they
run the package's JS entry (its package.json `bin`: `npm-cli.js` next to node, pnpm from the PATH folder that holds
`pnpm.cmd`) with `process.execPath`, and fall back to the `.cmd` through cmd.exe only when no entry is found, saying
so. A run that did not start (`status === null` or `error`) prints `could not run <bin>: <error>` and returns a
non-zero status with `failed: true`. `lint/test/plugin-spawn.test.mjs` covers both branches and runs in the
`windows` job too (#216).
