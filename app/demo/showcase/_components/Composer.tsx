"use client";

import { useMemo, useState } from "react";
import { Button, Field, FileDrop, FormActions, Input, Modal, MultiCombobox, Textarea, type FileRejection, type MultiComboboxOption } from "@semi/ui";
import { onScreen } from "../_lib/data";
import { CONTACTS, SHOP, isEmail, nameOf } from "../_lib/email";
import { useMailbox } from "../_lib/mailbox";

const MAX_SIZE = 25_000_000;
const BAD_ADDRESS = "Có địa chỉ chưa đúng: sửa hoặc bỏ trước khi gửi";

/** The one mail composer: new mail, reply, reply all, forward and drafts all open here. */
export function Composer() {
  const { drafts, composing, conversations, updateDraft, closeComposer, discardDraft, send } = useMailbox();
  const draft = drafts.find((d) => d.id === composing) ?? null;
  const [tried, setTried] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string>();

  // contacts first, then every other address the mailbox has seen, so a reply to anyone can be addressed
  const options = useMemo<MultiComboboxOption[]>(() => {
    const known = new Set(CONTACTS.map((c) => c.email));
    const seen = [...new Set(conversations.flatMap((c) => c.mails.flatMap((m) => [m.from, ...m.to, ...m.cc])))].filter((e) => e !== SHOP.email && !known.has(e));
    return [
      ...CONTACTS.map((c) => ({ value: c.email, label: c.name, group: c.group })),
      ...seen.map((e) => ({ value: e, label: nameOf(e), group: "Khác" })),
    ];
  }, [conversations]);

  if (!draft) return null;

  const title = draft.conversationId ? "Trả lời" : draft.subject.startsWith("Fwd:") ? "Chuyển tiếp" : "Thư mới";
  const bad = (list: string[]) => !list.every(isEmail);
  const toError = bad(draft.to) ? BAD_ADDRESS : tried === draft.id && !draft.to.length ? "Nhập ít nhất một người nhận" : undefined;
  const ccError = bad(draft.cc) ? BAD_ADDRESS : undefined;
  const set = (patch: Parameters<typeof updateDraft>[1]) => updateDraft(draft.id, patch);
  // a reply's draft is said on its open thread: no toast about where it went
  const close = () => closeComposer(draft.conversationId ? onScreen("email", draft.conversationId) : false);
  const WHY = { type: "sai định dạng", size: "quá 25 MB", directory: "là thư mục", duplicate: "đã đính kèm", multiple: "thừa" } as const;

  return (
    <Modal
      open
      onClose={close}
      title={title}
      maxWidth="max-w-2xl"
      closeOnBackdrop={false}
      footer={
        <FormActions
          placement="modal"
          onCancel={close}
          submitLabel="Gửi"
          moreActions={[{ label: "Lưu nháp", icon: "folder", onSelect: close }]}
          onSubmit={() => {
            setTried(draft.id);
            if (draft.to.length && !bad(draft.to) && !bad(draft.cc)) send(draft.id);
          }}
          destructive={
            // quiet: the toast after it undoes
            <Button variant="subtle" icon="trash" onClick={() => discardDraft(draft.id)}>
              Bỏ thư
            </Button>
          }
        />
      }
    >
      <div className="flex flex-col gap-stack">
        <Field label="Đến" required error={toError}>
          <MultiCombobox freeEntry validate={isEmail} value={draft.to} onChange={(to) => set({ to })} options={options} placeholder="Tên hoặc địa chỉ email" />
        </Field>
        <Field label="Cc" error={ccError}>
          <MultiCombobox freeEntry validate={isEmail} value={draft.cc} onChange={(cc) => set({ cc })} options={options} />
        </Field>
        <Field label="Tiêu đề">
          <Input className="max-sm:text-input" value={draft.subject} onChange={(e) => set({ subject: e.target.value })} />
        </Field>
        <Field label="Nội dung">
          <Textarea className="max-sm:text-input" autoGrow rows={8} value={draft.text} onChange={(e) => set({ text: e.target.value })} />
        </Field>
        <Field label="Tệp đính kèm" error={fileError}>
          <FileDrop
            multiple
            maxSize={MAX_SIZE}
            hint="Mỗi tệp tối đa 25 MB"
            items={draft.attachments.map((a) => ({ id: a.name, name: a.name, size: a.size, status: "done" as const }))}
            onAdd={(files) => {
              setFileError(undefined);
              set({ attachments: [...draft.attachments, ...files.map((f) => ({ name: f.name, size: f.size }))] });
            }}
            onReject={(r: FileRejection[]) => setFileError(r.map((x) => `${x.file.name}: ${WHY[x.reason]}`).join("; "))}
            onRemove={(id) => set({ attachments: draft.attachments.filter((a) => a.name !== id) })}
          />
        </Field>
      </div>
    </Modal>
  );
}
