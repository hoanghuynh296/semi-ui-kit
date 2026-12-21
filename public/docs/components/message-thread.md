# Message thread

A chat between people, short messages back and forth (not email): `MessageThread` with `ThreadMessage`s, and `ChatComposer sticky` under it. It opens at the newest message, never past its start, always follows the user's own send, follows the other side only at the end (else "jump to latest"), and each message shows its own state: sending, failed with retry, time.

## When to use

- Short messages back and forth between people: a chat with a customer, a support chat, comments on a record.

## Use something else when

| Need | Use |
|---|---|
| Email, a ticket written as a document, other long reading | The mail recipe (doc list-reader, inbox): sender, recipients, time, Attachment; reply in the header opening the composer form |
| A conversation with an AI | AIChat (or ChatList + UserMessage / AssistantMessage) |
| A log of events on a record (who changed what) | ItemGroup |

## Import

```tsx
import { MessageThread, ThreadMessage } from "@semi/ui";
```

## Examples

### A thread with a customer

Send: the message shows sending, then its time; a failed one has retry. The customer answers after a moment: scrolled up, you stay where you are.

```tsx
"use client";

import { useState } from "react";
import { ChatComposer, MessageThread, ThreadMessage, type MessageStatus } from "@semi/ui";

type Message = { id: number; own: boolean; text: string; time: string; status?: MessageStatus };
const HISTORY: Message[] = [
  ...Array.from({ length: 8 }, (_, i) => ({ id: i, own: i % 2 === 1, time: `08:1${i}`, text: i % 2 ? `Dạ shop đã ghi lại, mục ${i} ạ.` : `Mình hỏi thêm về đơn, mục ${i + 1}.` })),
  { id: 8, own: false, time: "08:20", text: "Mã vận đơn mình nhận được là GM2041VN8842190375566120948837261500934 đúng không?" },
  { id: 9, own: true, time: "08:21", status: "failed", text: "Dạ đúng ạ, đơn đang trên đường." },
];

/** A thread with a customer in its own scroller: it opens at the newest message, follows what you send, and the state of
 *  a message is on it (sending, failed with retry, time), so nothing is toasted. */
export default function MessageThreadExample() {
  const [messages, setMessages] = useState(HISTORY);
  const [text, setText] = useState("");
  const set = (id: number, status?: MessageStatus) => setMessages((m) => m.map((x) => (x.id === id ? { ...x, status } : x)));
  const deliver = (id: number) => {
    set(id, "sending");
    setTimeout(() => set(id), 600);
  };
  const send = (value: string) => {
    const id = messages.length;
    setMessages((m) => [...m, { id, own: true, text: value, time: "Vừa xong" }]);
    setText("");
    deliver(id);
    // the customer answers a moment later
    setTimeout(() => setMessages((m) => [...m, { id: m.length, own: false, text: "Mình nhận được rồi, cảm ơn shop.", time: "Vừa xong" }]), 1500);
  };

  return (
    <div className="h-[440px] max-w-xl overflow-y-auto overscroll-contain rounded-card border border-line bg-panel [--semi-app:var(--semi-panel)] flex flex-col">
      <MessageThread label="Trò chuyện với Phạm Ngọc Mai">
        {messages.map((m) => (
          <ThreadMessage key={m.id} own={m.own} author={m.own ? undefined : "Phạm Ngọc Mai"} time={m.time} status={m.status} onRetry={() => deliver(m.id)}>
            {m.text}
          </ThreadMessage>
        ))}
      </MessageThread>
      <ChatComposer sticky value={text} onChange={setText} onSend={send} ariaLabel="Trả lời Phạm Ngọc Mai" placeholder="Viết trả lời…" />
    </div>
  );
}
```

## API

### MessageThread

A chat between people: short messages back and forth (role="log"), in the scroller around it. Not for email or other
long reading. It opens at the newest message, never past its start (a long one is read from its beginning);
after the user's own send it scrolls to that message wherever they were; someone else's is followed only while they are
at the end, else "jump to latest" shows above the composer. In a `ListReaderLayout` another thread opens at its end by
itself; elsewhere give it `key={conversationId}`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | `string` |  | Accessible name of the log (who the conversation is with). |
| `className` | `string` |  | Classes of the list of messages (its padding and gap). |
| `children` * | `React.ReactNode` |  | `ThreadMessage`s, oldest first. |

### ThreadMessage

One message of a person in a `MessageThread`: `own` (the user's) on the right, the other side on the left. Its state is
on it: `status="sending"`, `"failed"` with `onRetry`, else `time`. Text they typed wraps, long unbroken strings too.

| Prop | Type | Default | Description |
|---|---|---|---|
| `own` | `boolean` | `false` | The user's own message (or their side's: the shop's reply to a customer). |
| `author` | `React.ReactNode` |  | Who wrote it, above the message. |
| `time` | `React.ReactNode` |  | When it was sent, under the message. |
| `status` | `'sending' \| 'failed'` |  |  |
| `onRetry` | `() => void` |  | Sends a failed message again. |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- The messages are a role="log" (give it `label`): a new one is announced. Sending and failed are a status line on the message with a filled icon and words; retry is a named button. "Jump to latest" is a named button.

## Notes

- No toast for a message: the message itself says sending, failed (with retry) or its time.
- The thread uses the scroller around it (the reader of `ListReaderLayout`, a record), never one of its own, so a large title scrolls with it. In a `ListReaderLayout` each thread opens at its end; elsewhere give it `key={conversationId}`.

<!-- GENERATED by scripts/build-docs.mjs from examples/message-thread/ and the types in src/ -->
