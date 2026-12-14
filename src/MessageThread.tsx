"use client";

// A conversation between people (mail to a customer, a ticket, an inbox chat): docs/DESIGN_SYSTEM.md §14b. The thread
// stays in the view's own scroller (a reader, a record), so the large title scrolls with it; `ChatComposer sticky` comes
// after it. For short back-and-forth messages only: email and other long reading keep the mail recipe (§14b).
import React, { useRef } from "react";
import { useFollowEnd } from "./followEnd";
import { JumpToLatest, MessageState, type MessageStatus } from "./messageParts";
import { useReaderKey } from "./readerContext";
import { type SemiName } from "./a11y";
import { cn } from "../styles/utils";

export type { MessageStatus } from "./messageParts";

/**
 * A chat between people: short messages back and forth (role="log"), in the scroller around it. Not for email or other
 * long reading. It opens at the newest message, never past its start (a long one is read from its beginning);
 * after the user's own send it scrolls to that message wherever they were; someone else's is followed only while they are
 * at the end, else "jump to latest" shows above the composer. In a `ListReaderLayout` another thread opens at its end by
 * itself; elsewhere give it `key={conversationId}`.
 */
export function MessageThread({
  "data-semi": semi = "MessageThread",
  label,
  className,
  children,
}: {
  /** Accessible name of the log (who the conversation is with). */
  label?: string;
  /** Classes of the list of messages (its padding and gap). */
  className?: string;
  /** `ThreadMessage`s, oldest first. */
  children: React.ReactNode;
} & SemiName) {
  const ref = useRef<HTMLDivElement>(null);
  const { away, covered, jump } = useFollowEnd(ref, { resetKey: useReaderKey(), openAtStart: true });
  return (
    <div data-semi={semi} data-message-thread="" ref={ref} className="shrink-0 flex flex-col">
      <div role="log" aria-label={label} className={cn("flex flex-col gap-group p-card", className)}>
        {children}
      </div>
      {away && (
        <div className="sticky z-sticky h-0" style={{ bottom: covered }}>
          <JumpToLatest onClick={jump} className="bottom-3" />
        </div>
      )}
    </div>
  );
}

/**
 * One message of a person in a `MessageThread`: `own` (the user's) on the right, the other side on the left. Its state is
 * on it: `status="sending"`, `"failed"` with `onRetry`, else `time`. Text they typed wraps, long unbroken strings too.
 */
export function ThreadMessage({
  "data-semi": semi = "ThreadMessage",
  own = false,
  author,
  time,
  status,
  onRetry,
  children,
}: {
  /** The user's own message (or their side's: the shop's reply to a customer). */
  own?: boolean;
  /** Who wrote it, above the message. */
  author?: React.ReactNode;
  /** When it was sent, under the message. */
  time?: React.ReactNode;
  status?: MessageStatus;
  /** Sends a failed message again. */
  onRetry?: () => void;
  children: React.ReactNode;
} & SemiName) {
  return (
    <article data-semi={semi} data-message="" data-own={own ? "" : undefined} className={cn("flex flex-col gap-1 min-w-0 max-w-[85%]", own ? "self-end items-end" : "self-start items-start")}>
      {author && <div className="max-w-full truncate semi-marks text-chrome text-muted">{author}</div>}
      <div
        data-message-body=""
        className={cn(
          "max-w-full rounded-panel px-3 py-2 text-ui whitespace-pre-wrap wrap-anywhere border",
          own ? "rounded-br-chip bg-item-selected border-outline-line text-strong" : "rounded-bl-chip bg-field border-line text-body",
        )}
      >
        {children}
      </div>
      <MessageState status={status} time={time} onRetry={onRetry} />
    </article>
  );
}
