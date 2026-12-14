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
