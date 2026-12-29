# Release migrations

Code changes a release of `@semi/ui` ships for its **own breaking changes** (a renamed component, prop or class
constant, a removed API with a 1:1 replacement). `/semi-sync` runs the migrations of every release between the
app's old version and the new one, in version order. They are not an audit: rule checks stay in `/semi-check`.

One file per change, `migrations/<version>-<id>.mjs`:

```js
import { renameExport } from "./lib.mjs";

export const version = "0.8.0"; // the release that makes the change
export const id = "rename-kpi-card";
export const description = "KpiCard → MetricCard";

export default function migrate({ files, read, write }) {
  for (const f of files) if (/\.(tsx?|jsx?)$/.test(f)) write(f, renameExport(read(f), "KpiCard", "MetricCard"));
}
```

## Hand work: `checks/<version>.mjs`

What a migration cannot rewrite is a numbered item under "**What apps must do.**" in the release's CHANGELOG section. The upgrade
puts each item in the app's `semi-upgrade.md`, and `checks/<version>.mjs` says where it is in that app (same numbers):

```js
export const checks = {
  1: { zero: true, find: ({ files, find }) => find(files, /\bcollapseHeader\b/) }, // zero: one left needs a reason
  2: { find: ({ files, find }) => find(files, "DataTable", (props) => !props.has("selectable")) }, // a component's tags
  3: { find: () => [] }, // asks nothing of an app (a brand repo's step): not listed
  4: null, // only a look can tell: always listed
  5: { look: true, find: ({ files, find }) => find(files, /\bmax-w-/) }, // look: covers a part of the item; nothing found = still listed, to look at
};
```

`ctx`: `files` (the app's scanned sources), `tests` (its spec files), `read`, `appDir`, `find(files, what, keep?)`. Search wide: a place
that turns out fine costs a word, a missed one stays broken. Write an item so that it says what to do and how to see it is done; one
item, one thing. `npm test` fails when an item since 1.9.1 has no entry.

## Rules for migrations

- Safe to run twice (the second run changes nothing) and exact: change only what you can name; anything that needs a
  judgement goes in the CHANGELOG "Migration" note instead.
- `files` are the app's scanned sources (`semi-lint.json` `scan`); `write` records what changed for the report.
- Add a test in `lint/test/migrations.test.mjs` and a CHANGELOG line; `npm test` checks every migration's shape.
