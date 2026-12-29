---
name: semi-sync
description: Bring every app up to date with its brand kit and Semi - upgrade @semi/ui (and the brand kit, when the app has one) to the latest release tag from github:hoanghuynh296/semi-ui-kit - install it, refresh the Semi rules block in AGENTS.md, run the migrations of the skipped releases, then do the hand work they list in semi-upgrade.md, compare the screens before and after, and check tsc. Not an audit (that is /semi-check). Triggered by /semi-sync.
---

# Sync an app with its brand and Semi (`/semi-sync`)

One job: move apps that already use `@semi/ui` to the latest release, **completely**: the package, the code changes its
migrations make, and the changes only you can make. An upgrade that stops when `tsc` is green is not finished: most
releases change how things look or behave without breaking a type. It does not audit the app (that is `/semi-check`, also
how an app without `@semi/ui` adopts it).

## Workflow

1. **Pictures before.** Run the app and take its main pages, one per kind (a list, a record open, a form, the dashboard,
   settings) and every page with a folder in `docs/ui-approved/`:
   ```bash
   npx semi shots <name>=<url> <name>=<url> --out <a folder outside the repo>/before
   ```
   `@semi/ui` older than 1.14 has no `semi shots`: take the same pictures with your browser tool, or run the plugin's copy,
   `<path-to-this-skill>/../semi-check/scripts/vendor/shots.mjs`. No way to run the app: say so in the report.
2. **Upgrade** on the workspace root:
   ```bash
   node "<path-to-this-skill>/scripts/update.mjs" --cwd "<workspace-or-app-dir>"
   ```
   Without the plugin, or when it is older than the app's `@semi/ui`: `npx semi upgrade` in the app (1.14+). Per app it
   installs the latest tag; from there the installed release runs its own copy of this script, so the rules, migrations and
   steps are that version's, whatever the plugin's version. It refreshes the Semi block in `AGENTS.md`, runs the migrations
   in version order (`node_modules/@semi/ui/migrations/<version>-<id>.mjs`), runs `tsc`, and writes **`semi-upgrade.md`**.
   Read the last lines it prints (`CÒN PHẢI LÀM`).
   Stopped halfway (a failed install, a time limit)? Fix the cause and run it again: it goes on where it stopped.
3. **Read the diff** of the migrations, and fix what `tsc` still reports. Commit `semi-upgrade.md` with them: CI holds the pull
   request until the list is answered, but only when it can see the file.
4. **Do `semi-upgrade.md`, line by line.** Each line is one thing a skipped release asks of an app, with the places found in
   this app. Open each place, change it or decide it stays, then mark the line `[x]` (done) or `[-]` (does not apply, or kept)
   and write after `Answer:` what you did or why not. Never answer from memory or for a place you did not open.
   - The places are a search, not proof: look around them for the same thing written another way.
   - Something the app built by hand that the release now does: use the release's and delete the app's.
   - Too big for this change (a missing backend endpoint): `[-]`, with the issue you opened.
5. **Pictures after**, same names, then `npx semi shots --compare <before> <after>` and open every sheet. A page with an
   approved picture must still look like it: when a new default moved, hid or restyled a part, set that part back with the
   component's own prop and name it in the report. On other pages a change the release describes is fine; anything else is a
   bug of the upgrade. This is the `eye` line of the list.
6. **Finish:** `npx semi upgrade --finish` in the app. It searches again, refuses while a line is open, then prints the answers for the
   pull request and deletes the file. `semi-lint --ci` fails until then. Never delete the file by hand.
7. **Report** in a few lines: `old version → new version`, what the migrations changed, what you changed by hand, what looks
   different now (with the sheets), and what is left with its issue.

## Cases

- **Brand kit** (`"brand"` in `semi-lint.json`): it is updated first, to its newest tag. A major tag (brand colours / fonts
  changed) is skipped with a message: ask the user, and if they agree run again with `--accept-major`. The kit's `"semi"`
  range caps the `@semi/ui` version; when it holds the app back, the script says so: run `/semi-brand update` in the brand
  repo, release, then `/semi-sync` again.
- **A new major of `@semi/ui`** is skipped the same way: ask the user, then `--accept-major`.
- **The script says the plugin is behind, or keeps an old version:** do not work around it by cloning the kit or running a
  tag's script by hand. Use `npx semi upgrade`, or tell the user the plugin needs an update and stop.
- **The rules block** goes where it already is; a new one goes to the web app's own `AGENTS.md` when it has one, else the
  root's. When the root file also serves backend agents, move the `semi-design-system` and `semi-brand` blocks into the
  app's file once, markers included.
- **Crossing 1.0** (from 0.x): follow `node_modules/@semi/ui/docs/MIGRATION-1.0.md`. Rebuild the brand kit first
  (`/semi-brand update` in the brand repo: the first 1.0 rebuild is major), then run this with `--accept-major`. Do each hand
  fix the `1.0.0-*` migrations flag with the guide's table (e.g. a `bg-accent` that became `bg-primary`: keep it only on a
  main button or an attention mark, else `bg-inverted` / `bg-item-selected`; a `text-label` that is content → `text-ui`).
  Then delete the app's stand-ins listed in the guide. Check each key screen at 375 and 1280 in both themes: one `h1`, at
  most one filled brand button per page or modal.
- **A style left** in `semi-lint.json` / `<html>`: since 1.0 it is ignored; `/semi-check` foundation removes it. Add the
  `next/font` lines the script prints for missing fonts to the layout.
- **Crossing 1.6.0** (dense text size by default): an app that sets no text size now renders dense (15px content on a phone,
  44px controls on touch, icons by role) and gets the `icon-size` / `text-chrome-pressed` warnings. The script prints one
  command that keeps the v1.4.0 sizes (`<path-to-this-skill>/../semi-new-app/scripts/look.mjs --text-size legacy`: `data-text-size="legacy"` on `<html>` and
  `"textSize": "legacy"` in `semi-lint.json`; on an `<html {...props}>` it says what to write by hand instead). Its migration
  lists every `data-text-size` the app computes (an `undefined` / `null` branch is now dense), sets or removes after mount (a
  remove meant the v1.4.0 sizes, now dense) and puts on a wrapper. Tell the user both, and run the opt-out only if they
  want the old look; otherwise look at the key pages at 390, 820 and 1180 (touch) and 1440.
