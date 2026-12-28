// Where the 1.13.0 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app. `zero`: nothing may be
// left after the work without a reason; the others are places to look at.
const has = (...names) => (props) => names.some((n) => props.has(n));
const lacks = (name) => (props) => !props.has(name);

export const checks = {
  1: { zero: true, find: ({ files, find }) => find(files, /\bcollapseHeader\b/) },
  2: { zero: true, find: ({ files, find }) => find(files, /addEventListener\(\s*["']popstate["']|\bhistory\.(?:pushState|replaceState|back)\(|[?&]modal=1/) },
  3: { find: ({ files, tests, find }) => [...find(files, /\buseUnsavedGuard\(/), ...find(tests, /__semiUnsavedGuard/)] },
  4: { find: ({ files, find }) => [...find(files, "DataTable", (p) => has("selected", "onSelectedChange", "bulkActions")(p) && !p.has("selectable")), ...find(files, "Pagination")] },
  5: { find: ({ files, find }) => find(files, /\bbg-primary(?![\w-])|variant="brand"/) },
  6: { zero: true, find: ({ files, find }) => find(files, /\bactive:scale-[\w[\].]+|--motion-select-scale/) },
  7: { find: ({ files, find }) => [...find(files, "DetailOverlay", (p) => p.has("largeTitle") || !p.has("actions")), ...find(files, "ReaderHeader")] },
  8: { find: ({ files, find }) => [...find(files, /\bnavFooter\b/), ...find(files, "SubNav"), ...find(files, "AppShell", lacks("settingsId"))] },
  9: { find: ({ files, find }) => [...find(files, "AIChat", has("messages", "busy", "onNewChat")), ...find(files, "MessageThread")] },
  10: { find: ({ files, find }) => find(files, /\btoast\.success\([^\n]{0,60}/) },
  11: { find: ({ tests, find }) => find(tests, /RouteHeader|aria-haspopup=\\?["']?dialog|sub-?nav[^\n]{0,40}toggle/i) },
  12: { zero: true, find: ({ files, find }) => [...find(files, "Page", (_, tag) => /\bmax-w-/.test(tag)), ...find(files, /\[&_\[data-page-body\]\]:max-w-[\w[\]]+/)] },
  13: { find: ({ files, find }) => find(files, /data-density=(?:"compact"|\{[^}]*compact[^}]*\})/) },
  14: { find: ({ files, find }) => find(files, /\bSemiStrings\b|<SemiLocaleProvider\b/) },
  15: { zero: true, find: ({ files, find }) => find(files, /#(?:brand|lab)=|semi-brand storybook/) },
};
