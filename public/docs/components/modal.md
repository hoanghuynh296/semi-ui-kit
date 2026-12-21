# Modal

The shared dialog: full screen on phones, a centred panel from sm up, with title, description, body and footer. Focus is trapped and returns to the opener.

## When to use

- A short task that needs the user's full attention (edit settings, create an item).
- A confirmation that runs an action and must stay open until it is done, or on failure: role="alertdialog" with busy.

## Use something else when

| Need | Use |
|---|---|
| Yes / no before a dangerous action (data, sensitive, money) that then runs on its own; a normal one is only toast.undo | confirmDialog() |
| Filters or details beside the page | Drawer |
| A short message after an action | toast() |

## Import

```tsx
import { Modal } from "@semi/ui";
```

## Examples

### Form in a modal

```tsx
"use client";

import { useState } from "react";
import { Button, Field, Input, Modal } from "@semi/ui";

export default function ModalBasic() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="sliders" onClick={() => setOpen(true)}>
        Cấu hình in
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cấu hình in nâng cao"
        description="Áp dụng cho các bản in tiếp theo."
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
              Lưu
            </Button>
          </>
        }
      >
        <Field label="Tốc độ lớp đầu">
          <Input defaultValue="50 mm/s" />
        </Field>
        <Field label="Độ dày lớp">
          <Input defaultValue="0.20 mm" />
        </Field>
      </Modal>
    </>
  );
}
```

### Confirmation that runs an action

role="alertdialog" with busy: the dialog stays open while the action runs and when it fails (the first try fails here). Closing a dialog after the 10 second limit does not cancel the action: report its result with a toast.

```tsx
"use client";

import { useState } from "react";
import { Alert, Button, Modal } from "@semi/ui";

const save = (fail: boolean) => new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error()) : resolve()), 1200));

export default function ModalConfirm() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [tries, setTries] = useState(0);
  const [published, setPublished] = useState(false);

  const publish = async () => {
    setBusy(true);
    setError(false);
    setTries(tries + 1);
    try {
      await save(tries === 0); // the first try fails, so the dialog stays open with the error
      setOpen(false);
      setPublished(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        icon="upload"
        onClick={() => {
          setTries(0);
          setError(false);
          setPublished(false);
          setOpen(true);
        }}
      >
        Xuất bản
      </Button>
      <span role="status" className="text-ui text-muted">
        {published ? "Đã xuất bản" : "Bản nháp"}
      </span>
      <Modal
        role="alertdialog"
        open={open}
        onClose={() => setOpen(false)}
        busy={busy}
        title="Xuất bản bài viết?"
        maxWidth="max-w-md"
        footer={
          <>
            <Button size="modal" disabled={busy} onClick={() => setOpen(false)}>
              Để sau
            </Button>
            <Button size="modal" variant="primary" loading={busy} onClick={publish}>
              Xuất bản
            </Button>
          </>
        }
      >
        <p className="text-ui text-body">Mọi người có đường dẫn sẽ đọc được bài viết này.</p>
        {error && <Alert tone="danger" title="Chưa xuất bản được, thử lại." />}
      </Modal>
    </div>
  );
}
```

### A select and a popover inside a modal

```tsx
"use client";

import { useState } from "react";
import { Button, CustomSelect, DatePicker, Field, Modal, Popover } from "@semi/ui";

export default function ModalLayers() {
  const [open, setOpen] = useState(false);
  const [material, setMaterial] = useState("pla");
  const [day, setDay] = useState("2026-11-12");
  return (
    <>
      <Button icon="sliders" onClick={() => setOpen(true)}>
        Chọn vật liệu
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Vật liệu in"
        footer={
          <Button size="modal" variant="primary" onClick={() => setOpen(false)}>
            Xong
          </Button>
        }
      >
        <Field label="Vật liệu">
          <CustomSelect
            variant="field"
            value={material}
            onChange={setMaterial}
            options={[
              { value: "pla", label: "PLA" },
              { value: "petg", label: "PETG" },
              { value: "abs", label: "ABS" },
            ]}
          />
        </Field>
        <Field label="Ngày in">
          <DatePicker value={day} onChange={setDay} />
        </Field>
        <Popover label="Nhiệt độ gợi ý" trigger={<Button>Nhiệt độ gợi ý</Button>}>
          <p className="text-ui text-body">PLA 200–220 °C, PETG 230–250 °C.</p>
          <Button>Áp dụng</Button>
        </Popover>
      </Modal>
    </>
  );
}
```

### Long title and long body

The title wraps and clamps to 3 lines (the chevron shows the rest, also on touch); the body scrolls with a soft edge where more content continues, gone at its end. A short body shows no edge.

```tsx
"use client";

import { useState } from "react";
import { Button, Modal } from "@semi/ui";

const TITLE = "Xoá khoá học “Tiếng Anh giao tiếp cho người mới bắt đầu – lớp buổi tối thứ Ba và thứ Năm” cùng toàn bộ bài tập đã nộp?";

/** A long title wraps (3 lines, then the chevron shows the rest); a long body scrolls with a soft edge where it continues. */
export default function ModalLongContent() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="trash" onClick={() => setOpen(true)}>
        Xoá khoá học
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
        title={TITLE}
        footer={
          <>
            <Button size="modal" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button size="modal" variant="danger" onClick={() => setOpen(false)}>
              Xoá
            </Button>
          </>
        }
      >
        {Array.from({ length: 30 }, (_, i) => (
          <p key={i} className="text-ui text-body">
            Bài tập {i + 1}: bài nộp của 24 học viên và nhận xét của giáo viên sẽ bị xoá.
          </p>
        ))}
      </Modal>
    </>
  );
}
```

## API

### Modal

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` * | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `title` * | `React.ReactNode` |  |  |
| `description` | `React.ReactNode` |  | Optional one-line description under the title (announced with the dialog). |
| `footer` | `React.ReactNode` |  | Action buttons rendered inside MODAL_FOOT (use MODAL_BTN_PRIMARY / MODAL_BTN_SUBTLE / MODAL_BTN_DANGER or <Button size="modal">). A form's footer is `<FormActions placement="modal" …>`: below md its Submit then sits at the header's right, Cancel goes (× does it) and the footer with it. |
| `maxWidth` | `string` | `"max-w-lg"` | Width class on >= sm screens (e.g. "max-w-md", "max-w-lg", "max-w-2xl"). |
| `closeOnBackdrop` | `boolean` | `true` | Close when the backdrop is clicked (turn off for forms that would lose input). |
| `autoFocusFirstField` | `boolean` | `true` | Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. |
| `role` | `'dialog' \| 'alertdialog'` | `"dialog"` | "alertdialog" for a question the user must answer (confirm an action): the description and the body are read with the title, and the X goes (see `closeButton`). Put the safe button first in `footer`, or mark it `data-autofocus`. |
| `closeButton` | `boolean` |  | Show the X in the header. Default: shown, except in an `alertdialog` with a `footer` (its buttons answer it). With `false`, the dialog needs a button that closes it: on a phone there is no backdrop to tap and no Escape key. |
| `busy` | `boolean` |  | An action is running: holds the dialog open (Escape, the backdrop and the X do nothing) and keeps focus in it while its buttons are disabled. The hold ends when `busy` is false again, or after 10 seconds: then Escape, the backdrop and an X call `onClose` again, so an action that never settles cannot trap the user. Closing does not cancel the action. |
| `history` | `boolean` | `true` | The back swipe / Back button closes the dialog (calls `onClose`) instead of leaving the page: it owns one history entry while open, and closing by hand pops it (`docs/DESIGN_SYSTEM.md` §4a "Back and overlays"). `false`: no entry, for an app that handles Back itself (a dialog whose open state is its own route, a test that counts history entries). |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- role="dialog" (or "alertdialog") + aria-modal, labelled by the title; Escape and the close button close it; focus trap and focus return built in; page scroll is locked.
- Autofocuses the first field on devices with a physical keyboard ((hover: hover) and (pointer: fine)) unless autoFocusFirstField={false}; touch phones keep the on-screen keyboard closed.
- Back / the back swipe does what × does (onClose) and the page under it stays: write no popstate handling. A form with typed work keeps the draft or asks in onClose; while it stays open it keeps that history entry.
- Layers inside it (CustomSelect, Popover, Menu, DatePicker, Tooltip) handle Escape first: Escape closes the open layer, a second Escape closes the Modal. Tab in a portaled layer stays with that layer; focus that leaves the Modal comes back.
- On a phone (below md) the close button is at the left, where Back is, first in the tab order; a `FormActions` footer becomes the header's ⋯ and Submit.
- A title longer than 3 lines gets an expand button (aria-expanded, aria-controls the title). The scroll edges are aria-hidden.
- An expanded title is capped at 40dvh and scrolls (focusable), so a very long title never pushes the footer off the screen.
- role="alertdialog": the description and the body are read with the title (aria-describedby); no close button when there is a footer (closeButton overrides). Focus starts on the first button, or on the one marked data-autofocus: put the safe one first.
- history: a dialog owns one history entry while open, so Back (the back swipe) closes it; `history={false}` leaves it out for an app that handles Back itself.
- busy: Escape, the backdrop and the close button do nothing; a focused button that gets disabled hands focus to the panel, and gets it back when busy ends. The hold ends with busy, or after 10 seconds: then Escape, the backdrop and a close button work again and "Vẫn đang xử lý…" is announced.

<!-- GENERATED by scripts/build-docs.mjs from examples/modal/ and the types in src/ -->
