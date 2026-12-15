"use client";

// Internal: when a list loads in chunks instead of numbered pages (round 114a, C-159). The one answer for `usePagedList`,
// `DataTable` and `Pagination`, so they never disagree.
import { usePhone } from "./phoneHeader";
import { useTouchDevice } from "./touch";

/**
 * How a long list is paged. `"auto"` (default): chunks on a touch device (the primary pointer is coarse, at any width) and
 * below `md`, numbered pages with a fine pointer. `"chunks"`: chunks on every device (a feed, a stream, search results).
 * `"pages"`: numbered pages on a touch device too, from `md` up (a list that needs its total, a jump to a page, a
 * selection per page or an export); below `md` there is no room for numbers, so it still loads in chunks.
 */
export type PagingMode = "auto" | "pages" | "chunks";

/**
 * What ends a chunk. `"scroll"` (default): the next chunk loads as the end of the list is reached. `"button"`: it loads
 * when the person presses "Tải thêm", so what comes after the list (a footer, a form) stays reachable.
 */
export type LoadMoreMode = "scroll" | "button";

/** Whether the list loads in chunks now. False on the server and during hydration (the numbered pager is the server's HTML). */
export function useChunked(paging: PagingMode = "auto"): boolean {
  const phone = usePhone();
  const touch = useTouchDevice();
  return phone || paging === "chunks" || (paging === "auto" && touch);
}
