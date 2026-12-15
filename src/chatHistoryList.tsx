"use client";

// Internal (not exported from index): the first level of a chat with a history, the list ChatPanel draws over the
// conversation (docs/DESIGN_SYSTEM.md §14b "Conversations"). Not browser history: no URL, no pushState.
import React, { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import type { ChatHistory } from "./chatHistory";
import { useSemiLocale } from "./locale";
import { Skeleton } from "./Skeleton";
import { cn, FOCUS_RING } from "../styles/utils";

/** What the list needs of a `ChatHistory`. */
export type ChatListing = Pick<ChatHistory, "id" | "conversations" | "loading">;

const ROW = cn(
  "w-full min-h-11 flex flex-col justify-center items-start gap-0.5 text-left text-ui text-body hover:text-strong hover:bg-raised rounded-control px-3 py-2 transition-hover",
  FOCUS_RING,
);

export function ChatHistoryList({ history, onOpen, onStart }: { history: ChatListing; onOpen: (id: string) => void; onStart: () => void }) {
  const t = useSemiLocale();
  const { conversations } = history;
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
    <div data-chat-history="" className="absolute inset-0 flex flex-col gap-2 overflow-y-auto overscroll-contain px-2 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Button variant="primary" icon="plus" data-chat-new="" className="shrink-0 mx-1" onClick={onStart}>
        {t.chatNewChat}
      </Button>
      {history.loading && !conversations.length ? (
        <div className="flex flex-col gap-2 px-1" role="status" aria-label={t.loading}>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : conversations.length ? (
        <ul aria-label={t.chatHistory} className="flex flex-col gap-0.5">
          {conversations.map((c) => {
            const current = c.id === history.id;
            return (
              <li key={c.id}>
                <button type="button" data-chat-current={current ? "" : undefined} aria-current={current ? "true" : undefined} onClick={() => onOpen(c.id)} className={cn(ROW, current && "bg-item-selected text-strong")}>
                  <span className="semi-marks line-clamp-2 wrap-anywhere">{c.messages.find((m) => m.role === "user")?.content}</span>
                  {c.messages.some((m) => m.pending) && <span className="text-muted motion-safe:animate-pulse">{t.chatAnswering}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-3 py-6 text-center text-ui text-muted">{t.chatNoHistory}</p>
      )}
      <div className="sr-only" role="status">
        {said}
      </div>
    </div>
  );
}
