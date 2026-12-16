---
trigger: always_on
---
<!-- semi-design-system:start -->
# Semi Design System — UI Rules

Web UI follows the **Semi Design System** (`@semi/ui`, repo `https://github.com/hoanghuynh296/semi-ui-kit`). `semi-lint` (also run after each edit) checks what it can; these rules are mostly the rest.

**Before any UI work load the `semi-ui` skill** (no plugin: `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`: shell, layouts, buttons, tabs, forms, recipes). Then ask Semi for each need: MCP `semi_search` → `semi_docs` → `semi_example` (`semi_block` for pages), or `npx semi search|docs|example`. Details: `node_modules/@semi/ui/docs/`.

## Compose
- Import from `@semi/ui` and `@semi/ui/styles`: no local wrappers or look-alikes, other UI / icon kits, raw controls, inline `<svg>`; a company's logo is `<Logo>`.
- Every AI conversation is `AIChat`; agent work uses `Reasoning`, `ToolCall`, `TaskList`, `Terminal`, `Sources`. An outward-facing, paid or irreversible agent action waits for `ActionConfirmation`.

## Principles (they beat habit; judge each case from the project)
- As little text as possible: an icon, image or chart where it says it (with an accessible name). A good screen is understood at a glance.
- A list or table shows only what is needed to find, compare and act on a row; sensitive or unneeded data stays in the detail view (show presence, not the value).
- A thing never blends into what it sits on, never repeats what is already visible, and never offers a control it does not need (no mark column without a selection).
- One scroll; at most one sticky layer. Group by space and alignment before boxes and lines; truncate last.

## Screens
- Each has its states: loading (skeleton), empty (with the action that fills it), no result, error (+ retry, loaded data kept), no permission, too much data.
- Every destructive action offers `toast.undo` (hold the real delete or send until `onCommit`); a dangerous one (data, sensitive, money: your judgment) asks first (`confirmDelete`). Success is one toast, never a modal. Typed work is never lost (`useUnsavedGuard`); field errors sit under the field.
- One way to start one job; one filled button per view; at most one secondary button beside it, the rest in a ⋯ `Menu`, danger last.
- In a dialog, never React's `autoFocus` (closing then loses focus); `data-autofocus` opens the phone keyboard, so only where typing is the point.
- Not the generic AI screen: one main block (not four equal KPI cards), proof (a real number, quote, product shot) over icon feature cards.

## Colour
- **Brand fill** (`bg-primary text-on-primary`, `bg-secondary`) only on the one main button of a page or modal, the nav's `mainAction`, attention badges / "Mới" tags, or where the app's owner asks. Other buttons, selection, links, check marks, tabs (not the big `TextTabs` underline) and focus are neutral.
- Tokens only: card in content `bg-card`; `text-strong|body|muted`, `text-faint` only for group labels and kbd hints; `bg-item-selected` = open / active, `bg-item-checked` = checked rows; status `bg-*-bg border-*-border text-*-fg`; status is a filled icon + short text with no fill, category `tone` only on tags, tiles, dots; gradients only as Semi's edge fade; a checkbox or radio of your own is edged `border-control-line`. Text / background pairs reach 4.5:1 in both themes.

## Type, space, shape
- Content (rows, labels, fields, buttons, menus, sentences) is `text-ui`; chrome you press (nav, toolbar, tab, chip) `text-control`; meta (time, count, hint) `text-chrome`; typed fields `max-sm:text-input`. Headings 400 / 500, never bold (`text-lead` titles and `TextTabs` come with Semi's weight); titles `font-title`, big numbers `font-figure`. One `h1` per page. Numbers `tabular-nums`. Sentence case; `text-overline` only on a group or section label.
- `p-card` inside cards, popovers and panel sections, `gap-stack` within, `gap-group` between cards, `gap-section` between sections; `gap-1`, `gap-2`, `px-2`, `py-1` only inside one control or row.
- `rounded-chip|control|card|panel`, `h-control` / `h-field` (28/34/40 by tier; 44 touch), never a pixel height; layers by the `z-*` names, never `z-10`…`z-50`.
- Icons by role (`<Icon size>`, the table is in `TOKENS.md`), never `w-*` / `h-*`: outline by default, filled for status, selection and tabs.
- Your own `truncate` / `line-clamp-*` adds `pt-[0.12em] -mt-[0.12em]` (stacked capitals Ẫ, Ổ).
- Controls carry their own hover and press: add no `active:scale-*`, `duration-*`, `transition-*` or `ring-*` focus.
- Density, type scale and text size are product settings: never tune paddings or text sizes by hand for them.

## Words and access
- When `semi-lint.json` has `"brand"`: ask `semi_brand` (`npx semi brand voice|color|logo`) before writing UI text or placing colour. Sample data is this product's, never "Lorem".
- A field's name comes from `Field` (a placeholder is not a label); icon-only controls have `aria-label`; images `alt`; custom controls keep `FOCUS_RING`; under 24px add `HIT_AREA`; on a phone (below 640px) every target is 44px, wider touch screens use desktop sizes. Never block zoom; no `contrast-more:` variants (tokens follow the system). Escape closes, Enter submits, Back works.

## Process
- **Never silence lint:** no `skip`, disabled rule or bigger baseline (it only shrinks); fix the code. Only exception: illustration or data colours, a per-file `skip` with a reason and the user's OK.
- A gap in `@semi/ui`: `/semi-sync`, then `/semi-propose`; meanwhile a compliant workaround marked `// TODO(semi#<issue>)`. App-only patterns go in `docs/UI_EXTENSIONS.md`.
- A real warning exception: `// semi-lint-allow <rule>: <reason>`.
- **Before finishing:** `npx semi-lint`, `npx tsc --noEmit`, the page seen in both themes and at phone width, and, when the app runs, `npx semi density <url>` and `npx semi a11y <url>` clean (no Playwright: their `--snippet` in a browser). CI runs `semi-lint --ci` and `tsc` (`.github/workflows/semi.yml`).
<!-- semi-design-system:end -->
