# Option sheet

A bottom sheet to choose among options, iOS style: "Bỏ chọn" · the title · "Xong" in the head, check rows in inset rounded groups, a search field and suggestions only above 5 options. One choice closes on a pick, several stay open. The sheet of every CustomSelect below 640px and of a sort-only config; FilterSheet shows the same list on a page pushed inside its own sheet.

## When to use

- A choice among many options on a phone: a filter group, a field of a form, a long list a popover would crop.
- Any sheet of check rows: CheckRow is the row (radio with mode="single", checkbox with "multi") of a rounded `bg-panel` group on a `Drawer grouped` sheet; MatchText bolds the part of a label that matches the search.

## Use something else when

| Need | Use |
|---|---|
| A choice among 2 to 5 exclusive options that fit on the screen | SegmentedControl |
| All filters of a list page on a phone | FilterSheet |
| A form field with a list on any width | CustomSelect |

## Import

```tsx
import { OptionSheet, CheckRow, MatchText } from "@semi/ui";
```

## Examples

### One choice (single)

```tsx
"use client";

import { useState } from "react";
import { Button, OptionSheet } from "@semi/ui";

const SIZES = [
  { value: "all", label: "Tất cả" },
  { value: "s", label: "Nhỏ" },
  { value: "m", label: "Vừa" },
  { value: "l", label: "Lớn" },
];

/** One choice (`single`): a pick closes the sheet; `clearValue` is what shows while nothing is chosen. 5 options or fewer: no search, medium height. */
export default function OptionSheetSingle() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Cỡ: {SIZES.find((o) => o.value === (selected[0] ?? "all"))?.label}</Button>
      <OptionSheet open={open} onClose={() => setOpen(false)} title="Cỡ" options={SIZES} selected={selected} onChange={setSelected} single clearValue="all" />
    </>
  );
}
```

### Many options: search and suggestions

```tsx
"use client";

import { useState } from "react";
import { Button, OptionSheet } from "@semi/ui";

const CITIES = Array.from({ length: 40 }, (_, i) => ({ value: `c${i}`, label: `Thành phố ${i + 1}`, suggested: i < 3 }));

/** More than 5 options: a search field (marks ignored, the match in bold) and "Gợi ý" above the list; it opens at large with a search, a long list at medium and grows when scrolled. */
export default function OptionSheetMany() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(["c1"]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Thành phố: {selected.length || "Tất cả"}</Button>
      <OptionSheet open={open} onClose={() => setOpen(false)} title="Thành phố" options={CITIES} selected={selected} onChange={setSelected} />
    </>
  );
}
```

## API

### OptionSheet

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `title` * | `string` |  | Names the sheet (its centred heading). |
| `options` * | `SheetOption[]` |  | The options. Rows of one `group` share a rounded group; in a group either every option has an `icon` / `leading` or none is shown. |
| `selected` * | `string[]` |  | The chosen values (none while `clearValue` is in effect). |
| `onChange` * | `(selected: string[]) => void` |  |  |
| `single` | `boolean` | `false` | One choice: a pick replaces the selection and closes the sheet. |
| `clearValue` | `string` |  | `single`: the option shown while nothing is chosen ("All"); picking it gives `[]`. |
| `clearable` | `boolean` | `true` | Show "Bỏ chọn" at the leading side of the head (disabled while nothing is chosen). |
| `searchAbove` | `number` | `SHEET_SEARCH_ABOVE` | Options above which the search field and suggestions show. |
| `history` | `boolean` | `true` | The back swipe closes the sheet (Drawer `history`). |

### CheckRow

One choice of a list in a sheet (iOS inset grouped style): a row of a rounded group, its separator inset to the text,
the label, its count and a check mark at the end while chosen. Put the rows of one group in one `rounded-card bg-panel`
box on a `bg-canvas` surface (`Drawer grouped`); give every row of a group an icon or none. A radio
(`mode="single"`, put in a `role="radiogroup"`) or a checkbox (`"multi"`, in a `role="group"`). `query` bolds the
matching part of the label. At least 44px high.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` * | `string` |  |  |
| `checked` * | `boolean` |  |  |
| `onChange` * | `() => void` |  |  |
| `mode` | `'single' \| 'multi'` | `"multi"` |  |
| `count` | `number` |  | Rows with this choice. |
| `query` | `string` |  | The search text: its match in the label is bold. |
| `disabled` | `boolean` |  |  |
| `tabIndex` | `number` |  | Roving tabindex of the list (OptionSheet): 0 for the one tab stop, -1 for the rest. |
| `rowKey` | `string` |  | Identifies the row for the list's arrow keys. |
| `icon` | `IconName` |  | An icon before the label (a `FilterOption.icon`). |
| `leading` | `React.ReactNode` |  | Anything else before the label (a `CustomSelect` option's icon node). |
| `title` | `string` |  | Tooltip. |

### MatchText

`text` with the first match of `query` in bold (marks and case ignored); plain text without a query.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` * | `string` |  |  |
| `query` | `string` |  |  |

## Accessibility

- The sheet is a modal dialog named by its centred title; the rows are a radiogroup (single) or a group of checkboxes (multi) with the same name. A row is one button of at least 44px; the check mark is decoration (aria-checked says it).
- The back swipe or Back closes the sheet (it owns one history entry), Escape clears a non-empty search first and then closes. The search field does not take focus on touch (no keyboard opens until it is tapped).
- There is no X: "Xong" at the trailing side of the head closes, and so do Escape, the backdrop and a drag down. "Bỏ chọn" at the leading side is disabled while nothing is chosen.

## Notes

- More than 5 options: the search field and "Gợi ý" (the options with suggested: true, listed again at the top while the search is empty). 5 or fewer: check rows only. With a search the sheet opens at large; a list of more than 12 options opens at medium and grows to large when scrolled; a short list stays at medium. All options are rendered: above about 200, a windowed list is a follow-up. The height is chosen when the sheet opens: one opened while its options still load stays at medium when they arrive (on purpose, so it never jumps under the finger; a long list still grows to large on scroll).
- Owner to confirm: what "suggestions" are. The kit only shows what the app flags (suggested: true); it never ranks.
- single: onChange gets [value], or [] for the clearValue; the sheet closes. Without a clearValue "Bỏ chọn" (the head's leading action) gives []; pass clearable={false} when a value is always needed (a sort, a form select).
- Look: the sheet's surface is bg-canvas, the rows sit in rounded bg-panel groups (one per `group` heading, "Gợi ý" its own) with separators inset to the text. In a group every option has an icon (`icon` or `leading`) or none is shown: one option without drops them all.

<!-- GENERATED by scripts/build-docs.mjs from examples/option-sheet/ and the types in src/ -->
