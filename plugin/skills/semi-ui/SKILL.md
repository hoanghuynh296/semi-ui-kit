---
name: semi-ui
description: Build or change UI in an app that uses the Semi Design System (@semi/ui) - a page, a form, a table, a dashboard, an AI chat or agent view, its texts in the brand's voice, or the app's density, type scale and text size. Finds the right Semi component or page block for each need (semi MCP tools or `npx semi search / docs / example / add`), starts from its example, composes it without local primitives, then checks with semi-lint. Use automatically for any UI work in a project with semi-lint.json or @semi/ui in package.json; the user does not need to type a command (/semi-ui also works).
---

# Build UI with Semi

This skill runs on its own whenever you build or change UI in a Semi app; users are not told to type `/semi-ui`.

**Read the app's own copy.** These rules belong to one version of `@semi/ui`. When the app has
`node_modules/@semi/ui/plugin/skills/semi-ui/SKILL.md` and you are reading another copy (the plugin's), stop and read that
one, with the `references/` beside it.

The always-on rules (the order of work, who decides, colour, type, spacing, words, lint) are the Semi block in the app's
`AGENTS.md` (no block: `/semi-check`). This skill holds how to choose, lay out and build. Both apply.

## Work in this order

1. **What was approved?** Look for `docs/ui-approved/<screen>/`, the issue's approved draft, a picture from the owner.
   Write the done list from it: every visible part, its place, order, size, words, and each state. Nothing approved and
   the screen is new or its layout changes: **draft first** (below).
2. **Open the reference for the screen** (table below), and only that one or two.
3. **Search each need** in plain words, Vietnamese or English ("filter orders by status", "pick a date range"), and read
   the page of every component you will use: *When to use*, *Use something else when*, *Accessibility*. Pick by meaning,
   not by look; the `why` line under a hit usually names the right pick.
4. **Lay it out, then build it whole.** Start from a block or the closest example and keep its components, props and order;
   change data, labels and handlers. An existing screen that no longer fits is rebuilt from the recipe, not patched.
5. **Compare pictures.** `npx semi shots <screen>=<url> --out <dir>`, then `npx semi shots --compare docs/ui-approved/<screen> <dir>`
   (nothing approved: hold your pictures against the recipe). Open every sheet. Fix each difference in place, order,
   size, wrapping or colour; the ones you keep go in your report with the reason.
6. **Check** as the AGENTS block says (`semi a11y`: contrast, field edges, names, focus rings, target size), fix every hit,
   and report: the done list ticked, differences kept, what you did not check, any gap you filed.

| Step | MCP tool (preferred) | Terminal |
|---|---|---|
| Which component fits a need | `semi_search { query }` | `npx semi search "<need in words>"` |
| Its page: when / instead / API / a11y | `semi_docs { name }` | `npx semi docs <id or Component>` |
| Code to start from | `semi_example { name, file? }` | `npx semi example <id> [file]` |
| Prop names of an export | `semi_props { name }` | `npx semi props <Component>` |
| Whole pages (dashboard, list, settings, agent) | `semi_block { id? }` | `npx semi blocks`, `npx semi add <id>` |

`semi add dashboard` writes `app/dashboard/page.tsx` (`--out <path>` to choose; never `--force` over the user's file
without asking). If neither way works (`semi_status` answers, or `npx semi` is missing), the app has no `@semi/ui` 0.13+:
new app → `/semi-new-app`, existing app → `/semi-check`, older version → `/semi-sync`.

## Which reference to open

| You build or change | Read |
|---|---|
| The shell, navigation, a page's header and width, sub-pages, settings, phone navigation | [references/shell.md](references/shell.md) |
| A list, table, catalogue, search, filters, bulk actions | [references/lists.md](references/lists.md) |
| A record's detail, an overlay, list + reader, mail, files | [references/records.md](references/records.md) |
| A form, a dialog, saving, deleting, a toast | [references/forms.md](references/forms.md) |
| A dashboard, an article page, empty / loading / error states, page motion | [references/pages.md](references/pages.md) |
| An assistant, a chat between people, an agent's work | [references/chat-ai.md](references/chat-ai.md) |
| "Gọn hơn", "chữ to hơn", density, text size, control size | [references/look.md](references/look.md) |

Full rules, when a reference is not enough: `node_modules/@semi/ui/docs/DESIGN_SYSTEM.md` (§0 first).

## Lay out the screen

Decide these before the first component; most screens that look wrong broke one of them.

- **One main block.** Say in one sentence what the person came to do. That block is the biggest and comes first; the rest
  is quieter: plain sections and white space next to cards (`DESIGN_SYSTEM.md` §19).
- **A thing on screen earns its place.** A field, column, number or button is there because someone acts on it here. The
  backend sending it is not a reason; what is only good to know goes in the detail.
- **Adding means merging or removing.** A new column, card or filter on an existing screen says what it replaces or joins
  (name over its meta in one cell). Never one more at the end.
- **Nothing short wraps.** At 1280 a code, date, amount, status or name of normal length stays on one line. If it does not
  fit, there are too many columns.
- **The start is visible.** The first record or field and the main button show without scrolling at 1440 × 900 and
  375 × 667; in a create dialog too: few fields, or a page.
- **One status, one colour, one word** in the whole app: lists, details, charts and legends.
- **Zero is not a headline.** A featured number that is 0 or empty gives its place to what to do next.
- **One heading style per page:** `PageSection` titles over stacked blocks, or every block a titled card (`ItemGroup
  showLabel="inside"` beside charts), never both.

**Boring defaults** (do these without being asked): a status is a `<Badge tone>` from one status → tone mapping for the
whole app (never a tone picked per screen), and every record header (`DetailOverlay`, `ReaderHeader`, a detail page's
`PageTitle` / `Page`) takes it as `state={{ tone, label }}` (the icon beside the title; the Badge stays in the body);
numbers, money and dates formatted in one app helper (`Intl` with the product's locale, default `vi-VN`); create and edit
in a `Modal` for a few fields, a page for a long form; copy in the brand's voice and the product's language (default
Vietnamese).

## Buttons, tabs, actions

- **Which button** (`DESIGN_SYSTEM.md` §9):

  | Job | Button |
  |---|---|
  | Ordinary action (default); discarding a draft or anything with an undo ("Bỏ thư") | `subtle` |
  | Toolbar action | `surface` |
  | A card's or a list title row's main action | `inverse` (`size="xs" shape="round"` for the pill), `outline` beside it |
  | Icon button | `ghost`; round: `<Button iconOnly shape="round">` |
  | The commit of a page or modal | `primary` (brand opt-ins: `brand`, `secondary`) |
  | Deleting a stored record (it asks first) | `danger` (solid red) |
  | A destructive action that is not the main one | `danger-subtle` |

  Sizes: `md` by default, `lg` only for the one call to action of a page header, `sm` in dense rows, `pill` for a small
  pill CTA. Attention counts: `CountBadge` / Button `badge`; a new item: `NewTag`. A link that looks like a button is
  `<Button href>`.
- **One button per job:** the shell's `mainAction` wins from `md`, so that page's title row does not repeat it; below
  `md` the page carries it there (`className="md:hidden"`). Another job stays in the title row as `inverse`.
- **Other ways to start the main job** go under it in a `SplitButton` ("Thêm khách hàng" | ▾ Nhập từ file);
  `ButtonGroup` only for toggles or steps of one control (§9, G1–G12).
- **How many:** a table row one inline action + ⋯ (`<Menu inRow>`: no fill of its own, the row is one panel); a card
  `CardActions` (always with `label`); a bulk bar one primary + ⋯; at most two icon-only buttons in a row beside ⋯ (⋯ does
  not count), a third goes into ⋯. A clickable card is `<Card onClick>`.
- **Which tabs** (§4h):

  | You switch | Use |
  |---|---|
  | 5+ sections, or sections with icons | `PillTabs` |
  | 2–5 filter values shown in full with counts | `SegmentedControl` (not the deprecated `Pills`) |
  | 2–4 top-level views of a discovery or reading page, as its heading | big `TextTabs` |
  | Filters | `FilterChipRow` |
  | Sections of one record | `Tabs` |
  | A mode | `ToggleGroup` |

  `useTabParam` for `?tab=` URL state. `Menu` for actions, `NavigationMenu` for site links, `Menubar` for tool commands.
- **Hover & press** (§4g): `PRESS` (0.98; `PRESS_ICON` for an icon-only control, `PRESS_ROW` for a wide row, never a
  literal `active:scale-*`) for a custom control, `PRESSABLE` for the app's own clickable tile or row on a link; rows,
  cards and tiles never shrink.
- **The ⌘K box** is one `CommandPalette` in the root layout (pages add items with `useRegisterCommands`).
- **A company's logo** (a bank, a merchant, an e-wallet, a tech product): look it up first (`semi_logo`, or
  `npx semi logos search <words>`), use `<Logo name>` from `@semi/ui/logos`, then `npx semi logos add <id…>` (`--banks`
  when the bank comes from data) and commit `public/logos`. Not in the set: the name as text or `Avatar`
  (`docs/LOGOS.md`).
- **Shape and size** (§4): heights by size tier, 34px regular (44 on touch); `SegmentedControl`, `PillTabs`, `Slider`,
  `Switch` and chips are always capsules, `Button`, `Toggle` and `ToggleGroup` only at touch size, and `SearchPill` and the
  banner search field are always capsules; ordinary fields and containers are rounded rectangles; an inner shape is the
  outer radius minus its inset (`rounded-in-card-2`); one focus outline (`FOCUS_RING`), never `ring-*`.
- **Density budgets** (§4c, measured by `semi density`): at most three frames inside each other, four text sizes and
  three colours (brand + status) in one box, text 12px from a box's sides and 8px from its top and bottom, a list row at
  least `h-control` tall, 8px or more between boxes, one line between two things (no `border-b` on a card's last row).

## Draft first

A new screen, a layout change or a multi-step flow starts as a **draft**: an unlinked route
(`app/(draft)/<name>/page.tsx`, not in the nav) built from Semi components with typed mock fixtures next to it
(`fixtures.ts`), and `?state=` to switch between its states (`?state=empty`, `loading`, `error`, `many`). Small changes to an
existing screen skip the draft, and the owner may skip it for a task: then build the real page directly.

1. Check it at 375px and 1280px in both themes (your own verification), then review it **live**: run it on a dev server and
   keep it up while the owner reviews. If the screen needs a login, give a fictional seeded account, never a real or
   production one. Build the real page only after they approve.
2. **On approval, keep what was approved before anything is deleted:** `npx semi shots <screen>=<draft url> --out
   docs/ui-approved/<screen>` (one more `<screen>-<state>=<url>` per state) and the done list as a text file beside the pictures;
   commit both. Fixtures are fictional, so nothing private is in them.
3. Build the real page from the draft's own components, replacing the fixtures with real data. Then delete the draft
   route and its fixtures; nothing outside the draft imports them.
4. Compare the build with those pictures (step 5 of the order above). A change to an approved part goes back to the owner
   first; when they approve another look, the pictures are taken again.

**Final check** for every page you built, at 375 and 1280, dark and light: is the first record visible without scrolling?
One `h1`? At most one filled main button? Does every colour mean something? Does it look like the approved picture?
