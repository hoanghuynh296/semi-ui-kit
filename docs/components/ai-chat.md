# AI chat

AIChat is the ready-made assistant panel: ChatPanel (a floating window that never blocks the page, full screen on phones, or docked in a workspace; resizable, keyboard inset) around ChatView (list + composer). UI only: the app keeps the messages, streams the answer and calls the model.

## When to use

- Every AI conversation in a Semi app (assistant beside a workspace, help over a modal).

## Use something else when

| Need | Use |
|---|---|
| A different layout of the same parts | ChatPanel + ChatView + the message parts (Chat messages doc) |

## Import

```tsx
import { AIChat, ChatPanel, ChatView, type ChatItem } from "@semi/ui";
```

## Examples

### Assistant beside a workspace

Type and press Enter: a fake assistant streams an answer; Stop, retry and new chat work.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { AIChat, ChatIntro, ChatSuggestion, ChatSuggestions, type ChatItem } from "@semi/ui";

const ANSWER = `Với **PETG**, thử các bước sau:

1. Nhiệt độ đầu phun **240–250°C**, bàn nhiệt 80°C
2. Quạt làm mát 30–50% (cao hơn dễ tách lớp)
3. Bật \`Z-hop\` 0.4 mm để giảm kéo sợi
4. Retraction 0.8 mm ở 40 mm/s, tăng thêm 0.2 mm nếu vẫn còn sợi

Nếu vẫn kéo sợi, sấy cuộn nhựa 65°C trong 4 giờ: PETG hút ẩm nhanh.`;

export default function AIChatWorkspace() {
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    setBusy(false);
    setMessages((ms) => ms.map((m) => (m.pending ? { ...m, pending: false } : m)));
  };
  useEffect(() => stop, []);
  const send = (text: string) => {
    const id = Date.now();
    setMessages((ms) => [...ms, { id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content: "", pending: true }]);
    setBusy(true);
    let i = 0;
    timer.current = setInterval(() => {
      i = Math.min(ANSWER.length, i + 4);
      setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, content: ANSWER.slice(0, i), pending: i < ANSWER.length } : m)));
      if (i >= ANSWER.length) stop();
    }, 30);
  };
  return (
    <div className="relative h-[480px] rounded-card bg-canvas border border-line overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center text-ui text-muted">Canvas / workspace</div>
      <AIChat
        title="Trợ lý AI"
        placement="workspace"
        shown
        onClose={() => undefined}
        messages={messages}
        busy={busy}
        onSend={send}
        onStop={stop}
        onRetry={() => send("Thử lại")}
        onNewChat={() => setMessages([])}
        value={draft}
        onValueChange={setDraft}
        placeholder="Hỏi về cài đặt in…"
        widthKey={null}
        empty={
          <>
            <ChatIntro title="Hỏi gì về bản in?">Trợ lý biết máy in, vật liệu và cài đặt slicer của bạn.</ChatIntro>
            <ChatSuggestions label="Gợi ý">
              <ChatSuggestion icon="sparkles" onClick={() => send("Vì sao PETG bị kéo sợi?")}>
                Vì sao PETG bị kéo sợi?
              </ChatSuggestion>
            </ChatSuggestions>
          </>
        }
      />
    </div>
  );
}
```

### Over a modal

The floating window rises from the bottom, over the modal it was opened from; Escape closes only the chat.

```tsx
"use client";

import { useState } from "react";
import { AIChat, Button, Modal, type ChatItem } from "@semi/ui";

export default function AIChatOverModal() {
  const [modal, setModal] = useState(false);
  const [chat, setChat] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  return (
    <>
      <Button icon="layers" onClick={() => setModal(true)}>
        Mở lỗi máy in
      </Button>
      <Modal open={modal} onClose={() => setModal(false)} title="Lỗi máy in: HMS 0300-0100" description="Mở trợ lý AI ngay trên modal">
        <p className="text-ui text-body">Trợ lý là cửa sổ nổi từ dưới lên: Esc chỉ đóng trợ lý, modal bên dưới vẫn giữ.</p>
        <Button variant="primary" icon="sparkles" onClick={() => setChat(true)}>
          Hỏi AI về lỗi này
        </Button>
      </Modal>
      {/* mounted once and only shown or hidden: the draft, the scroll and a streaming answer live on */}
      <AIChat
        title="Trợ lý AI"
        placement="screen"
        shown={chat}
        onClose={() => setChat(false)}
        messages={messages}
        busy={false}
        onSend={(text) => setMessages((ms) => [...ms, { id: Date.now(), role: "user", content: text }])}
        onStop={() => undefined}
        onRetry={() => undefined}
        onNewChat={() => setMessages([])}
        widthKey={null}
      />
    </>
  );
}
```

## API

### AIChat

ChatPanel + ChatView + ChatComposer with the messages drawn the standard way. The app owns `messages` and `busy`;
the composer text is kept here unless `value` / `onValueChange` are passed (to fill it from a suggestion).

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `string` |  |  |
| `icon` | `IconName` |  |  |
| `placement` | `'workspace' \| 'screen'` |  |  |
| `shown` | `boolean` |  |  |
| `onClose` * | `() => void` |  |  |
| `scope` | `string` |  | See ChatPanel. |
| `minimized` | `boolean` |  |  |
| `onMinimizedChange` | `(minimized: boolean) => void` |  |  |
| `loading` | `boolean` | `false` |  |
| `setup` | `React.ReactNode` |  |  |
| `messages` * | `M[]` |  |  |
| `busy` * | `boolean` |  |  |
| `onSend` * | `(text: string) => void` |  |  |
| `onStop` | `() => void` |  |  |
| `onRetry` | `(m: M) => void` |  | Retry for a failed answer or a message that did not go (gets that message). |
| `onNewChat` | `() => void` |  | Clears the conversation; the button shows once there is a message. |
| `placeholder` | `string` |  |  |
| `empty` | `React.ReactNode` |  | Shown while there is no message (ChatIntro, ChatSuggestions). |
| `listEnd` | `React.ReactNode` |  | Under the last message (follow-up choices, a note). |
| `toolbar` | `React.ReactNode` |  | Under the field (model picker, attachments). |
| `emptyAction` | `ChatComposerAction` |  | The composer's action while its field is empty (see ChatComposer). |
| `triggers` | `HintTrigger[]` |  | "/" snippets and "@" mentions of the composer (see ChatComposer). |
| `actions` | `React.ReactNode` |  |  |
| `renderUser` | `(m: M) => ReactNode` |  |  |
| `renderAnswer` | `(m: M) => ReactNode` |  |  |
| `composer` | `boolean` | `true` | false hides the composer (read-only conversation). |
| `value` | `string` |  |  |
| `onValueChange` | `(text: string) => void` |  |  |
| `widthKey` | `null \| string` |  |  |

### ChatPanel

The panel an AI conversation is in. `placement="screen"` (default): a floating chat window at the bottom right, over
no page content but its own box: no dimmer, no focus trap, the page stays scrollable and clickable; it can be
minimised and closed, and stands clear of bottom bars and toasts. `"workspace"`: docked inside the nearest positioned
parent, beside the content (a tool's canvas). Phones get the full screen. Minimised: from md its title bar at the
bottom right; below md a round float button with its `icon` (named by `title`), which brings it back. With AppShell's
`header.floatAction={{ …, opensChat: true }}` that one button stands for the app's chat (no `scope`).
Resizable from `sm` (remembered per `widthKey`); Escape (focus inside) and × close it.

Whose panel it is: an app-wide assistant is mounted once, in the app's shell or root layout (no `scope`): it stays on
every page with its messages. A page's own panel is mounted by that page, or with `scope="/orders/"` anywhere above
it: it shows on that route and its child routes, and closes (`onClose`) when the app navigates elsewhere.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `string` |  |  |
| `icon` | `IconName` |  |  |
| `placement` | `'workspace' \| 'screen'` | `"screen"` |  |
| `scope` | `string` |  | The route this panel belongs to (e.g. `"/orders/"`): shown there and on its child routes, closed on leaving. |
| `minimized` | `boolean` |  | Floating window only: minimised, to its title bar or (below md) a float button (controlled; leave out to let the panel keep it). |
| `onMinimizedChange` | `(minimized: boolean) => void` |  |  |
| `shown` | `boolean` | `true` | false while the panel animates out. |
| `onClose` * | `() => void` |  |  |
| `onNewChat` | `() => void` |  | Shows the "new chat" button (pass it only once there is a conversation). |
| `newChatDisabled` | `boolean` | `false` |  |
| `actions` | `React.ReactNode` |  | Extra header buttons, before "new chat" and close. |
| `resizable` | `boolean` | `true` |  |
| `defaultWidth` | `number` | `CHAT_PANEL_WIDTH` |  |
| `widthKey` | `null \| string` | `"semi-chat-panel-width"` | localStorage key of the width; null = do not remember. |
| `children` * | `React.ReactNode` |  | Usually a ChatView. |

### ChatView

Loading skeleton, `setup` (e.g. "AI is not set up" + a settings button) in place of the chat, or the list above the composer.

| Prop | Type | Default | Description |
|---|---|---|---|
| `loading` | `boolean` | `false` |  |
| `setup` | `React.ReactNode` |  |  |
| `busy` | `boolean` |  |  |
| `announcement` | `string` |  |  |
| `label` | `string` |  |  |
| `empty` | `boolean` |  | Only the intro is showing (see ChatList). |
| `composer` | `React.ReactNode` |  |  |
| `children` * | `React.ReactNode` |  |  |

## Accessibility

- The list announces one message per finished answer; Enter sends, Shift+Enter breaks the line, IME composition is safe; The floating window is a non-modal dialog: no focus trap, the page stays usable, Escape inside it closes only the chat.

## Notes

- The app's chat is mounted once in the shell and stays everywhere; a page's chat is mounted by the page (or `scope`) and leaves with it, child routes keeping it.
- Minimised: a title bar from md, a round float button on phones. In an AppShell open the app's chat from header.floatAction with opensChat: true (the app-shell full example): one button on phones, on every screen.
- The model picker goes in toolbar (ChatModelPicker); provider and model lists are app data.
- The composer takes `emptyAction` (in send's place while the field is empty) and `triggers` (/ snippets). On a phone the full-screen chat fits what the keyboard leaves visible: its header stays, the list scrolls, the box rides the keyboard.

<!-- GENERATED by scripts/build-docs.mjs from examples/ai-chat/ and the types in src/ -->
