// Where the 1.13.0 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app. `zero`: nothing may be
// left after the work without a reason; the others are places to look at. `look`: a part of the item cannot be searched for.
const has = (...names) => (props) => names.some((n) => props.has(n));
/** The files whose source matches `re`. */
const withText = ({ files, read }, re) => files.filter((f) => re.test(read(f)));

export const checks = {
  1: { zero: true, find: ({ files, find }) => find(files, /\bcollapseHeader\b/) },
  2: { zero: true, find: ({ files, find }) => find(files, /addEventListener\(\s*["']popstate["']|\bonpopstate\s*=|\bhistory\.(?:pushState|replaceState|back)\(|[?&]modal=1/) },
  3: { find: ({ files, tests, find }) => [...find(files, /\buseUnsavedGuard\(/), ...find(tests, /__semiUnsavedGuard/)] },
  4: { find: ({ files, tests, find }) => [...find(files, "DataTable", (p) => has("selected", "onSelectedChange", "bulkActions")(p) && !p.has("selectable")), ...find(files, "Pagination"), ...find(tests, /\b(?:Pagination|Phân trang|Trang \d+)/)] },
  5: { find: ({ files, find }) => find(files, /\bbg-primary(?![\w-])|variant="brand"/) },
  6: { zero: true, find: ({ files, find }) => find(files, /\bactive:scale-[\w[\].]+|--motion-select-scale/) },
  7: { find: (ctx) => [...ctx.find(ctx.files, "DetailOverlay", (p) => has("largeTitle", "side")(p) || !p.has("actions")), ...ctx.find(ctx.files, "ReaderHeader"), ...ctx.find(withText(ctx, /<FormActions\b/), "Modal")] },
  8: { find: ({ files, find }) => [...find(files, /\bnavFooter\b/), ...find(files, "SubNav"), ...find(files, "AppShell")] },
  9: {
    find: (ctx) => [
      ...ctx.find(ctx.files, "AIChat", has("messages", "busy", "onNewChat")),
      ...ctx.find(ctx.files, "MessageThread"),
      ...ctx.find(withText(ctx, /\b[Ss]end\b|Gửi|icon="send"/), "Textarea"),
      ...ctx.find(ctx.tests, /Thu nhỏ/),
    ],
  },
  10: { find: ({ files, find }) => find(files, /\btoast\.success\([^\n]{0,60}/) },
  11: { find: ({ tests, find }) => find(tests, /RouteHeader|aria-haspopup=\\?["']?dialog|sub-?nav[^\n]{0,40}toggle/i) },
  12: { zero: true, look: true, find: ({ files, find }) => [...find(files, "Page", (_, tag) => /\bmax-w-/.test(tag)), ...find(files, /\[&_\[data-page-body\]\]:max-w-[\w[\]]+/)] },
  13: { find: ({ files, find }) => find(files, /data-density=(?:"compact"|\{[^}]*compact[^}]*\})/) },
  14: { find: ({ files, find }) => [...find(files, /\bSemiStrings\b|<SemiLocaleProvider\b|<li\b[^>]*>\s*<Item\b/), ...find(files, "ChatComposer")] },
  15: { zero: true, find: ({ files, find }) => find(files, /#(?:brand|lab)=|semi-brand storybook/) },
};
