# Chat messages

The parts of a conversation, to compose your own chat: UserMessage, AssistantMessage (+ ChatAnswer for a ChatItem), ChatThinking, ChatError, ChatCopyButton, ChatAvatar, ChatIntro, ChatSuggestion(s), ChatList and ChatComposer.

## When to use

- A chat that does not fit AIChat's layout; AI output inside another feature.
- A chat with a person (inbox chat, support chat, comments; not email): MessageThread (doc message-thread) with ChatComposer sticky under it, triggers for / snippets and emptyAction for "draft for me".

## Use something else when

| Need | Use |
|---|---|
| A standard assistant panel | AIChat |
| A reply box | ChatComposer, not a Textarea (or HintTextarea) beside a send button |

## Import

```tsx
import { UserMessage, AssistantMessage, ChatAnswer, ChatAvatar, ChatCopyButton, ChatError, ChatThinking, ChatIntro, ChatSuggestion, ChatSuggestions, ChatList, ChatComposer, CHAT_CHIP, CHAT_ROW } from "@semi/ui";
```

## Examples

### Messages

```tsx
import { AssistantMessage, ChatCopyButton, ChatError, ChatThinking, Markdown, UserMessage } from "@semi/ui";

const ANSWER = "Giảm quạt xuống **30%** và bật `Z-hop` khi di chuyển.";

export default function ChatMessagesParts() {
  return (
    <div className="flex flex-col gap-4 max-w-xl">
      <UserMessage time="08:10">Vì sao bản in PETG bị kéo sợi?</UserMessage>
      <UserMessage status="sending">Nhiệt đầu phun đang 250°C.</UserMessage>
      <UserMessage status="failed" onRetry={() => undefined}>Quạt đang chạy 60%.</UserMessage>
      <AssistantMessage actions={<ChatCopyButton text={ANSWER} />}>
        <Markdown text={ANSWER} />
      </AssistantMessage>
      <AssistantMessage busy>
        <ChatThinking label="Đang đọc cài đặt máy in" />
      </AssistantMessage>
      <ChatError onRetry={() => undefined}>Không kết nối được tới model.</ChatError>
      <ChatError tone="warning">Câu trả lời bị cắt vì quá dài.</ChatError>
    </div>
  );
}
```

### Your own chat from parts

```tsx
"use client";

import { useState } from "react";
import { ChatComposer, ChatIntro, ChatList, UserMessage } from "@semi/ui";

export default function ChatMessagesCompose() {
  const [items, setItems] = useState<string[]>([]);
  const [text, setText] = useState("");
  return (
    <div className="flex h-80 max-w-xl flex-col rounded-card border border-line bg-panel">
      <ChatList label="Ghi chú" empty={items.length === 0}>
        {items.length === 0 ? (
          <ChatIntro title="Ghi chú cho đơn in">Viết gì đó rồi Enter.</ChatIntro>
        ) : (
          items.map((t, i) => <UserMessage key={i}>{t}</UserMessage>)
        )}
      </ChatList>
      <div className="p-2">
        <ChatComposer
          value={text}
          onChange={setText}
          onSend={(t) => {
            setItems((v) => [...v, t]);
            setText("");
          }}
          placeholder="Viết ghi chú…"
        />
      </div>
    </div>
  );
}
```

### A reply box

Send inside the box; "Soạn giúp" while it is empty; / inserts a saved answer.

```tsx
"use client";

import { useState } from "react";
import { ChatComposer, type HintTrigger } from "@semi/ui";

const SNIPPETS: HintTrigger[] = [
  {
    char: "/",
    hint: "để chèn câu mẫu",
    items: [
      { value: "/giao", insert: "Đơn được gửi trong hôm nay ạ.", label: "Thời gian giao", icon: "clock" },
      { value: "/doi", insert: "Shop đổi mới miễn phí trong 7 ngày ạ.", label: "Đổi hàng vỡ", icon: "refresh" },
    ],
  },
];

export default function ChatMessagesReply() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  return (
    <div className="max-w-xl rounded-card border border-line bg-panel pt-24">
      <p className="px-card pb-2 text-ui text-muted" role="status">
        {sent ? `Đã gửi: ${sent}` : "Chưa gửi gì."}
      </p>
      <ChatComposer
        value={text}
        onChange={setText}
        onSend={(t) => {
          setSent(t);
          setText("");
        }}
        ariaLabel="Trả lời khách"
        placeholder="Viết trả lời, / chèn mẫu"
        triggers={SNIPPETS}
        emptyAction={{ icon: "sparkles", label: "Soạn giúp", onClick: () => setText("Chào bạn, shop đã nhận được tin ạ.") }}
      />
    </div>
  );
}
```

## API

### UserMessage

The user's message, right-aligned; long unbroken strings wrap. Its state is on it: `status="sending"`, `"failed"` with
`onRetry`, else `time`. `failed` is another thing: its answer failed (shown dimmed, not sent again).

| Prop | Type | Default | Description |
|---|---|---|---|
| `failed` | `boolean` | `false` |  |
| `status` | `'sending' \| 'failed'` |  |  |
| `time` | `React.ReactNode` |  | When it was sent, under the message. |
| `onRetry` | `() => void` |  | Sends a message that did not go (`status="failed"`) again. |
| `children` * | `React.ReactNode` |  |  |

### AssistantMessage

An AI answer, left-aligned behind the avatar. `actions` (copy, feedback) show under it once it is done.

| Prop | Type | Default | Description |
|---|---|---|---|
| `busy` | `boolean` | `false` |  |
| `actions` | `React.ReactNode` |  |  |
| `children` * | `React.ReactNode` |  |  |

### ChatAnswer

An answer as most chats show it: the error (with retry), the Markdown text with copy, or "thinking" while empty.

| Prop | Type | Default | Description |
|---|---|---|---|
| `msg` * | `ChatItem` |  |  |
| `onRetry` | `() => void` |  |  |
| `copyable` | `boolean` | `true` |  |

### ChatAvatar

Small sparkles tile in front of every AI answer (pulses while it streams).

| Prop | Type | Default | Description |
|---|---|---|---|
| `busy` | `boolean` | `false` |  |
| `icon` | `IconName` | `"sparkles"` |  |

### ChatCopyButton

Copies `text` (an answer, a code block); shows a check for a moment.

| Prop | Type | Default | Description |
|---|---|---|---|
| `text` * | `string` |  |  |

### ChatError

A failed answer (or an AI note in a warning tone), with an optional retry.

| Prop | Type | Default | Description |
|---|---|---|---|
| `tone` | `'danger' \| 'warning'` | `"danger"` |  |
| `onRetry` | `() => void` |  |  |
| `children` * | `React.ReactNode` |  |  |

### ChatThinking

"Đang suy nghĩ" (or what the AI is doing) with three bouncing dots, while no text has come yet.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | `string` |  |  |

### ChatIntro

Icon, title and one line above an empty conversation.

| Prop | Type | Default | Description |
|---|---|---|---|
| `icon` | `IconName` | `"sparkles"` |  |
| `title` * | `React.ReactNode` |  |  |
| `children` | `React.ReactNode` |  |  |

### ChatSuggestion

One suggested request (a button), or with `href` a link to another site (opens outside the app).

| Prop | Type | Default | Description |
|---|---|---|---|
| `icon` | `IconName` | `"sparkles"` |  |
| `disabled` | `boolean` |  |  |
| `onClick` | `() => void` |  |  |
| `href` | `string` |  |  |
| `children` * | `React.ReactNode` |  |  |

### ChatSuggestions

A column of ChatSuggestion rows, with an optional small heading.

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | `React.ReactNode` |  |  |
| `children` * | `React.ReactNode` |  |  |

### ChatList

The scrolling message list (role="log"). It opens at the newest message; after the user's own send it scrolls to that
message wherever they were; anything else is followed only while they are at the bottom: scrolled up to read, it stays
put and offers "jump to latest". Streamed tokens are not read out one by one; when `busy` ends the finished answer
(`announcement`, else "answer complete") is announced once. `empty` (only the intro / suggestions showing) keeps it
at the top so the intro is read from its start.

| Prop | Type | Default | Description |
|---|---|---|---|
| `busy` | `boolean` | `false` |  |
| `announcement` | `string` |  |  |
| `empty` | `boolean` | `false` |  |
| `label` | `string` |  | Accessible name of the log (the panel title). |
| `children` * | `React.ReactNode` |  |  |

### ChatComposer

One box with the field and, inside it, send / stop: the composer of every chat and reply (a customer's message, a
ticket, a comment thread), not only of an AI chat; never a `Textarea` beside a button. Controlled: the caller keeps
the text (so it can fill it, e.g. from a suggestion). `emptyAction` takes send's place while the field is empty;
`triggers` add "/" snippets or "@" mentions; `toolbar` is a row under the field (model picker, attachments).

A reply box under a thread is `sticky`, the last child of the scrolling view. On a phone with the keyboard up the
screen that holds the composer (modal, chat, record, AppShell) fits what stays visible: only the composer rises.

Enter sends, Shift+Enter breaks the line, and Enter while an input method is composing (Vietnamese Telex / VNI, CJK)
only confirms the word. Focus returns to the field once the answer to a typed question is done (not after one the app
started itself: that would pop up the keyboard on a tablet).

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` * | `string` |  |  |
| `onChange` * | `(text: string) => void` |  |  |
| `onSend` * | `(text: string) => void` |  | Gets the trimmed text; the field is not cleared here. |
| `busy` | `boolean` | `false` |  |
| `onStop` | `() => void` |  | Shown as a Stop button while `busy`. |
| `placeholder` | `string` |  |  |
| `ariaLabel` | `string` |  |  |
| `disabled` | `boolean` | `false` |  |
| `maxLength` | `number` | `4000` |  |
| `rows` | `number` | `1` |  |
| `inputRef` | `RefObject<HTMLTextAreaElement \| null>` |  |  |
| `toolbar` | `React.ReactNode` |  | A row under the field, inside the box. |
| `emptyAction` | `ChatComposerAction` |  | While the field is empty (and not `busy`), this stands where send does; typing swaps send back in. |
| `triggers` | `HintTrigger[]` |  | "/" snippets, "@" mentions: the suggestion list of `HintTextarea`, opening above the box. Say it in `placeholder`. |
| `sticky` | `boolean` | `false` | A reply box that ends a scrolling view (a reader, a record, a page): stays at its bottom, on the view's surface. |

## Accessibility

- ChatList opens at the newest message and always follows the user's own send; it keeps scroll position while they read up and offers “jump to latest”; ChatComposer is a labelled textarea with send / stop inside the box, `emptyAction` as a named button, / suggestions as a listbox (arrows, Enter, Escape).

<!-- GENERATED by scripts/build-docs.mjs from examples/chat-messages/ and the types in src/ -->
