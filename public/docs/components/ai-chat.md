# AI chat

AIChat is the ready-made assistant panel: ChatPanel (a floating window that never blocks the page, full screen on phones, or docked in a workspace; resizable, keyboard inset) around ChatView (list + composer). The app's own chat has two levels, a list of conversations and one of them (`useChatHistory`). UI only: the app keeps the conversations, streams the answer and calls the model.

## When to use

- Every AI conversation in a Semi app (assistant beside a workspace, help over a modal).

## Use something else when

| Need | Use |
|---|---|
| A different layout of the same parts | ChatPanel + ChatView + the message parts (Chat messages doc) |

## Import

```tsx
import { AIChat, ChatPanel, ChatView, useChatHistory, type ChatConversation, type ChatItem } from "@semi/ui";
```

## Examples

### Assistant beside a workspace

Type and press Enter: a fake assistant streams an answer. ‹ goes to the list of conversations (a plain new-conversation row, the label "Lịch sử", the old ones with the time of their last message, a ⋯ to delete with undo); it survives a reload, and the chat opens on a new conversation.

```tsx
"use client";

import { useEffect, useRef } from "react";
import { AIChat, ChatIntro, ChatSuggestion, ChatSuggestions, useChatHistory } from "@semi/ui";

const ANSWER = `Với **PETG**, thử các bước sau:

1. Nhiệt độ đầu phun **240–250°C**, bàn nhiệt 80°C
2. Quạt làm mát 30–50% (cao hơn dễ tách lớp)
3. Bật \`Z-hop\` 0.4 mm để giảm kéo sợi
4. Retraction 0.8 mm ở 40 mm/s, tăng thêm 0.2 mm nếu vẫn còn sợi

Nếu vẫn kéo sợi, sấy cuộn nhựa 65°C trong 4 giờ: PETG hút ẩm nhanh.`;

export default function AIChatWorkspace() {
  // In an app: `assistant:${user.id}`, and `{ load, save }` against its API to keep them on every device.
  const chats = useChatHistory("docs:ai-chat", "local");
  // one stream per conversation: the person can go to the list, or start another one, while an answer comes
  const timers = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const finish = (chat: string) => {
    clearInterval(timers.current.get(chat));
    timers.current.delete(chat);
    chats.update(chat, (ms) => ms.map((m) => (m.pending ? { ...m, pending: false } : m)));
  };
  useEffect(() => () => [...timers.current.keys()].forEach(finish), []);
  const send = (text: string) => {
    const id = Date.now();
    const chat = chats.send({ id: `u${id}`, role: "user", content: text }, { id, role: "assistant", content: "", pending: true });
    let i = 0;
    timers.current.set(
      chat,
      setInterval(() => {
        i = Math.min(ANSWER.length, i + 4);
        chats.update(chat, (ms) => ms.map((m) => (m.id === id ? { ...m, content: ANSWER.slice(0, i) } : m)));
        if (i >= ANSWER.length) finish(chat);
      }, 30),
    );
  };
  return (
    <div className="relative h-[480px] rounded-card bg-canvas border border-line overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center text-ui text-muted">Canvas / workspace</div>
      <AIChat
        title="Trợ lý AI"
        placement="workspace"
        shown
        onClose={() => undefined}
        history={chats}
        onSend={send}
        onStop={() => chats.id && finish(chats.id)}
        onRetry={() => send("Thử lại")}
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

The floating window rises from the bottom, over the modal it was opened from; Escape closes only the chat. A chat about one thing has no history.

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
      {/* a chat about one thing: no history. Mounted once and only shown or hidden: the draft, the scroll and a streaming answer live on */}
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
        widthKey={null}
      />
    </>
  );
}
```

## API

### AIChat

ChatPanel + ChatView + ChatComposer with the messages drawn the standard way. The app's own chat passes `history`
(`useChatHistory`): conversations, their list and the way back come with it. A chat without one (a page's panel)
passes `messages` and `busy`. The composer text is kept unless `value` / `onValueChange` are passed (to fill it from a
suggestion).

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
| `onSend` * | `(text: string) => void` |  |  |
| `onStop` | `() => void` |  |  |
| `onRetry` | `(m: M) => void` |  | Retry for a failed answer or a message that did not go (gets that message). |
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
| `history` | `ChatHistory<M>` |  | The app's chat: `useChatHistory()`. The messages and `busy` come from it; there is no "new chat" button. |
| `messages` | `M[]` |  | A chat without a history: its messages. |
| `busy` | `boolean` |  | A chat without a history: an answer is coming. |
| `onNewChat` | `() => void` |  | Clears the conversation; the button shows once there is a message. |

### ChatPanel

The panel an AI conversation is in. `placement="screen"` (default): a floating chat window at the bottom right, over
no page content but its own box: no dimmer, no focus trap, the page stays scrollable and clickable; it can be
closed, from md also minimised (a phone has × only), and stands clear of bottom bars and toasts. `"workspace"`:
docked inside the nearest positioned parent, beside the content (a tool's canvas). Phones get the full screen.
Minimised: its title bar at the bottom right; a window narrowed below md while minimised is a round float button with
its `icon` (named by `title`) instead.
With AppShell's `header.floatAction={{ …, opensChat: true }}` that one button stands for the app's chat (no `scope`).
Resizable from `sm` (remembered per `widthKey`); Escape (focus inside) and × close it.

With `history` (`useChatHistory`, the app's own chat) it has two levels: the list of conversations, with "new
conversation" at its top, and a conversation (`children`), with a back button before the title. The title stays the
chat's name.

Whose panel it is: an app-wide assistant is mounted once, in the app's shell or root layout (no `scope`): it stays on
every page with its messages. A page's own panel is mounted by that page, or with `scope="/orders/"` anywhere above
it: it shows on that route and its child routes, and closes (`onClose`) when the app navigates elsewhere.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `string` |  |  |
| `icon` | `IconName` |  |  |
| `placement` | `'workspace' \| 'screen'` | `"screen"` |  |
| `scope` | `string` |  | The route this panel belongs to (e.g. `"/orders/"`): shown there and on its child routes, closed on leaving. |
| `minimized` | `boolean` |  | Floating window only: minimised, to its title bar (controlled; leave out to let the panel keep it). |
| `onMinimizedChange` | `(minimized: boolean) => void` |  |  |
| `shown` | `boolean` | `true` | false while the panel animates out. |
| `onClose` * | `() => void` |  | Set your "open" to false. Its own ×, Escape and Back call it once the panel is out, or at the next press. |
| `history` | `ChatHistory<ChatItem>` |  | The app's chat: `useChatHistory()`. Adds the list of conversations and the back button to it. |
| `onNewChat` | `() => void` |  | A chat without `history` only: shows the "new chat" button (pass it only once there is a conversation). |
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
- The back button (named "Các cuộc trò chuyện"), "new conversation", every conversation and its ⋯ menu are buttons; the list is named by its visible label "Lịch sử" and each row's time is a <time>; focus moves to the open conversation's row on the list, and back to the field (with a mouse) or the back button (touch) in a conversation.

## Notes

- The app's chat is mounted once in the shell and stays everywhere; a page's chat is mounted by the page (or `scope`) and leaves with it, child routes keeping it.
- The app's chat: `const chats = useChatHistory(`assistant:${user.id}`, store)` and `history={chats}`; `store` is "local" (this browser) or `{ load: () => conversations (each { id, at, messages }; may be a Promise), save: (conversation) => add it or replace the one with that id, remove?: (id) => forget it }`. The list shows each conversation's first message and the time of its last (`ChatItem.at`, which `useChatHistory` sets; a product with its own items stores it): "14:05", "Hôm qua 14:05", "Hôm kia 09:12", the weekday within a week, "12/11 09:12" (with the year when not this one), newest first. With `remove` every row has a ⋯ menu with Delete and a toast "Hoàn tác"; mount `ToastHost`. No `messages`, `busy` or `onNewChat` then. In `onSend` call `chats.send(userMessage, pendingAnswer)` first, then stream into `chats.update(id, …)` with the id it returned.
- Hooks for a test (vi names, the locale's words): the list is `getByRole("list", { name: "Lịch sử" })`, a row is `[data-chat-row="<id>"]` (`data-chat-current` on the open one), the new-conversation row `getByRole("button", { name: "Cuộc trò chuyện mới" })`, the way back `getByRole("button", { name: "Các cuộc trò chuyện" })`. A row's ⋯ button is named `Thao tác với cuộc trò chuyện "<first message, cut at 40 characters + …>"`, its menu has one `menuitem` "Xoá", then the toast "Đã xoá cuộc trò chuyện" has the button "Hoàn tác" (DESIGN_SYSTEM §14b).
- Never persist which conversation is open, and never restore one after a reload: the hook keeps the place while the page lives.
- A phone has × only, and a Back the browser already animated (the iPhone's back swipe) closes the chat with no slide of its own; from md also minimise, to a title bar. In an AppShell open the app's chat from header.floatAction with opensChat: true (the app-shell full example).
- The model picker goes in toolbar (ChatModelPicker); provider and model lists are app data.
- The composer takes `emptyAction` (in send's place while the field is empty) and `triggers` (/ snippets). On a phone the full-screen chat fits what the keyboard leaves visible: its header stays, the list scrolls, the box rides the keyboard.

<!-- GENERATED by scripts/build-docs.mjs from examples/ai-chat/ and the types in src/ -->
