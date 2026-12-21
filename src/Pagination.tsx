"use client";

// Page-number pager: ‹ 1 … 4 [5] 6 … 12 ›. Current page = primary tint, others neutral (Dashboard style). With `more`
// (usePagedList), a touch device (any width) and a phone width (below md) have no numbers: the list loads on as its end is
// reached (LoadMore, C-130, C-159).
import React, { useRef, useSyncExternalStore } from "react";
import { useSemiLocale } from "./locale";
import { LoadMore, type LoadMoreProps } from "./LoadMore";
import { useChunked } from "./paging";
import { Icon } from "./Icon";
import { useRefocus } from "./useRefocus";

/** Page numbers to show around `page` (1-based); `null` = an ellipsis. */
export function pageWindow(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | null)[] = [1];
  const from = Math.max(2, Math.min(page - 1, pages - 4));
  const to = Math.min(pages - 1, Math.max(page + 1, 5));
  if (from > 2) out.push(null);
  for (let p = from; p <= to; p++) out.push(p);
  if (to < pages - 1) out.push(null);
  out.push(pages);
  return out;
}

/** Phone window (a touch phone, below sm): first, current, last, so the 44px buttons fit one 320px row. */
function phonePageWindow(current: number, pages: number): (number | null)[] {
  const page = Math.min(Math.max(current, 1), pages); // a page outside 1..pages has no button of its own
  if (pages <= 4) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | null)[] = [1];
  if (page > 2) out.push(null);
  if (page !== 1 && page !== pages) out.push(page);
  if (page < pages - 1) out.push(null);
  out.push(pages);
  return out;
}

/** A touch phone: the same media as Tailwind's `pointer-coarse:max-sm:` (BTN_HIT). */
const PHONE_TOUCH = "(pointer: coarse) and (max-width: 39.99rem)";
const subscribePhone = (cb: () => void) => {
  const mq = window.matchMedia?.(PHONE_TOUCH);
  if (!mq) return () => {};
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** After mount only: the server and the hydration pass render the full window (one list, never two). */
function usePhoneTouch(): boolean {
  return useSyncExternalStore(subscribePhone, () => !!window.matchMedia?.(PHONE_TOUCH)?.matches, () => false);
}

// 32px drawn; on a touch phone (pointer-coarse + max-sm) each button grows to 44 × 44 (BTN_HIT: a dense row, so real
// size rather than a pseudo-element that would cover a neighbour) and the phone window keeps them on one row (gap 0:
// the 44px boxes touch, they do not overlap).
const BTN = "min-w-control h-control pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) motion-safe:active:scale-(--motion-press-icon) px-2 rounded-control text-ui font-medium tabular-nums inline-flex items-center justify-center transition-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid disabled:opacity-40 disabled:pointer-events-none";

/**
 * Page-number pager. Hidden while there is one page or none, unless `page` is past the last page (rows were deleted, a
 * stale `?page=` link): then it stays, with no current page, and Previous goes to the last page. A touch device (the
 * primary pointer is coarse, any width) and a phone width (below md) have no numbered pager: spread `usePagedList`'s
 * `pager` and the same element loads the next chunk as the end is reached (or when "Tải thêm" is pressed).
 */
export function Pagination({
  page,
  pages,
  onChange,
  disabled = false,
  className = "",
  more,
  chunked: chunkedProp,
}: {
  /** Current page, 1-based. It may be past `pages`: no button is current then, and Previous goes to the last page. */
  page: number;
  /** Total number of pages. */
  pages: number;
  onChange: (page: number) => void;
  /**
   * Lock every button (native `disabled`), e.g. while the next page loads. The current page keeps `aria-current`, and the
   * button that had focus gets it back on unlock (the current page when that button is gone or disabled).
   */
  disabled?: boolean;
  className?: string;
  /**
   * The same list loaded in chunks: where the list is chunked this is drawn in place of the numbers (`LoadMore`); its
   * error also shows above the numbers. Comes with `usePagedList`'s `pager`, whose rows are every loaded chunk then.
   */
  more?: LoadMoreProps;
  /** Whether the list loads in chunks now (`usePagedList`'s `pager.chunked`). Without it: a touch device or below md. */
  chunked?: boolean;
}) {
  const t = useSemiLocale();
  const auto = useChunked();
  const chunked = (chunkedProp ?? auto) && more !== undefined;
  const phone = usePhoneTouch();
  const navRef = useRef<HTMLElement>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  useRefocus(
    disabled,
    () => navRef.current?.querySelector<HTMLElement>(":focus") ?? null,
    // the button that had it, unless it is gone or disabled (Next on the last page)
    (held) => (held.isConnected && !held.matches(":disabled") ? held : (navRef.current?.querySelector<HTMLElement>("[aria-current]") ?? prevRef.current)),
  );
  if (more && chunked) return <LoadMore {...more} />;
  const failed = more?.error ? <LoadMore {...more} hasMore={false} total={undefined} shown={0} anchorRef={undefined} /> : null;
  if (pages <= 1 && page <= 1) return failed;
  const last = Math.max(1, pages);
  const go = (p: number) => p >= 1 && p <= last && p !== page && onChange(p);
  const numbers = (items: (number | null)[]) =>
    items.map((p, i) =>
      p === null ? (
        <span key={`gap-${i}`} className="min-w-[24px] pointer-coarse:max-sm:min-w-4 semi-touch:min-w-4 text-center text-ui text-muted" aria-hidden>
          …
        </span>
      ) : (
        <button
          key={p}
          type="button"
          aria-label={t.pageN(p)}
          disabled={disabled}
          aria-current={p === page ? "page" : undefined}
          onClick={() => go(p)}
          className={`${BTN} ${p === page ? "bg-item-selected text-strong font-semibold" : "text-muted hover:text-strong hover:bg-raised"}`}
        >
          {p}
        </button>
      ),
    );
  const nav = (
    // with `more`, the server's HTML has no numbers on a phone either
    <nav ref={navRef} data-semi="Pagination" aria-label={t.pagination} className={`flex items-center justify-center gap-1 pointer-coarse:max-sm:gap-0 semi-touch:gap-0 flex-wrap ${more ? "max-md:hidden " : ""}${className}`}>
      <button
        ref={prevRef}
        type="button"
        aria-label={t.prevPage}
        disabled={disabled || page <= 1}
        onClick={() => go(Math.min(page - 1, last))}
        className={`${BTN} text-muted hover:text-strong hover:bg-raised`}
      >
        <Icon name="back" size="sm" className="icon-unset-4" />
      </button>
      {numbers(phone ? phonePageWindow(page, pages) : pageWindow(page, pages))}
      <button
        type="button"
        aria-label={t.nextPage}
        disabled={disabled || page >= pages}
        onClick={() => go(page + 1)}
        className={`${BTN} text-muted hover:text-strong hover:bg-raised`}
      >
        <Icon name="chevron" size="sm" className="icon-unset-4" />
      </button>
    </nav>
  );
  return failed ? (
    <>
      {failed}
      {nav}
    </>
  ) : (
    nav
  );
}
