"use client";

import { useState } from "react";
import { ConfirmHost } from "../../../../../src/confirmDialog";
import { useUnsavedGuard } from "../../../../../src/useUnsavedGuard";

const note = (id: string) => ((window as unknown as { __discards?: string[] }).__discards ??= []).push(id);

// A form with unsaved changes (#144): a nav shortcut (Alt + digit) clicks the nav link, so this guard asks first.
export default function GuardPage() {
  const [text, setText] = useState("");
  const [other, setOther] = useState("");
  // two dirty guards on one page: a link click asks once and every onDiscard runs
  useUnsavedGuard(text !== "", { onDiscard: () => note("a") });
  useUnsavedGuard(other !== "", { onDiscard: () => note("b") });
  return (
    <>
      <label>
        Note <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label>
        Other <input value={other} onChange={(e) => setOther(e.target.value)} />
      </label>
      <div contentEditable suppressContentEditableWarning data-testid="editor">
        Rich text
      </div>
      <ConfirmHost />
    </>
  );
}
