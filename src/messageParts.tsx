"use client";

// Internal: what ChatList / UserMessage and MessageThread / ThreadMessage share.
import React from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { cn, FOCUS_RING } from "../styles/utils";

/** Where a message of the user's own is: on its way, or not sent. Sent: leave it out and give `time`. */
export type MessageStatus = "sending" | "failed";

/** The line under a message: sending, failed with retry, else its time. A chat says this on the message, never a toast. */
export function MessageState({ status, time, onRetry }: { status?: MessageStatus; time?: React.ReactNode; onRetry?: () => void }) {
  const t = useSemiLocale();
  if (!status && (time === undefined || time === null || time === "")) return null;
  return (
    <div data-message-state={status ?? "sent"} role={status ? "status" : undefined} className="flex items-center gap-1 min-w-0 text-chrome text-muted tabular-nums">
      {status === "failed" ? (
        <>
          <Icon name="alert" filled size="sm" className="text-danger-fg shrink-0" />
          <span className="text-danger-fg">{t.messageFailed}</span>
          {onRetry && (
            <Button size="sm" variant="ghost" icon="refresh" onClick={onRetry}>
              {t.chatRetry}
            </Button>
          )}
        </>
      ) : status === "sending" ? (
        <>
          <Icon name="clock" size="sm" className="shrink-0" />
          {t.messageSending}
        </>
      ) : (
        time
      )}
    </div>
  );
}

export function JumpToLatest({ onClick, className }: { onClick: () => void; className?: string }) {
  const t = useSemiLocale();
  return (
    <button
      type="button"
      data-jump-latest=""
      onClick={onClick}
      aria-label={t.chatJumpToLatest}
      title={t.chatJumpToLatest}
      className={cn(
        "absolute left-1/2 -translate-x-1/2 w-control h-control semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-full bg-raised border border-line text-body hover:text-strong shadow-float flex items-center justify-center transition",
        FOCUS_RING,
        className,
      )}
    >
      <Icon name="chevronDown" size="sm" className="icon-unset-4" />
    </button>
  );
}
