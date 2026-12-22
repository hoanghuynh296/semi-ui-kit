---
trigger: always_on
---
<!-- semi-design-system:start -->
# Semi Design System — UI Rules

Web UI follows the **Semi Design System** (`@semi/ui`, `github.com/hoanghuynh296/semi-ui-kit`). `semi-lint` checks some; the rest:

**Every Semi rule is a default.** Asked otherwise: say the Semi way, why, theirs' cost; the user decides; do it, no arguing again. Only an explicit request counts, never your taste. Record it: a line in the app's `AGENTS.md`, `// semi-lint-allow <rule>: <reason>` where lint fails.

**Before any UI work load the `semi-ui` skill** (no plugin: `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`). Ask Semi per need: MCP `semi_search` → `semi_docs` → `semi_example` (`semi_block` for pages), or `npx semi search|docs|example`.

## Compose
- Import from `@semi/ui` and `@semi/ui/styles`: no local wrappers or look-alikes, other UI / icon kits, raw controls, inline `<svg>`; a known mark (company, channel, bank, payment) is `<Logo>`, not text.
- AI chats are `AIChat`, chat replies `ChatComposer` (not mail); agent work uses `Reasoning`, `ToolCall`, `TaskList`, `Terminal`, `Sources`. An outward-facing, paid or irreversible agent action needs `ActionConfirmation`.

## Principles
- As little text as possible: an icon, image or chart where it can (accessibly named).
- A list or table shows only what finds, compares and acts on a row; sensitive or unneeded data stays in the detail (show presence, not value).
- Nothing blends into what it sits on, repeats what is visible, or offers an unneeded control.
- Controls hug content; held room is the parent's, never a wider control.
- One scroll; one sticky layer at most. Group by space and alignment before boxes; truncate last.

## Screens
- Phones: nothing above a main page's title.
- Nav marks are a `dot`; `count` only if the user asks.
- An everywhere action (assistant): `AppShell header.floatAction`, not your own FAB.
- Each has states: loading (skeleton), empty (with the action that fills it), no result, error (+ retry, loaded data kept), no permission, too much data.
- A destructive action has `toast.undo` (hold the real delete or send until `onCommit`); a dangerous one (data, sensitive, money: judge) asks first (`confirmDelete`). Toast only unseen or dangerous results (sent mail: undo), never a chat message or modal. Losing record edits or typed text asks (`useUnsavedGuard`); search, filters, quick inputs never. Field errors sit under the field.
- One way to start a job; one filled button per view; at most one secondary beside it, the rest in a ⋯ `Menu`, danger last.
- In a dialog, never React's `autoFocus` (closing loses focus); `data-autofocus` opens the phone keyboard, only where typing is the point.
- No generic AI screen: one main block (not four KPI cards), proof (a real number, quote, product shot) over icon feature cards.

## Colour
- **Buttons are neutral**, main ones too (`variant="primary"`, `mainAction`). Brand only if the owner asks: all main ones (kit `"buttons": "brand"`, else `<html data-buttons="brand">`) or one signature action (`variant="brand"`). `bg-primary` also on attention dots, badges. Selection, links, checks, tabs (not the big `TextTabs` underline), focus: neutral.
- Tokens only: card in content `bg-card`; `text-strong|body|muted`, `text-faint` only for group labels and kbd hints; `bg-item-selected` = open / active, `bg-item-checked` = checked rows; status `bg-*-bg border-*-border text-*-fg`; status is a filled icon + short text with no fill, category `tone` only on tags, tiles, dots; gradients only as Semi's edge fade; a checkbox or radio of your own is edged `border-control-line`. Text / background pairs reach 4.5:1 in both themes.

## Type, space, shape
- Content (rows, labels, fields, buttons, menus, sentences) is `text-ui`; chrome you press (nav, toolbar, tab, chip) `text-control`; meta (time, count, hint) `text-chrome`; typed fields `max-sm:text-input`. Headings 400 / 500, never bold; titles `font-title`, big numbers `font-figure`. One `h1` per page. Numbers `tabular-nums`. Sentence case.
- `p-card` inside cards, popovers and panel sections, `gap-stack` within, `gap-group` between cards, `gap-section` between sections; `gap-1`, `gap-2`, `px-2`, `py-1` only inside one control or row.
- `rounded-chip|control|card|panel`, `h-control` / `h-field` (28/34/40 by tier; 44 touch), never a pixel height; layers by the `z-*` names, never `z-10`…`z-50`.
- Icons by role (`<Icon size>`, `TOKENS.md`), never `w-*` / `h-*`: outline; all have `filled`, you pick what marks a state.
- Your own `truncate` / `line-clamp-*` adds `pt-[0.12em] -mt-[0.12em]` (stacked capitals Ẫ, Ổ).
- Controls have hover, press and focus: add none.
- Density, type scale and text size are product settings: never hand-tune paddings or text sizes.

## Words, access
- When `semi-lint.json` has `"brand"`: ask `semi_brand` (`npx semi brand voice|color|logo`) before writing UI text or placing colour. No "Lorem" data.
- A field is named by `Field` (a placeholder is not a label); icon-only controls have `aria-label`; images `alt`; custom controls keep `FOCUS_RING`; under 24px add `HIT_AREA`; on a phone (below 640px) every target is 44px, wider touch screens use desktop sizes. Never block zoom; no `contrast-more:` variants. Escape closes, Enter submits, Back works.

## Process
- **Never silence lint on your own:** fix the code, no `skip`, disabled rule or bigger baseline. Illustration / data colours: a per-file `skip` with a reason and the user's OK. False warning: `semi-lint-allow`.
- A gap in `@semi/ui`: `/semi-sync`, then `/semi-propose`; meanwhile a compliant workaround marked `// TODO(semi#<issue>)`. App-only patterns go in `docs/UI_EXTENSIONS.md`.
- **Before finishing:** `npx semi-lint`, `npx tsc --noEmit`, the page in both themes and phone width; if the app runs, `npx semi density <url>` and `npx semi a11y <url>` clean (no Playwright: their `--snippet` in a browser). CI runs `semi-lint --ci` and `tsc` (`.github/workflows/semi.yml`).
<!-- semi-design-system:end -->
