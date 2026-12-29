# A record: detail, overlay, list + reader, mail

Full rules: `DESIGN_SYSTEM.md` §4 "A phone's headers", §4a, §9.

- A record of a list opens in a `DetailOverlay` with `useDetailParam` (`?open=`, `npx semi example detail-overlay`), not a
  new page. Its actions go in `actions` (one primary, a status change included, + ⋯), facts in `side`.
- Phones need nothing extra: these, `ReaderHeader`'s and a form's `FormActions` actions move to the header's top right by
  themselves, with large titles: never your own phone header or footer buttons.
- A detail panel's title is whole at rest and one line once scrolled, both drawn by `ReaderHeader` / `DetailOverlay`: pass
  `action` as the object with an `icon` (a narrow panel shows the icon), never clamp or re-title it yourself.
- The record's status is `state={{ tone, label }}` on its header; the Badge stays in the body.
- **A file someone attached** (a mail, a message, a record): `Attachment` in an `ItemGroup`, never a row of your own.

## Recipe: Detail page

- **Desktop:** `MinimalHeader` (no `left` under `AppShell`: the route header has the breadcrumb; one action) or the overlay
  above · facts as label / value rows in a `Card` · one main action (`SplitButton` when it has variants) + ⋯ `Menu` · related
  lists below.
- **Phone:** one column · in the overlay, `actions` sits at the header's top right (a tablet: a bar pinned at the bottom); on a detail page, the header's one action
  + ⋯ · `Menu` opens as a bottom sheet.

## Recipe: List + reader (mail, tickets, chat; `npx semi example list-reader`)

- **Desktop:** `ListReaderLayout` + sticky `ReaderHeader` in `Page fixed` under `AppShell page="fixed"` (a shared layout
  passes `page` per route): list card + reader card, independent scrollers, `?open=` via `useDetailParam`, `useRecordCrumb`;
  nothing preselected, `empty` until a pick.
- `ReaderHeader`: wrapping title left, `[•••]` and one main action (Trả lời) right.
- Its search and filters go in `Page toolbar` (`StickyContextBar` + `SearchPill`) above both panes, never inside one, never
  `SearchInput`.
- `hideList` when people need the room of the list (1.5.0+), never a hide button of your own.
- A chat's reply box is `ChatComposer sticky` (send inside; `emptyAction` for "draft for me", `triggers` for / snippets).
- **Phone:** the list; opening a record swaps to the reader with a Back button; the page's title, search and filters leave
  with the list.

## Recipe: Mail (email, a ticket written as a document; the inbox of `npx semi example list-reader`)

- The list + reader above. Large title = subject, sender and time under it, then recipients, text, `Attachment`s; it opens
  at the top. Several mails are blocks, never bubbles.
- Header: back, ⋯ (reply all, forward), **Trả lời**.
- Reply, forward and new mail open the composer form (`Modal` or page, `MultiCombobox freeEntry`, `FormActions` "Gửi"), no
  box under the text.
- Send = close + `toast.undo("Đã gửi thư", reopen, { onCommit: send })`.
- **Phone:** the record is a full screen: the same, top to bottom.
