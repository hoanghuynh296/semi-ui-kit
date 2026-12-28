# Dashboard, article, states, page motion

Full rules: `DESIGN_SYSTEM.md` §19 (composition), §19b and §13c (states).

## Recipe: Dashboard (`semi add dashboard`)

- **Desktop:** `Page layout="work"` · `PageTitle` · one `KpiCard featured` bigger than the rest · a chart · the latest
  records.
- **Phone:** KPIs stack, the featured one first · charts full width.
- The featured number is the one someone acts on today. When it is 0 or empty, its place goes to what needs doing.
- A chart's colours follow the app's status → tone mapping; one chart answers one question.

## Recipe: Article page

- `Page layout="reading"` (`titleVariant="reading"` → `font-display text-title-xl font-medium`) · `Prose` / `Markdown` ·
  `PageSection` (`text-section` heads).
- **Phone:** one column, the title at its phone size.

## States

- `EmptyState` (`first-use`, `no-results`), `ErrorState`, `NotFound`, `Forbidden`, `PageSkeleton shape`; each route group gets
  `loading.tsx`, `error.tsx`, `not-found.tsx` (`npx semi example states`).
- Every page has its loading (`loading.tsx` → `PageSkeleton` of its shape; it pulses, never a shimmer sheen, also on a
  register / sign-up page), error (`error.tsx` → `ErrorState`) and empty states.
- **Empty:** `first-use` is one sentence and the action that fills the page (hide the title row's main action while it
  shows); `no-results` has "Xoá lọc"; `GuidedEmptyState` when the first use needs steps. On a phone compact, at most 40% of
  the screen.

## Page motion

- The page change animation is off until the person turns on "Hiệu ứng chuyển trang" (the shell adds that switch to the
  "Giao diện" item of Settings). Then a nav item or `SubNav` switch fades the content in once, and the sidebar's and
  `SubNav`'s selected mark slides (off: it moves at once; the phone's bottom tab bar has no tab-change motion at all).
- Write nothing for it; show a skeleton while a list loads so slow rows rise in.
- Only when the product owner wants it on for everybody put `<PageEnter defaultOn>` (or `<PageEnter disabled>` for none) once
  around the layout's `{children}`.
