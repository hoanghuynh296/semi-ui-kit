"use client";

// The end of a list that loads in chunks (a touch device's form of a pager, C-130, C-159): the next chunk when the end is
// reached (or when "Tải thêm" is pressed), a loading row, an error with retry, the count, and an end mark.
import React, { useEffect, useRef, type RefObject } from "react";
import { Button, Spinner } from "./Button";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";

/** Load a little before the end is on screen. */
const AHEAD = "0px 0px 64px 0px";

export interface LoadMoreProps {
  /** Rows on screen. */
  shown: number;
  /** Rows of the whole result: stays on screen beside the rows. Leave it out while it is not known. */
  total?: number;
  /** There are rows after these. */
  hasMore: boolean;
  /** Load the next chunk. Called when the end of the list is reached (when the button is pressed with `button`), never while `loading` or with an `error`. */
  onMore: () => void;
  /** The next chunk is on its way. */
  loading?: boolean;
  /** The next chunk failed: `true`, or what to say. Nothing loads by itself until the person retries. */
  error?: boolean | string;
  /** The retry button. @default onMore */
  onRetry?: () => void;
  /**
   * The next chunk loads when the person presses "Tải thêm", not when the end is reached: use it where something after the
   * list (a footer, a form, the page's own links) must stay reachable, which an endless scroll would keep pushing away.
   * @default false
   */
  button?: boolean;
  /** Internal: what `usePagedList` and `DataTable` use to put a list back as it was left. */
  anchorRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Put it right after the rows of a list loaded in chunks, in the same container (its count sticks to the bottom of the
 * view while rows are left). Never render every row and hide some: hand it only what is loaded. `Pagination` (with
 * `usePagedList`'s `pager`) and `DataTable pageSize` already draw it on phones; use it yourself for a list with no page
 * numbers (a cursor).
 */
export function LoadMore({ shown, total, hasMore, onMore, loading = false, error = false, onRetry, button = false, anchorRef }: LoadMoreProps) {
  const t = useSemiLocale();
  const end = useRef<HTMLDivElement | null>(null);
  const ask = useRef(onMore);
  ask.current = onMore;
  const failed = Boolean(error);
  useEffect(() => {
    const el = end.current;
    if (!el || !hasMore || loading || failed || button || typeof IntersectionObserver === "undefined") return;
    // made anew after each chunk: its first answer asks again while the end is still on screen
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) ask.current();
      },
      { rootMargin: AHEAD, scrollMargin: AHEAD } as IntersectionObserverInit,
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, failed, button, shown]);
  const chunked = hasMore || (total !== undefined && shown > 0);
  return (
    <div data-semi="LoadMore" className="contents">
      <div
        ref={(el) => {
          end.current = el;
          if (anchorRef) anchorRef.current = el;
        }}
        aria-hidden
        data-load-end=""
        className="h-px shrink-0"
      />
      {failed ? (
        <div role="alert" className="flex flex-wrap items-center justify-center gap-2 py-2 text-ui text-body">
          <Icon name="alert" filled size="sm" className="text-danger-fg" />
          <span>{typeof error === "string" ? error : t.loadMoreError}</span>
          <Button variant="subtle" icon="refresh" onClick={onRetry ?? onMore}>
            {t.retry}
          </Button>
        </div>
      ) : loading ? (
        <div data-load-busy="" className="flex items-center justify-center gap-2 py-2 text-ui text-muted">
          <Spinner />
          <span>{t.loading}</span>
        </div>
      ) : button && hasMore ? (
        <div className="flex shrink-0 justify-center py-2">
          <Button variant="subtle" onClick={onMore} data-load-button="">
            {t.loadMore}
          </Button>
        </div>
      ) : null}
      {hasMore ? (
        total !== undefined &&
        shown > 0 && (
          // the total stays on screen while there are rows below
          <div className="pointer-events-none sticky bottom-2 z-sticky flex shrink-0 justify-center">
            <span data-load-count="" role="status" className="rounded-full bg-panel-3 border border-divider shadow-float px-3 py-1 text-chrome text-muted tabular-nums">
              {shown} / {total}
            </span>
          </div>
        )
      ) : chunked && !loading && !failed ? (
        <p data-load-done="" className="shrink-0 py-2 text-center text-chrome text-muted tabular-nums">
          {t.listEnd(total ?? shown)}
        </p>
      ) : null}
    </div>
  );
}
