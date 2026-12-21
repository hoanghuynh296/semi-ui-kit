# Form actions, unsaved guard, validation

The same form behaviour everywhere: FormActions (Huỷ then Lưu / Tạo, sticky on a page, the footer of a Modal), useUnsavedGuard (nobody loses typed work), and validation that shows on blur then follows changes, with an Alert summary for several errors.

## When to use

- Every form: the action row is FormActions, never a hand-ordered pair of buttons.
- A create / edit screen or a form Modal on a phone: FormActions puts Submit at the header's top right by itself (save draft, discard: `moreActions` and `destructive`, in ⋯).
- A form that edits or creates a stored record, or holds text the person wrote (a page, a long modal): useUnsavedGuard(dirty). It asks where the values are: another SubNav item, a phone's way back to the list, a link, Back, reload. Not for search, filters, view options or a one-field quick input (invite by email): those are discarded silently, so they get no guard.
- Validation of a form with more than one required field: useFormValidation + Field error.

## Use something else when

| Need | Use |
|---|---|
| The action row of a confirmation (Xoá? Huỷ / Xoá) | confirmDialog |
| A setting that applies at once, no Save | Switch (it shows its own state: no toast unless it could not be saved) |
| The result of Save (saved, failed to reach the server) | Nothing when the screen shows it (the Save button goes disabled, the row changes); a toast only when the result is not in front of the user or the action is dangerous or serious; a problem inside a field is Field error, never a toast |
| Page-level buttons of a list (Thêm máy in) | PageActions / PageTitle |

## Import

```tsx
import { FormActions, useUnsavedGuard, useFormValidation, FormErrorSummary } from "@semi/ui";
```

## Examples

### Page form

Required fields, kinds for the phone keyboard, validation on blur then change, the summary for several errors, the guard, and Huỷ / Tạo.

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, FormActions, FormErrorSummary, Input, toast, useFormValidation, useUnsavedGuard } from "@semi/ui";

const EMPTY = { name: "", email: "", phone: "", price: "" };

export default function FormActionsPageForm() {
  const [values, setValues] = useState(EMPTY);
  const [saved, setSaved] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  // errors show after a field loses focus, then follow every change
  const form = useFormValidation(values, {
    name: (v) => (v.trim() ? undefined : "Nhập tên máy in."),
    email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? undefined : "Email chưa đúng, ví dụ ten@congty.vn."),
    phone: (v) => (v && !/^0\d{9}$/.test(v) ? "Số điện thoại gồm 10 số, bắt đầu bằng 0." : undefined),
  });
  // warns on reload, tab close, a link or back while this is true
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const { confirmLeave } = useUnsavedGuard(dirty);
  const router = useRouter();

  // the form is clean after a save (the guard popped its history entry itself), so confirmLeave goes straight on
  useEffect(() => {
    if (saved !== EMPTY) void confirmLeave(() => router.push("/components/button/"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.validate()) return;
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setSaved(values); // not dirty any more: leaving does not ask
      // the form goes on to a screen that does not show the new printer: say it. Where the next screen shows it, no toast
      toast({ title: "Đã tạo máy in", tone: "success" });
    }, 600);
  };

  return (
    <form data-form="page-form" onSubmit={save} noValidate className="w-full max-w-2xl flex flex-col gap-stack">
      <Field label="Tên máy in" required error={form.errors.name}>
        <Input value={values.name} onChange={set("name")} onBlur={form.blur("name")} />
      </Field>
      <Field label="Email liên hệ" kind="email" required error={form.errors.email}>
        <Input value={values.email} onChange={set("email")} onBlur={form.blur("email")} />
      </Field>
      <Field label="Số điện thoại" kind="tel" hint="Không bắt buộc." error={form.errors.phone}>
        <Input value={values.phone} onChange={set("phone")} onBlur={form.blur("phone")} />
      </Field>
      <Field label="Giá bán" kind="money">
        <Input value={values.price} onChange={set("price")} />
      </Field>
      <FormErrorSummary errors={form.errors} />
      <FormActions create loading={saving} onCancel={() => confirmLeave(() => router.back())} />
    </form>
  );
}
```

### Destructive action on the left

Editing an existing record: Xoá is alone on the left, away from Lưu, solid red because it deletes a stored record, and asks first (after the unsaved-changes question, if the form is dirty).

```tsx
"use client";

import { Button, confirmDelete, Field, FormActions, Input, toast, useUnsavedGuard } from "@semi/ui";
import { useState } from "react";

export default function FormActionsDestructive() {
  const [name, setName] = useState("Bambu X1C");
  const [saved, setSaved] = useState("Bambu X1C");
  const { confirmLeave } = useUnsavedGuard(name !== saved);

  const remove = async () => {
    if (await confirmDelete({ name: saved, message: "Lịch sử in của máy cũng bị xoá." })) toast.success("Đã xoá máy in");
  };

  return (
    <form
      data-form="destructive"
      className="w-full max-w-2xl flex flex-col gap-stack"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(name);
      }}
    >
      <Field label="Tên máy in" required>
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <FormActions
        onCancel={() => confirmLeave(() => setName(saved))}
        destructive={
          <Button variant="danger" icon="trash" onClick={() => confirmLeave(remove)}>
            Xoá máy in
          </Button>
        }
      />
    </form>
  );
}
```

### Discarding a draft is quiet

A mail composer: "Bỏ thư" is a subtle button with trash on the left, no question, an undo toast after. Solid red is only for deleting a stored record (the example above).

```tsx
"use client";

import { Button, Field, FormActions, Input, Textarea, toast, useUnsavedGuard } from "@semi/ui";
import { useState } from "react";

export default function FormActionsDiscard() {
  const [subject, setSubject] = useState("Báo giá bàn gỗ sồi");
  const [body, setBody] = useState("Chào anh Minh,\nEm gửi báo giá như đã trao đổi.");
  // the draft as last saved (an app autosaves it): typing since then is what the guard protects
  const [saved, setSaved] = useState({ subject, body });
  useUnsavedGuard(subject !== saved.subject || body !== saved.body);

  // the draft leaves the form (discarded or sent), with a way back
  const drop = (done: string, onCommit?: () => void) => {
    const kept = { subject, body };
    setSubject("");
    setBody("");
    setSaved({ subject: "", body: "" });
    toast.undo(
      done,
      () => {
        setSubject(kept.subject);
        setBody(kept.body);
        setSaved(kept);
      },
      { onCommit },
    );
  };

  return (
    <form
      data-form="discard"
      className="w-full max-w-2xl flex flex-col gap-stack"
      onSubmit={(e) => {
        e.preventDefault();
        // a sent mail cannot be recalled: it goes out when the undo window closes
        drop("Đã gửi thư", () => {} /* send here */);
      }}
    >
      <Field label="Tiêu đề">
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </Field>
      <Field label="Nội dung">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
      </Field>
      <FormActions
        submitLabel="Gửi"
        destructive={
          <Button variant="subtle" icon="trash" onClick={() => drop("Đã bỏ thư nháp")}>
            Bỏ thư
          </Button>
        }
      />
    </form>
  );
}
```

### In a Modal footer

placement="modal": the same order, 44px buttons on phones; the primary is type="button" with onSubmit because the footer sits outside the form.

```tsx
"use client";

import { useState } from "react";
import { Button, Field, FormActions, Input, Modal } from "@semi/ui";

export default function FormActionsModal() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button icon="edit" onClick={() => setOpen(true)}>
        Đổi tên máy in
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Đổi tên máy in"
        closeOnBackdrop={false}
        footer={<FormActions placement="modal" onCancel={close} onSubmit={close} />}
      >
        <Field label="Tên máy in" required>
          <Input defaultValue="Bambu X1C" />
        </Field>
      </Modal>
    </>
  );
}
```

### Compose: rare actions in ⋯

`moreActions` (save draft) and `destructive` (discard): in the footer from md; on a phone in ⋯ left of Send, at the top right.

```tsx
"use client";

import { useState } from "react";
import { Button, Field, FormActions, Input, Modal, Textarea, toast } from "@semi/ui";

const EMPTY = { to: "", body: "" };

// A compose form. From md: the footer. On a phone, from the same props: × at the left, ⋯ (save draft, discard) left of
// Send at the top right, and no Cancel.
export default function FormActionsCompose() {
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState(EMPTY);
  const close = () => setOpen(false);
  // takes the mail off the screen, with a way back
  const drop = (done: string, onCommit?: () => void) => {
    const kept = mail;
    close();
    setMail(EMPTY);
    toast.undo(done, () => (setMail(kept), setOpen(true)), { onCommit });
  };
  return (
    <>
      <Button icon="edit" onClick={() => setOpen(true)}>
        Soạn thư
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Thư mới"
        closeOnBackdrop={false}
        footer={
          <FormActions
            placement="modal"
            submitLabel="Gửi"
            onCancel={close}
            // toasts for what is not in front of the user: an email leaves the screen and cannot be recalled, so the send
            // is held while "Hoàn tác" shows; a draft is kept out of sight. A chat message shows its own state: no toast.
            onSubmit={() => drop("Đã gửi thư", () => {} /* send here */)}
            moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: () => toast({ title: "Đã lưu nháp" }) }]}
            destructive={
              <Button variant="subtle" icon="trash" onClick={() => drop("Đã bỏ thư nháp")}>
                Bỏ thư
              </Button>
            }
          />
        }
      >
        <Field label="Người nhận" kind="email" required>
          <Input value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} />
        </Field>
        <Field label="Nội dung">
          <Textarea rows={6} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
        </Field>
      </Modal>
    </>
  );
}
```

## API

### FormActions

Cancel (ghost) then Save / Create (primary), right-aligned, `destructive` on the left. Page forms stick to the bottom
of the screen, above the on-screen keyboard and the home indicator; in a Modal pass `placement="modal"` as the footer.

On a phone (below md) the same props give the header's form: in a Modal, and on a form screen (`create` with
`onCancel`, or a screen with a back button; the page's title is Semi's `PageTitle` / `Page title`, not two-column),
Submit sits at the top right level with the title, which stays stuck on one line; Cancel is left out, since ‹ / × does
that (give the Modal's `onClose` the same handler; a `cancelLabel` of your own moves to ⋯); `destructive` and
`moreActions` are in ⋯ left of Submit; the Modal's footer goes. One FormActions per screen moves; one inside a box of its
own that scrolls or clips (a panel) stays where it is.

| Prop | Type | Default | Description |
|---|---|---|---|
| `onCancel` | `() => void` |  | Huỷ: leaves the form (route back, close the modal). Omit for a form that cannot be cancelled. |
| `cancelLabel` | `React.ReactNode` |  | Text of the cancel button (default "Huỷ"). |
| `submitLabel` | `React.ReactNode` |  | Text of the primary button (default "Lưu", or "Tạo" with `create`). |
| `create` | `boolean` | `false` | The form makes something new: the primary reads "Tạo" instead of "Lưu". |
| `brand` | `boolean` | `false` | This form's primary is the product's signature action: the brand primary fill, also where main buttons are neutral. |
| `onSubmit` | `() => void` |  | Runs when the primary is pressed. Omit it inside a `<form>`: the button is then `type="submit"` and the form's `onSubmit` handles it (Enter in a field works too). Pass it in a Modal footer, which sits outside the form. |
| `loading` | `boolean` | `false` | The save is running: the primary shows a spinner and blocks clicks. |
| `disabled` | `boolean` | `false` | Disables the primary (nothing changed, or the form is invalid and the screen chose not to say so on press). |
| `destructive` | `React.ReactNode` |  | A destructive action shown alone on the left, away from the primary. How loud it is depends on what it destroys: - quiet, `<Button variant="subtle" icon="trash">`: throwing away what is being typed or anything with an undo (discard a draft, "Bỏ thư", remove an attachment); no question first, `toast.undo` after when there is something to bring back; - solid red, `<Button variant="danger">`: deleting a stored record for real (Xoá máy in); it asks first (`confirmDelete`), and that dialog's confirm is the red button too. Never solid red for a draft: every composer would carry a red button beside its Gửi. |
| `moreActions` | `MenuItem[]` |  | Rare actions of the form (save a draft, a preview): a ⋯ menu left of Cancel / Submit, on a phone's header left of Submit, together with `destructive`. Never one of them as a second button. |
| `placement` | `'modal' \| 'page'` | `"page"` | `page` (default): sticky at the bottom of the page. `modal`: the footer of a Modal (not sticky, stretched on phones by the footer). |
| `className` | `string` |  |  |

### useUnsavedGuard

Warns before unsaved values are lost, where they are typed (rule X1): leaving the section that holds them asks, the same on
a phone and a desktop: another `SubNav` item, a phone's way back to its list, a link, browser Back, reload. Each section
guards its own values: while another item or the list shows, the guard is asleep.

Use it only where losing the values costs real work (X2): a form that edits or creates a stored record, or text the person
wrote. Search, filters, view options and a one-field quick input (invite by email) are not guarded: they are discarded
silently, so leave the hook off them.

`dirty` is true while the form holds changes that are not saved (compare with the loaded values; false right after a
successful save, before navigating on). Prompt texts come from the locale table (`unsavedTitle`, `unsavedChanges`,
`leave`, `stay`). "Rời đi" resets nothing by itself: pass `onDiscard` and reset the typed draft there, so leaving always drops
it, on every device and every way out (a phone keeps the section mounted, hidden, under its list). Without `onDiscard`
the app's state is kept and the guard asks again when the person is back on that item.

No props of its own.

### useFormValidation

No props of its own.

### FormErrorSummary

The summary of a form with several errors: an `Alert` listing them, placed above `FormActions`. One error shows only
under its field (the summary renders nothing), so a form never says the same thing twice.

| Prop | Type | Default | Description |
|---|---|---|---|
| `errors` * | `Record<string, string \| undefined>` |  |  |
| `className` | `string` |  |  |

## Accessibility

- Tab order follows the visual order: destructive action, Huỷ, then the primary; Enter in a field submits the form (the primary is type="submit").
- Buttons are 44px high (h-11) below sm; the page bar sits above the on-screen keyboard and the home-indicator inset.
- On a phone, a form screen or Modal has its actions in the header (× or ‹, ⋯, Submit), in tab order before the fields; the submit button keeps its form, so Enter in a field still submits.
- A field error is announced (role="alert") and sets aria-invalid; the Alert summary (several errors) is role="alert" too.
- useUnsavedGuard asks with confirmDialog (a focus-trapped dialog, Escape stays); reload and tab close use the browser's own prompt.

## Notes

- On a phone (below md) the same props give the header's form. In a Modal, and on a form screen (`create` with `onCancel`, or a screen with a back button; the title is `PageTitle` / `Page title`, not a two-column page), Submit is at the top right level with the title, which stays stuck on one line; no Cancel (‹ / × does it: give the Modal's `onClose` the same handler; a `cancelLabel` of your own moves to ⋯); `moreActions` and `destructive` are in ⋯ left of Submit; no footer or bottom bar. Other forms (a section of a settings screen) keep their row.
- Destructive weight: discarding what is being typed or anything with an undo ("Bỏ thư", remove an attachment) is `variant="subtle" icon="trash"`, no question; deleting a stored record for real is solid `variant="danger"` after `confirmDelete`. A composer never shows a red button beside Gửi.
- Order: [destructive … ] Huỷ (ghost) Lưu (primary), right-aligned. "Tạo" (`create`) when the form makes something new, "Lưu" when it edits. Page forms are at most `max-w-2xl` (`FORM_PAGE`), labels above the fields, required fields marked `*` (Field `required`).
- Sticky: on a page FormActions is `sticky bottom-0` in the page's scroll area, over `bg-app` (the panel colour inside the AppShell card) with a line above, lifted above the keyboard (visualViewport) and padded by the safe-area inset. A page that scrolls inside an `overflow` box keeps the bar at the end of that box. In a Modal pass `placement="modal"` as the footer.
- Validation timing: nothing while a field is first filled, its error on blur, then on every change (it clears the moment it is fixed). On submit `form.validate()` touches every field. One error shows only under its field; two or more also show a FormErrorSummary above FormActions.
- Guard: `dirty` must be false right after a successful save, before you navigate on. It covers reload and tab close (beforeunload), link clicks and back / forward; for a navigation your own code starts (router.push after a button, a Huỷ that goes back) wrap it: `confirmLeave(() => router.back())`. While dirty one history entry is added so back can be asked about, popped once the form is clean (save, Huỷ, typed back), so no Back shows nothing; an agreed leave drops it first (nothing asks twice). A form inside a Modal or sheet adds none: Back there is the dialog's ×, so give its onClose the same question.
- Moves inside a two-column Page do not ask: another `?sub=` item, a phone's way back to the list. Keep the values in the page component, not in a section that unmounts on a switch.
- Texts (Huỷ, Lưu, Tạo, "Bạn có thay đổi chưa lưu…", Rời đi, Ở lại, "Có n mục cần sửa") are Vietnamese by default and come from SemiLocaleProvider. Mount ConfirmHost once in the root layout (useUnsavedGuard asks through it).
- Unsaved values are asked about where they are (X1) and only when they cost real work (X2). On a two-column page the guard belongs to the SubNav item the form turned dirty in: another item (mouse, keyboard, a link) and a phone's ‹ / Back to the list ask, the same as a link, Back out of the page or a reload; while another item or the list shows, the guard is asleep, so one section's values never make another ask. "Rời đi" leaves; it does not reset the app's own state (a form inside the item unmounts with it). Search, filters, view options and a one-field quick input are discarded silently: they get no `useUnsavedGuard`.

<!-- GENERATED by scripts/build-docs.mjs from examples/form-actions/ and the types in src/ -->
