# Confirm dialog

confirmDialog() asks one yes / no question and resolves to true or false; confirmDelete({ name }) is the delete form (names the object, red Xoá). Cancelling something (an order, a booking) is confirmDialog with the verb, not confirmDelete. Mount ConfirmHost once in the root layout. Never window.confirm.

## When to use

- Before a dangerous action: it affects data, something sensitive or money (judge from the project). Then still offer toast.undo.
- A normal action does not ask: do it and offer toast.undo.

## Use something else when

| Need | Use |
|---|---|
| A form or several fields | Modal |
| A confirmation that stays open while its action runs, or on failure | Modal role="alertdialog" with busy |
| A normal action that can be taken back | toast.undo() alone |
| Cancel an order, a booking, a subscription (the record stays) | confirmDialog({ confirmLabel: "Huỷ đơn", cancelLabel: "Giữ đơn", tone: "danger" }), not confirmDelete |

## Import

```tsx
import { ConfirmHost, confirmDialog, confirmDelete } from "@semi/ui";
```

## Examples

### Destructive confirmation

```tsx
"use client";

import { useState } from "react";
import { Button, confirmDialog } from "@semi/ui";

export default function ConfirmDanger() {
  const [result, setResult] = useState("");
  const remove = async () => {
    const ok = await confirmDialog({
      title: "Xoá bản in mẫu?",
      message: "Tệp G-code và dữ liệu lát cắt sẽ bị xoá vĩnh viễn.",
      confirmLabel: "Xoá",
      tone: "danger",
    });
    setResult(ok ? "Đã xoá" : "Đã huỷ");
  };
  return (
    <div className="flex items-center gap-3">
      <Button variant="danger" icon="trash" onClick={remove}>
        Xoá bản in
      </Button>
      {result && <span className="text-ui text-muted">{result}</span>}
    </div>
  );
}
```

### Delete

confirmDelete: the title names the object, the button is red and says Xoá.

```tsx
"use client";

import { Button, confirmDelete, toast } from "@semi/ui";

// A dangerous delete: the dialog names the object, the button is red ("Xoá"), Huỷ is the safe default. Afterwards one
// toast with "Hoàn tác" (hold the real delete until `onCommit`), never a second dialog.
export default function ConfirmDeleteExample() {
  const remove = async () => {
    if (await confirmDelete({ name: "Máy in xưởng 3", message: "Lịch sử in của máy cũng bị xoá." })) toast.undo("Đã xoá máy in", () => toast.success("Đã khôi phục máy in"));
  };
  return (
    <Button variant="danger" icon="trash" onClick={remove}>
      Xoá máy in
    </Button>
  );
}
```

### Cancel, not delete

confirmDialog with the verb in the title and on the red button, and a dismiss label that says what stays.

```tsx
"use client";

import { Button, confirmDialog, toast } from "@semi/ui";

// Cancelling a thing is not deleting it: the record stays, so never confirmDelete ("Xoá …?"). The title and the red
// button name the verb ("Huỷ đơn"), the other button says what is kept, never a second "Huỷ".
export default function ConfirmCancelExample() {
  const cancel = async () => {
    const ok = await confirmDialog({
      title: "Huỷ đơn DH-1042?",
      message: "Khách được báo đơn đã huỷ.",
      confirmLabel: "Huỷ đơn",
      cancelLabel: "Giữ đơn",
      tone: "danger",
    });
    if (ok) toast.undo("Đã huỷ đơn DH-1042", () => toast.success("Đã khôi phục đơn"));
  };
  return (
    <Button variant="danger-subtle" icon="close" onClick={cancel}>
      Huỷ đơn
    </Button>
  );
}
```

### Long message

The panel stays inside the screen (92dvh): the message scrolls with a soft edge, the title and the buttons always show.

```tsx
"use client";

import { useState } from "react";
import { Button, confirmDialog } from "@semi/ui";

const FILES = Array.from({ length: 40 }, (_, i) => `mau-${String(i + 1).padStart(2, "0")}.gcode`);

/** A message the caller does not control (a list from the server): it scrolls, the buttons always show. */
export default function ConfirmLongMessage() {
  const [result, setResult] = useState("");
  const remove = async () => {
    const ok = await confirmDialog({
      title: `Xoá ${FILES.length} tệp G-code?`,
      message: `Các tệp sau sẽ bị xoá vĩnh viễn:\n${FILES.join("\n")}`,
      confirmLabel: "Xoá",
      tone: "danger",
    });
    setResult(ok ? "Đã xoá" : "Đã huỷ");
  };
  return (
    <div className="flex items-center gap-3">
      <Button variant="danger" icon="trash" onClick={remove}>
        Xoá {FILES.length} tệp
      </Button>
      {result && <span className="text-ui text-muted">{result}</span>}
    </div>
  );
}
```

## API

### ConfirmHost

Mounted once in the root layout; renders the dialog opened by `confirmDialog()`.

No props of its own.

## Accessibility

- An alertdialog: focus starts on the safe button (Huỷ) in a danger dialog and on the confirm button otherwise; Escape cancels.
- The message describes the dialog (aria-describedby); while it scrolls it is focusable, so arrow keys scroll it.

## Notes

- <ConfirmHost /> goes once in the root layout (see Theme › Root layout); confirmDialog() works from any event handler.
- confirmDelete takes deleteTitle(name), deleteMessage (empty by default) and delete from the locale provider around ConfirmHost. Pass `message` to say what else goes, or that it cannot be undone when no undo follows.
- A `confirmLabel` that starts with the locale's cancel word ("Huỷ đơn", "Cancel order") turns the default dismiss button into the locale's `keep` ("Giữ lại"), so two buttons never read "Huỷ". Say what stays with `cancelLabel` ("Giữ đơn").

<!-- GENERATED by scripts/build-docs.mjs from examples/confirm-dialog/ and the types in src/ -->
