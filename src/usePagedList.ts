"use client";

// A long list behind one pager on every screen (C-130, C-159): numbered pages with a fine pointer, chunks loaded as the end
// is reached on a touch device (any width) and below md.
// Rows already in memory (`rows`) or a page at a time from the server (`load`).
import { useEffect, useRef, useState } from "react";
import { useListMemory, useListScroll } from "./listMemory";
import type { LoadMoreProps } from "./LoadMore";
import { useChunked, type LoadMoreMode, type PagingMode } from "./paging";

export type PagedListOptions<T> = {
  /** Rows per page, or per chunk where the list loads in chunks. */
  pageSize: number;
  /**
   * `"auto"` (default): chunks on a touch device and below `md`, numbered pages with a fine pointer. `"chunks"`: chunks
   * everywhere (a feed, a stream, search results). `"pages"`: numbered pages on a touch device too, from `md` up (an
   * admin table that needs its total, a jump, a selection per page or an export).
   */
  paging?: PagingMode;
  /** What loads the next chunk: `"scroll"` (default) as the end is reached, `"button"` when "Tải thêm" is pressed (a footer stays reachable). */
  loadMore?: LoadMoreMode;
  /** What the result depends on (query, filters, sort): a change starts at the first page. Compared as JSON. */
  resetKey?: unknown;
  /** Tells two lists of one page apart. */
  id?: string;
} & (
  | {
      /** Every row of the result, already in memory. */
      rows: T[];
      load?: never;
    }
  | {
      rows?: never;
      /** One page from the server (1-based) and the size of the whole result. Throw to show the error and retry. */
      load: (page: number, signal: AbortSignal) => Promise<{ rows: T[]; total: number }>;
    }
);

export interface PagedList<T> {
  /** The rows to draw: the current page, or every loaded chunk where the list loads in chunks. */
  rows: T[];
  /** Rows of the whole result; `undefined` before the first answer. */
  total: number | undefined;
  /** Nothing to draw yet (`load`): show the skeleton. */
  loading: boolean;
  /** Why the last page asked for did not come, until a retry. */
  error: unknown;
  /** Spread into `<Pagination />`, right after the rows. */
  pager: { page: number; pages: number; onChange: (page: number) => void; disabled: boolean; chunked: boolean; more: LoadMoreProps };
  /** Ask the server again for what is shown (after a change to a record), keeping the rows meanwhile. */
  reload: () => void;
}

type Loaded<T> = { key: string; pages: Record<number, T[]>; total?: number; stale: number[]; failed?: { page: number; error: unknown } };
const empty = <T,>(key: string): Loaded<T> => ({ key, pages: {}, stale: [] });
/** Pages already loaded, per history entry: Back draws them at once (then asks again, quietly). */
const cache = new Map<string, Loaded<unknown>>();
const CACHED = 20;

/**
 * The rows of a long list and the props of its pager: a numbered pager with a fine pointer; on a touch device (any width)
 * and below md the next chunk loads when the end is reached (loading row, retry, total, end mark; `paging`, `loadMore`
 * change that), and Back from a record shows the same chunks at the same scroll position. Draw `rows` and put `<Pagination {...pager} />` after them; never slice the rows yourself.
 *
 * ```tsx
 * const list = usePagedList({ pageSize: 20, resetKey: [q, status], load: (page) => fetchOrders({ q, status, page }) });
 * ```
 */
export function usePagedList<T>(options: PagedListOptions<T>): PagedList<T> {
  const { pageSize, resetKey, id = "", load, rows: all, paging, loadMore } = options;
  const key = JSON.stringify([resetKey ?? null, pageSize]);
  const chunked = useChunked(paging);
  const [paged, setPaging] = useState({ key, page: 1 });
  if (paged.key !== key) setPaging({ key, page: 1 });
  const [held, setData] = useState<Loaded<T>>(() => empty<T>(key));
  if (held.key !== key) setData(empty<T>(key));
  const data = held.key === key ? held : empty<T>(key);

  const list = useListMemory(`list:${id}`, key, chunked, (token) => {
    const kept = cache.get(`${token}:${key}`) as Loaded<T> | undefined;
    setData((now) => {
      const from = Object.keys(now.pages).length || !kept ? now : kept;
      return { ...from, failed: undefined, stale: Object.keys(from.pages).map(Number) };
    });
  });
  useEffect(() => {
    if (!load || !chunked || !Object.keys(data.pages).length) return;
    const at = `${list.token()}:${key}`;
    cache.delete(at);
    cache.set(at, data);
    if (cache.size > CACHED) cache.delete(cache.keys().next().value!);
  }, [data]);

  const total = all ? all.length : data.total;
  const pages = total === undefined ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(paged.key === key ? paged.page : 1, pages);
  const chunks = list.chunks;

  // the pages the screen needs, in order; the first one missing is asked for, then the ones to ask again
  const needed = !load ? [] : chunked ? Array.from({ length: Math.min(chunks, pages) }, (_, i) => i + 1) : [page];
  const missing = needed.find((p) => !(p in data.pages));
  const next = missing ?? needed.find((p) => data.stale.includes(p));
  const failed = data.failed && needed.includes(data.failed.page) ? data.failed : undefined;
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (next === undefined || failed?.page === next) return;
    const abort = new AbortController();
    const done = (change: (now: Loaded<T>) => Partial<Loaded<T>>) => {
      if (!abort.signal.aborted) setData((now) => (now.key === key ? { ...now, stale: now.stale.filter((p) => p !== next), ...change(now) } : now));
    };
    loadRef.current!(next, abort.signal).then(
      (answer) => done((now) => ({ pages: { ...now.pages, [next]: answer.rows }, total: answer.total, failed: undefined })),
      // a quiet second ask that fails keeps the rows there are
      (error: unknown) => done((now) => (next in now.pages ? {} : { failed: { page: next, error } })),
    );
    return () => abort.abort();
  }, [key, next, failed?.page]);

  // what the screen shows; on numbered pages the page before stays while the next one is on its way
  const before = useRef<{ key: string; rows: T[] }>({ key, rows: [] });
  let rows: T[];
  if (all) rows = chunked ? all.slice(0, chunks * pageSize) : all.slice((page - 1) * pageSize, page * pageSize);
  else if (chunked) {
    rows = [];
    for (const p of needed) {
      if (!data.pages[p]) break;
      rows.push(...data.pages[p]);
    }
  } else rows = data.pages[page] ?? (before.current.key === key ? before.current.rows : []);
  before.current = { key, rows };

  const busy = missing !== undefined && !failed;
  useListScroll(list, rows.length > 0 && !busy);
  const retry = () => setData((now) => ({ ...now, failed: undefined }));
  return {
    rows,
    total,
    loading: busy && rows.length === 0,
    error: failed?.error,
    pager: {
      page,
      pages,
      onChange: (to) => setPaging({ key, page: to }),
      disabled: busy,
      chunked,
      more: {
        button: loadMore === "button",
        shown: rows.length,
        total: pages > 1 ? total : undefined,
        hasMore: total !== undefined && (all ? rows.length < total : chunks < pages || busy || failed !== undefined),
        loading: busy && rows.length > 0,
        error: failed !== undefined,
        onMore: () => list.more(chunks),
        onRetry: retry,
        anchorRef: list.anchor,
      },
    },
    reload: () => setData((now) => ({ ...now, failed: undefined, stale: Object.keys(now.pages).map(Number) })),
  };
}
