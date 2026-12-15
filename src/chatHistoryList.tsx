"use client";

// Internal (not exported from index): the first level of a chat with a history, the list ChatPanel draws over the
// conversation (docs/DESIGN_SYSTEM.md §14b "Conversations"). Not browser history: no URL, no pushState.
import React, { useEffect, useId, useRef, useState } from "react";
import { chatTime } from "./chatTime";
import type { ChatHistory } from "./chatHistory";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { Menu } from "./Overlay";
import { Skeleton } from "./Skeleton";
import { toast } from "./Toast";
import { ROW_PANEL } from "../styles/surfaces";
import { cn, FOCUS_RING } from "../styles/utils";

type Listing = Pick<ChatHistory, "id" | "conversations" | "loading" | "remove">;

/** A name for the row's menu: the first message, cut. */
const clip = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

/** The time of the last message that has one, else the conversation's own (`at`). */
const lastAt = (c: ChatHistory["conversations"][number]) => {
  for (let i = c.messages.length - 1; i >= 0; i--) if (typeof c.messages[i].at === "number") return c.messages[i].at as number;
  return c.at;
};

// What every row shares, with no alignment in it: `cn` only joins, so an `items-*` here would fight the one a row adds (the
// later class in the stylesheet wins, not the later in the string). Each row below sets its own `flex` direction and alignment.
const ROW = cn("w-full min-h-11 text-left text-ui text-body rounded-control px-3 py-2 transition-hover", FOCUS_RING);

export function ChatHistoryList({ history, onOpen, onStart }: { history: Listing; onOpen: (id: string) => void; onStart: () => void }) {
  const t = useSemiLocale();
  const { conversations } = history;
  const headingId = useId();
  // the time of a row is read against "now" when the list is opened (a list kept open does not tick)
  const [now] = useState(() => Date.now());
  // after a delete: where focus goes (the menu that had it is gone)
  const next = useRef<string | null | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (next.current === undefined) return;
    const root = rootRef.current;
    const to = next.current;
    next.current = undefined;
    const row = to ? [...(root?.querySelectorAll<HTMLElement>("[data-chat-row]") ?? [])].find((el) => el.dataset.chatRow === to) : null;
    (row ?? root?.querySelector<HTMLElement>("[data-chat-new]"))?.focus();
  }, [conversations]);
  // an answer that ends while the list is up is said here: the conversation's own log is out of sight
  const answering = conversations.filter((c) => c.messages.some((m) => m.pending)).map((c) => c.id).join();
  const before = useRef(answering);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const now = answering.split(",");
    if (before.current && before.current.split(",").some((id) => !now.includes(id))) setSaid(t.chatAnswerDone);
    before.current = answering;
  }, [answering, t.chatAnswerDone]);

  return (
    <div ref={rootRef} data-chat-history="" className="absolute inset-0 flex flex-col gap-2 overflow-y-auto overscroll-contain px-2 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {/* a plain row, lighter than a button: the list under it is what the person came for */}
      <button type="button" data-chat-new="" onClick={onStart} className={cn(ROW, "shrink-0 flex items-center gap-3 font-medium text-strong hover:bg-raised")}>
        <Icon name="plus" size="sm" className="shrink-0" />
        <span className="min-w-0">{t.chatNewChat}</span>
      </button>
      {history.loading && !conversations.length ? (
        <div className="mt-5 flex flex-col gap-2 px-1" role="status" aria-label={t.loading}>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : conversations.length ? (
        <>
          <h3 id={headingId} className="mt-5 px-3 pb-1 text-overline text-muted">
            {t.chatHistoryHeading}
          </h3>
          <ul aria-labelledby={headingId} className="flex flex-col gap-0.5">
            {conversations.map((c, i) => {
              const current = c.id === history.id;
              const title = c.messages.find((m) => m.role === "user")?.content ?? "";
              const last = lastAt(c);
              const time = chatTime(last, now, t);
              const answering = c.messages.some((m) => m.pending);
              return (
                // the row is one panel: the button and the ⋯ share its hover, selected and focus fill (rule Y2)
                <li key={c.id} className={cn(ROW_PANEL, current && "bg-item-selected")}>
                  <button type="button" data-chat-row={c.id} data-chat-current={current ? "" : undefined} aria-current={current ? "true" : undefined} onClick={() => onOpen(c.id)} className={cn(ROW, "min-w-0 flex-1 flex flex-col justify-center items-start gap-0.5 group-hover/row:text-strong", current && "text-strong")}>
                    <span className="semi-marks line-clamp-2 wrap-anywhere">{title}</span>
                    {answering ? (
                      <span className="text-chrome text-muted motion-safe:animate-pulse">{t.chatAnswering}</span>
                    ) : (
                      time && (
                        <time dateTime={new Date(last).toISOString()} className="text-chrome text-muted">
                          {time}
                        </time>
                      )
                    )}
                  </button>
                  {history.remove && (
                    <Menu
                      inRow
                      label={t.chatConversationActions(clip(title))}
                      items={[
                        {
                          label: t.delete,
                          icon: "trash",
                          danger: true,
                          onSelect: () => {
                            // focus goes to the row that takes its place, else to "new conversation"
                            next.current = conversations[i + 1]?.id ?? conversations[i - 1]?.id ?? null;
                            toast.undo(t.chatDeleted, history.remove!(c.id));
                          },
                        },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="px-3 py-6 text-center text-ui text-muted">{t.chatNoHistory}</p>
      )}
      <div className="sr-only" role="status">
        {said}
      </div>
    </div>
  );
}
