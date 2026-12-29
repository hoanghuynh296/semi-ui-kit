---
trigger: always_on
---
<!-- semi-design-system:start -->
# Semi Design System — UI Rules

Web UI follows the **Semi Design System** (`@semi/ui`, `github.com/hoanghuynh296/semi-ui-kit`).

## Every UI task, in this order
1. **Read `node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md`** and the one reference it names for your screen. It is this app's version; a `semi-ui` skill from a plugin may be another: this file wins. (Missing: load `semi-ui`.)
2. **Find what was approved:** `docs/ui-approved/<screen>/`, the issue, its draft. Before coding, list every visible part (place, order, size, words, states). That list is "done". New screen or layout, nothing approved: draft first.
3. **Build the whole screen from the list.** Replace an old layout, do not patch it; what the approved one lacks goes. What a picture cannot show (a menu, a dialog, an error) stays.
4. **Compare pictures** at 1440, 820, 375: `npx semi shots <screen>=<url> --out <dir>`, then `--compare`. Open them, fix each difference, report any you keep. No picture = not done: say so.
5. **Check:** `npx semi-lint`, `npx tsc --noEmit`, both themes, `npx semi density <url>` and `npx semi a11y <url>` clean (no Playwright: `--snippet` in a browser). CI runs `semi-lint --ci` and `tsc` (`.github/workflows/semi.yml`).

**Who decides:** the user's words and what they approved, then the brand, then Semi. A Semi default never changes an approved screen: keep it, name the conflict. Asked for something un-Semi: say the Semi way and its cost once, do it, record it in this file outside this block, or as `// semi-lint-allow <rule>: <reason>`. Your own taste never counts.

**A new `@semi/ui`:** only by `/semi-sync` or `npx semi upgrade`, finished when `semi-upgrade.md` is answered and gone.

## Compose
- Ask Semi per need: MCP `semi_search` → `semi_docs` → `semi_example` (`semi_block`: pages), or `npx semi search|docs|example`.
- Only `@semi/ui` and `@semi/ui/styles`: no local wrappers or look-alikes, other UI / icon kits, raw controls, inline `<svg>`; a known mark (company, channel, bank) is `<Logo>`.
- AI chats are `AIChat`, chat replies `ChatComposer` (not mail). An outward-facing, paid or irreversible agent action needs `ActionConfirmation`.

## Screens
- One main block, not four KPI cards; proof (a real number, a product shot), not icon feature cards. A list shows only what finds, compares and acts on a row; the rest, and anything sensitive (show presence, not value), stays in the detail.
- As little text as possible. Nothing repeats what is visible, blends into what it sits on, or offers an unneeded control.
- Adding a field or column: say what it merges with or replaces. Short values never wrap at 1280.
- Controls hug content. One scroll; one sticky layer at most. Group by space before boxes; truncate last. Phones: nothing above a main page's title.
- States: loading (skeleton), empty (with the action that fills it), no result, error (+ retry, loaded data kept), no permission, too much data.
- One way to start a job; one filled button per view; at most one secondary beside it, the rest in a ⋯ `Menu`, danger last.
- A destructive action has `toast.undo` (hold the real delete or send until `onCommit`); a dangerous one (data, sensitive, money) asks first (`confirmDelete`). Toast only unseen or dangerous results. Losing record edits or typed text asks (`useUnsavedGuard`); search, filters, quick inputs never. Field errors sit under the field.

## Colour
- **Buttons are neutral**, main ones too (`variant="primary"`, `mainAction`). Brand only if the owner asks: all main ones (kit `"buttons": "brand"`, else `<html data-buttons="brand">`) or one signature action (`variant="brand"`). `bg-primary` also on attention dots, badges. Selection, links, checks, tabs (not the big `TextTabs` underline), focus: neutral.
- Tokens only: `bg-card`; `text-strong|body|muted`, `text-faint` only for group labels and kbd hints; `bg-item-selected` = open, `bg-item-checked` = checked rows; status colours are `text-*-fg`, `bg-*-bg`, `border-*-border`, and a status is a filled icon + short text with no fill; category `tone` only on tags, tiles, dots; gradients only as Semi's edge fade; your own checkbox is edged `border-control-line`. 4.5:1 in both themes.

## Type, space, shape
- Content (rows, labels, fields, buttons, menus) is `text-ui`; chrome you press (nav, toolbar, tab, chip) `text-control`; meta `text-chrome`; typed fields `max-sm:text-input`. Headings 400 / 500, never bold; titles `font-title`, big numbers `font-figure`. One `h1`. Numbers `tabular-nums`. Sentence case.
- `p-card` in cards and popovers, `gap-stack` within, `gap-group` between cards, `gap-section` between sections; `gap-1`, `gap-2`, `px-2`, `py-1` only inside one control or row.
- `rounded-chip|control|card|panel`, `h-control` / `h-field`, never a pixel height; the `z-*` names, never `z-10`…`z-50`.
- Icons by role (`<Icon size>`), never `w-*` / `h-*`: outline; `filled` marks a state.
- Your own `truncate` / `line-clamp-*` adds `pt-[0.12em] -mt-[0.12em]` (Ẫ, Ổ).
- Add no hover, press or focus to controls; never hand-tune density or text size (product settings).

## Words, access
- `"brand"` in `semi-lint.json`: ask `semi_brand` (`npx semi brand voice|color|logo`) before UI text or colour. No "Lorem".
- `Field` names a field (a placeholder is no label); icon-only controls have `aria-label`, images `alt`; custom controls keep `FOCUS_RING`; under 24px add `HIT_AREA`; phone targets (below 640px) are 44px, wider touch screens use desktop sizes. Never block zoom; no `contrast-more:`. Escape closes, Enter submits, Back works.

## Lint and gaps
- **Never silence lint on your own:** no `skip`, disabled rule or bigger baseline. Illustration / data colours: a per-file `skip` with a reason and the user's OK. False warning: `semi-lint-allow`.
- A gap in `@semi/ui`: `/semi-propose`; meanwhile a compliant workaround marked `// TODO(semi#<issue>)`. App-only patterns: `docs/UI_EXTENSIONS.md`.
<!-- semi-design-system:end -->
