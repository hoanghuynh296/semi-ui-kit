# Assistant, chat, agent work

- Agents' work: `Reasoning`, `ToolCall`, `TaskList`, `Terminal`, `Sources`, also `FileTree`, `Citation` and `ContextMeter`; the
  *Agent workspace* block shows them together. An outward-facing, paid or irreversible action needs `ActionConfirmation`.
- A chat or assistant panel is a floating window that never blocks the page (`AIChat`, default `placement`): the app's chat
  goes once in the shell and stays everywhere, a page's chat in that page (or `scope`) and leaves with it.
- **The app's chat takes `history={useChatHistory(`assistant:${user.id}`, { load, save, remove })}`** (`"local"`: this
  browser; `remove` gives the list its Delete with undo), never `messages` / `busy` / `onNewChat`.
- Built in, so build none of them: the list of conversations ("Lịch sử", each row's first message and the time of its last,
  a ⋯ to delete), "new conversation", ‹ back and where it reopens. Never save which conversation is open.
- In `onSend` call `send(userMessage, pendingAnswer)` first, then stream into `update(thatId, …)`.
- A chat between people (short messages back and forth) is `MessageThread` + `ThreadMessage` with `ChatComposer sticky` after
  it; give a message `status` / `onRetry` while it goes, and write no scroll code.
- Email, tickets written as documents and other long reading are not chats: the Mail recipe in [records.md](records.md).
