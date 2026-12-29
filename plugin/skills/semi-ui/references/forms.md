# Forms, dialogs, feedback

Full rules: `DESIGN_SYSTEM.md` §9b (forms), §14c (feedback).

## Recipe: Form (`npx semi example form-actions`)

- **Desktop:** `Field` + `Input` / `CustomSelect` / `CustomCombobox` / `MultiCombobox` (`freeEntry` for mail recipients /
  tags) / `OptionCards` / `DatePicker` … in `FORM_PAGE` (`max-w-2xl`) · `text-overline` section labels for groups · a
  picker's option takes its mark as `icon` (channel, bank); leave `CustomSelect`'s `sheet` alone · `FormActions` (Huỷ, then
  Lưu / Tạo) · `useUnsavedGuard`, `useFormValidation`.
- **Phone:** one column · fields 16px · `FormActions` moves by itself: Lưu / Tạo at the header's top right, the rest in ⋯, no footer
  and no Huỷ (‹ / × does that).

## Rules

- `FormActions`: Huỷ ghost, then Lưu / Tạo, destructive on the left, sticky on a page, `placement="modal"` in a Modal
  footer.
- `Field kind="email|tel|number|money|url|search|password"`.
- `useFormValidation` + `FormErrorSummary`: error on blur then change, never a toast.
- Page forms `max-w-2xl`, never `mx-auto`.
- A few fields: a `Modal`, its main button visible without scrolling. More: a page.
- Ask only what the person must decide now. What the backend can take but nobody needs here is not a field; what can be
  worked out is not asked.

## Dialogs and feedback

- One toast API (`toast.success|error|warning|info`, `toast.undo(title, restore)`, `toast.promise`), no toast library or
  local wrapper (a touch device's toast is an iOS-style blurred banner that Semi draws: never your own `backdrop-blur`,
  `own-blur`). `npx semi example toast`. A toast tells only an unseen or dangerous result (sent mail: with undo), never one
  already on screen, a chat message or a modal's answer.
- Confirm or just undo is your judgment (§14c): `confirmDelete({ name })` names the object and is followed by `toast.undo`.
- Cancelling something that stays on record is `confirmDialog` with the verb ("Huỷ đơn" / `cancelLabel: "Giữ đơn"`), never
  "Xoá".
- Other dialogs are `Modal` / `Drawer` / `confirmDialog`.
- Back / the back swipe already closes all of these (and menu sheets, the full-screen chat, an app dialog on `useDialog`):
  write no `popstate` / `history` handling for it.
- A dialog with typed work: its `onClose` keeps the draft or asks.
- In a dialog, never React's `autoFocus` (closing loses focus); `data-autofocus` opens the phone keyboard, only where typing
  is the point.
