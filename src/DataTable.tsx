"use client";

// A data table that sorts, filters, selects and pages rows on the client, built on Table. Feed it rows and column
// definitions; it keeps sort / page / selection state itself unless you control them. On a phone (below md) its pages
// are chunks loaded as the end is reached, with no numbered pager (C-130).
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Checkbox } from "./Choice";
import { EmptyState } from "./Feedback";
import { Icon, type IconName } from "./Icon";
import { Pagination } from "./Pagination";
import { LoadMore } from "./LoadMore";
import { useListMemory, useListScroll } from "./listMemory";
import { useChunked } from "./paging";
import type { LoadMoreMode, PagingMode } from "./paging";
import { Skeleton } from "./Skeleton";
import { skeletonCellClass } from "./skeletonShape";
import { TABLE, TBody, TD, TH, THead, TR } from "./Table";
import { foldColumns, rowCells, type FoldSpan } from "./dataTableFold";
import { searchRows, sortRows } from "./listQuery";
import { useSemiLocale } from "./locale";
import { useLongPress } from "./useLongPress";
import { FOCUS_RING, HIT_AREA, cn, TOUCH_ROW } from "../styles/utils";
import { BTN_HIT } from "../styles/buttons";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  /** Shown before the value when the column is folded (the header is read to screen readers). */
  icon?: IconName;
  /** Value used to sort and search (default: row[key]). */
  value?: (row: T) => string | number | null | undefined;
  /** What the cell shows (default: the value). */
  cell?: (row: T) => React.ReactNode;
  sortable?: boolean;
  /** Right-aligned tabular figures (money, counts). */
  numeric?: boolean;
  /** Let long text wrap (notes, descriptions). */
  wrap?: boolean;
  /** Leave the column out of the search (default: searched). */
  searchable?: boolean;
  /**
   * Let the column fold when the table is narrower than its columns need (measured on the table's own box, not the
   * viewport: a tablet next to the rail, a split view). Its value then shows on the first column's second line
   * (header read to screen readers). 3 folds first, then 2, then 1, the rightmost first within a priority. Columns
   * without it, and the first column, never fold. Default: never folds.
   */
  priority?: 1 | 2 | 3;
  /**
   * How many columns this cell covers in a row: itself and the ones after it, in the order of `columns` (default 1: a
   * status over the score and the time of a row that has neither yet). A covered column has no cell in that row. An
   * app that hides or reorders columns returns the count for the columns it passes. The
   * cell covers the same columns whatever is folded: it sits on those of them still shown, and shows on the folded line
   * when none is. With `stickyFirstColumn`, a first cell over several columns wraps (a message: give it content that can
   * wrap) and, while the table scrolls, is only as wide as the pinned column. 0, NaN and negative mean 1; a count past the last column ends there. Only the drawing changes: sorting
   * and search still read every column's value.
   */
  colSpan?: (row: T) => number;
}

export interface DataTableSort {
  key: string;
  dir: "asc" | "desc";
}

/**
 * Sort by a column header (click again to reverse; aria-sort on the header), filter with `search` (every searchable
 * column, case and Vietnamese marks ignored), select rows with a checkbox column (select-all on the page, bulk
 * actions bar), page with Pagination (on a touch device and below md: the next `pageSize` rows as the end is reached, `LoadMore`, and
 * Back to the list shows what was loaded at the same place; `paging` / `loadMore` change that). Shows skeleton rows while `loading` and an EmptyState when nothing
 * is left.
 * When the columns do not fit its own box, columns with a `priority` fold into the first column's second line; what
 * still does not fit scrolls sideways, with a strong line (outline-line) on each edge that has columns past it and the table
 * focusable to scroll by keyboard. The sorted column never folds. Folding is measured after hydration, so a table
 * with priorities may shift once on first load at a narrow width.
 * The order it shows is `sortRows(searchRows(rows, columns, search), columns, sort)` (for DetailOverlay ‹ ›).
 */
export function DataTable<T>({
  controlSize,
  rows,
  columns,
  getRowId,
  label,
  search = "",
  sort: sortProp,
  defaultSort,
  onSortChange,
  onResultsChange,
  selectable: selectableProp,
  selected: selectedProp,
  onSelectedChange,
  activeRowId,
  bulkActions,
  pageSize = 0,
  paging,
  loadMore,
  loading = false,
  empty,
  onRowClick,
  stickyFirstColumn = false,
  stickyHeader = false,
  className,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  /** Accessible name of the table (a visually hidden caption). */
  label: string;
  /** Filter text, usually from the toolbar's SearchInput. */
  search?: string;
  sort?: DataTableSort | null;
  defaultSort?: DataTableSort;
  onSortChange?: (sort: DataTableSort | null) => void;
  /** Called with the searched + sorted rows (all pages) whenever the result order changes, so a DetailOverlay's ‹ › walks the table's exact order. */
  onResultsChange?: (rows: T[]) => void;
  /**
   * The checkbox column. Default: shown when the app takes the selection (`selected`, `onSelectedChange` or
   * `bulkActions`); `false` hides it. On a touch device (every phone and iPad) it is hidden until a row is long-pressed (as `Item`).
   */
  selectable?: boolean;
  selected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  /** ID of the currently open record (`useDetailParam().openId`): paints that row `bg-item-selected` (`aria-current="true"`), distinct from checked rows (`bg-item-checked`). */
  activeRowId?: string | null;
  /**
   * Shown above the table while rows are selected: buttons that act on the selection.
   * On 1.0 list pages (#149), prefer the filter row's `selection` (`FilterChipRow`) instead so checking a row never pushes the list down.
   */
  bulkActions?: (ids: string[]) => React.ReactNode;
  /**
   * Rows per page (per chunk where the table loads in chunks); 0 shows all rows. A new search, sort or page size starts at page 1; when the
   * rows no longer reach the current page, the table shows the last page that has some.
   */
  pageSize?: number;
  /**
   * `"auto"` (default): a table loads in chunks as the end is reached on a touch device (the primary pointer is coarse,
   * any width) and below `md`, and has the numbered pager with a fine pointer. `"pages"`: numbered pages on a touch
   * device too, from `md` up; choose it for an admin table that needs its total, a jump to a page, a selection per page
   * or an export. `"chunks"`: chunks on every device (a feed-like table).
   */
  paging?: PagingMode;
  /** What loads the next chunk: `"scroll"` (default) as the end is reached, `"button"` when "Tải thêm" is pressed (a footer stays reachable). */
  loadMore?: LoadMoreMode;
  loading?: boolean;
  /** Shown when there are no rows (or none match the search). */
  empty?: React.ReactNode;
  /**
   * Make rows clickable (open the record). Keep a link or button in the row for keyboard users: the record's name as a
   * plain `<button type="button">` or `Link` with `FOCUS_RING` (never `Button`: its own padding and border push the name
   * off the column's edge).
   */
  onRowClick?: (row: T) => void;
  /**
   * Keep the first column (and the checkbox column) in place while the table scrolls sideways, so every row stays
   * named. The table then sits on `bg-card`.
   */
  stickyFirstColumn?: boolean;
  /**
   * Keep the header in view while the page scrolls (below a `StickyContextBar` when there is one). Off by default: it
   * takes height from the rows. Turn it on only for a page with little above the table, or when the user asks for it.
   * No effect while the table scrolls sideways.
   */
  stickyHeader?: boolean;
  /** Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). */
  controlSize?: "small" | "regular" | "large";
  className?: string;
}) {
  const selectable = selectableProp ?? (selectedProp !== undefined || onSelectedChange !== undefined || bulkActions !== undefined);
  const press = useLongPress();
  const t = useSemiLocale();
  const [ownSort, setOwnSort] = useState<DataTableSort | null>(defaultSort ?? null);
  const sort = sortProp === undefined ? ownSort : sortProp;
  const [ownSelected, setOwnSelected] = useState<string[]>([]);
  const selected = selectedProp ?? ownSelected;
  const setSelected = (ids: string[]) => {
    if (selectedProp === undefined) setOwnSelected(ids);
    onSelectedChange?.(ids);
  };
  const [page, setPage] = useState(1);
  // A new search, sort or page size starts at page 1. Set while rendering, so no commit shows another page of the new
  // result, and the clamp below never sees the old page with it.
  const [pageOf, setPageOf] = useState({ search, key: sort?.key, dir: sort?.dir, pageSize });
  if (pageOf.search !== search || pageOf.key !== sort?.key || pageOf.dir !== sort?.dir || !Object.is(pageOf.pageSize, pageSize)) {
    setPageOf({ search, key: sort?.key, dir: sort?.dir, pageSize });
    setPage(1);
  }

  const valueOf = (col: DataTableColumn<T>, row: T) => (col.value ? col.value(row) : (row as Record<string, unknown>)[col.key]) as string | number | null | undefined;
  const filtered = useMemo(() => searchRows(rows, columns, search), [rows, columns, search]);
  const sorted = useMemo(() => sortRows(filtered, columns, sort), [filtered, columns, sort]);
  const onResultsChangeRef = useRef(onResultsChange);
  onResultsChangeRef.current = onResultsChange;
  const getRowIdRef = useRef(getRowId);
  getRowIdRef.current = getRowId;
  const lastEmittedIdsRef = useRef<string[] | null>(null);
  useEffect(() => {
    if (!onResultsChangeRef.current) return;
    const ids = sorted.map((r) => getRowIdRef.current(r));
    const prev = lastEmittedIdsRef.current;
    if (prev && prev.length === ids.length && prev.every((id, i) => id === ids[i])) return;
    lastEmittedIdsRef.current = ids;
    onResultsChangeRef.current(sorted);
  }, [sorted]);
  const pages = pageSize > 0 ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  // Fewer rows than the page needs (deleted, filtered by the app): the last page that has rows (#227), never an empty
  // one with rows before it. With no rows at all (a reload that empties the list) the page is kept for when they are back.
  const current = Math.min(page, pages);
  useEffect(() => {
    if (!loading && sorted.length > 0) setPage((p) => Math.min(p, pages));
  }, [loading, sorted.length, page, pages]);
  const chunked = useChunked(paging) && pageSize > 0;
  const list = useListMemory(`table:${label}`, JSON.stringify([search, sort?.key, sort?.dir, pageSize]), chunked);
  const from = chunked ? 0 : (current - 1) * pageSize;
  const to = (chunked ? list.chunks : current) * pageSize;
  const visible = useMemo(() => (pageSize > 0 ? sorted.slice(from, to) : sorted), [sorted, from, to, pageSize]);
  useListScroll(list, !loading && visible.length > 0);
  const visibleIds = visible.map(getRowId);
  const onPage = visibleIds.filter((id) => selected.includes(id)).length;

  // Fit (#130): measured on the scroll box, so the table folds by its own width, not the viewport's. The columns'
  // minimum widths are read with the table at min-content (one line per cell; the folded line takes no width), so
  // the result does not depend on what is folded now and cannot flip back and forth.
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const widths = useRef<Record<string, number>>({});
  // the least width of each cell over several columns (#237): measured apart, so the columns' own widths do not depend
  // on it, and kept while its columns are folded
  const spanWidths = useRef<Map<string, FoldSpan>>(new Map());
  // its content elements and the columns each covers: known by ref, never read from the DOM (an app's cell can hold anything)
  const spanEls = useRef<Map<HTMLElement, string[]>>(new Map());
  const spanRef = (keys: string[]) => (el: HTMLElement | null) => {
    if (!el) return;
    const els = spanEls.current;
    els.set(el, keys);
    return () => {
      els.delete(el);
    };
  };
  const [folded, setFolded] = useState<string[]>([]);
  const [edges, setEdges] = useState({ left: false, right: false, scrolls: false });
  const [lead, setLead] = useState({ check: 0, first: 0 }); // widths of the sticky cells (checkbox, first column)
  const canFold = columns.some((c, i) => i > 0 && c.priority != null);
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  // the sorted column never folds: its header is the only control that shows and changes the sort
  const sortKeyRef = useRef(sort?.key);
  sortKeyRef.current = sort?.key;
  // which edges have more columns past them (the edge lines); on scroll only this runs
  const measureEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const left = el.scrollLeft > 0;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    // offsetWidth: the edge lines are there only while it scrolls; counting them keeps a table that fits scrolling
    const scrolls = el.scrollWidth > el.offsetWidth + 1;
    setEdges((e) => (e.left === left && e.right === right && e.scrolls === scrolls ? e : { left, right, scrolls }));
  }, []);
  const measure = useCallback(() => {
    const el = scrollRef.current;
    const table = tableRef.current;
    if (!el || !table) return;
    if (canFold) {
      const prev = table.style.width;
      const x = el.scrollLeft; // the min-content pass can clamp it
      const spans = [...spanEls.current];
      for (const [s] of spans) s.style.cssText = "position:absolute;width:min-content";
      table.style.width = "min-content";
      let sum = 0;
      for (const th of Array.from(table.querySelectorAll<HTMLElement>("thead th[data-col]"))) {
        const w = th.getBoundingClientRect().width;
        widths.current[th.dataset.col!] = w;
        sum += w;
      }
      const extra = table.getBoundingClientRect().width - sum;
      for (const [s, keys] of spans) {
        const key = keys.join("\n");
        const td = getComputedStyle(s.closest("td")!);
        const width = s.getBoundingClientRect().width + parseFloat(td.paddingLeft) + parseFloat(td.paddingRight);
        if (!((spanWidths.current.get(key)?.width ?? -1) >= width)) spanWidths.current.set(key, { keys, width });
      }
      for (const [s] of spans) s.style.cssText = "";
      table.style.width = prev;
      el.scrollLeft = x;
      // offsetWidth: the edge lines (a border shown only while it scrolls) must not change what fits
      const next = foldColumns(columnsRef.current, widths.current, el.offsetWidth, extra, sortKeyRef.current, [...spanWidths.current.values()]);
      setFolded((f) => (f.join("\n") === next.join("\n") ? f : next));
    }
    measureEdges();
    if (stickyFirstColumn) {
      const check = table.querySelector<HTMLElement>("thead th[data-check]")?.getBoundingClientRect().width ?? 0;
      const first = table.querySelector<HTMLElement>("thead th[data-col]")?.getBoundingClientRect().width ?? 0;
      setLead((l) => (l.check === check && l.first === first ? l : { check, first }));
    }
  }, [canFold, stickyFirstColumn, measureEdges]);
  useLayoutEffect(() => {
    measure();
    const el = scrollRef.current;
    const table = tableRef.current;
    if (!el || !table) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(table);
    return () => ro.disconnect();
  }, [measure]);
  // New rows, columns or fonts can change the minimum widths, also of folded columns: show every column again and
  // measure them all (layout effects run before paint, so the unfolded table is never seen). Then each fold
  // re-measures, which also updates the scroll edges.
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    const done = () => setFontsReady((n) => n + 1);
    fonts.addEventListener?.("loadingdone", done);
    return () => fonts.removeEventListener?.("loadingdone", done);
  }, []);
  const foldedRef = useRef(folded);
  foldedRef.current = folded;
  useLayoutEffect(() => {
    spanWidths.current.clear();
    if (canFold && foldedRef.current.length) setFolded([]);
    else measure();
  }, [measure, canFold, visible, columns, loading, selectable, fontsReady]);
  useLayoutEffect(measure, [measure, folded]);

  const shown = folded.length ? columns.filter((c) => !folded.includes(c.key)) : columns;
  const sticky = stickyFirstColumn && edges.scrolls;
  // The scroll cue: a solid 2px outline-line on each edge that has columns past it, on the scroll box's own border (so
  // the focus ring, an inset ring, stays whole inside it). With a sticky column the left line is that column's edge.
  const edgeLines =
    edges.scrolls &&
    cn(
      "border-r-2",
      edges.right ? "border-r-outline-line" : "border-r-transparent",
      !sticky && cn("border-l-2", edges.left ? "border-l-outline-line" : "border-l-transparent"),
    );
  const pinned = (isFirst: boolean, left: number) =>
    sticky
      ? {
          // the pinned column's edge is a ::before line, not a border: a collapsed table's borders do not move with a sticky cell
          className: cn(
            "sticky z-sticky",
            isFirst && cn("before:pointer-events-none before:absolute before:inset-y-0 before:right-0", edges.left && "before:w-0.5 before:bg-outline-line"),
          ),
          style: { left },
        }
      : { className: undefined, style: undefined };
  const toggleSort = (key: string) => {
    let next: DataTableSort | null = !sort || sort.key !== key ? { key, dir: "asc" } : sort.dir === "asc" ? { key, dir: "desc" } : null;
    // Controlled (URL state), "no sort" reads back as the default: on the default's own column it would change nothing,
    // so that header only reverses.
    if (!next && sortProp !== undefined && defaultSort?.key === key) next = { key, dir: "asc" };
    if (sortProp === undefined) setOwnSort(next);
    onSortChange?.(next);
  };
  const toggleRow = (id: string, on: boolean) => setSelected(on ? [...selected, id] : selected.filter((x) => x !== id));
  const togglePage = (on: boolean) => setSelected(on ? [...new Set([...selected, ...visibleIds])] : selected.filter((id) => !visibleIds.includes(id)));

  // touch device: the checkbox column takes no room until something is ticked; a focused box still shows (keyboard way in)
  const phoneHidden = selected.length === 0;
  const checkCell = phoneHidden && "touch:not-focus-within:w-0! touch:not-focus-within:p-0!";
  const checkBox = phoneHidden && "touch:[td:not(:focus-within)>&]:sr-only touch:[th:not(:focus-within)>&]:sr-only";

  return (
    <div data-semi="DataTable" data-control-size={controlSize} className={cn("space-y-3", className)}>
      {selectable && selected.length > 0 && bulkActions && (
        <div role="region" aria-label={t.selectedCount(selected.length)} className="flex flex-wrap items-center gap-2 rounded-control border border-line bg-field px-3 py-2">
          <span className="text-ui font-medium text-strong tabular-nums">{t.selectedCount(selected.length)}</span>
          <span className={cn("ml-auto flex flex-wrap gap-2", TOUCH_ROW)}>{bulkActions(selected)}</span>
        </div>
      )}
      {/* overflow-clip, not hidden: no scroll container, so the header can stick to the page's scroller */}
      <div className={cn("rounded-b-card overflow-clip", stickyFirstColumn && "bg-card")}>
        {/* scrolls sideways when the columns still do not fit: focusable then, so the arrow keys scroll it */}
        <div
          ref={scrollRef}
          onScroll={measureEdges}
          role={edges.scrolls ? "region" : undefined}
          aria-label={edges.scrolls ? label : undefined}
          tabIndex={edges.scrolls ? 0 : undefined}
          data-edges={edges.scrolls ? [edges.left && "left", edges.right && "right"].filter(Boolean).join(" ") || "none" : undefined}
          className={cn("w-full overscroll-x-contain isolate", edges.scrolls ? "overflow-x-auto overflow-y-hidden" : "overflow-x-clip", "outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid", edgeLines)}
        >
          <table ref={tableRef} className={TABLE} aria-busy={loading || undefined}>
            <caption className="sr-only">{label}</caption>
            {/* stickyHeader: below the StickyContextBar (--semi-sticky-head); not while the table scrolls sideways, since that
                box is then the header's scroller */}
            <THead className={stickyHeader && !edges.scrolls ? cn("[&>tr>th]:sticky [&>tr>th]:top-[calc(var(--semi-sticky-head,0px)-var(--semi-search-shift,0px))] [&>tr>th]:z-sticky motion-safe:[&>tr>th]:[transition:top_var(--motion-hover)]", stickyFirstColumn ? "[&>tr>th]:bg-card" : "[&>tr>th]:bg-app") : undefined}>
              <TR>
                {selectable && (
                  <TH data-check="" {...pinned(false, 0)} className={cn("w-10 max-sm:any-pointer-coarse:h-11 semi-touch:h-(--semi-touch-target)", checkCell, pinned(false, 0).className)}>
                    <Checkbox
                      className={cn(checkBox)}
                      checked={onPage > 0 && onPage === visibleIds.length}
                      indeterminate={onPage > 0 && onPage < visibleIds.length}
                      onChange={togglePage}
                      disabled={loading || visibleIds.length === 0}
                      aria-label={t.selectAll}
                    />
                  </TH>
                )}
                {shown.map((c, ci) => {
                  const active = sort?.key === c.key;
                  const pin = ci === 0 ? pinned(true, lead.check) : null;
                  return (
                    <TH
                      key={c.key}
                      data-col={c.key}
                      align={c.numeric ? "right" : "left"}
                      aria-sort={c.sortable ? (active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none") : undefined}
                      className={pin?.className}
                      style={pin?.style}
                    >
                      {c.sortable ? (
                        // align-top: on the text baseline the button sat off the middle of the cell (#280). Inline, so the cell's
                        // text-align still places it (right to left, centred).
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key)}
                          className={cn("relative inline-flex items-center gap-1 align-top semi-touch:gap-[calc(--spacing(4.5)-var(--semi-icon-sm))] motion-safe:active:scale-(--motion-press) transition-hover rounded-chip hover:text-strong", active && "text-strong", c.numeric && "flex-row-reverse", HIT_AREA, BTN_HIT, FOCUS_RING)}
                        >
                          {c.header}
                          <Icon name={active && sort!.dir === "desc" ? "chevronDown" : "chevronUp"} size="sm" className={active ? "opacity-100" : "opacity-40"} />
                        </button>
                      ) : (
                        c.header
                      )}
                    </TH>
                  );
                })}
              </TR>
            </THead>
            <TBody>
              {loading
                ? Array.from({ length: Math.min(pageSize || 5, 5) }, (_, i) => (
                    // shaped like the real rows (first column long, numbers short and right-aligned); hidden from AT,
                    // the table says aria-busy
                    <TR key={`s${i}`} aria-hidden>
                      {selectable && (
                        <TD {...pinned(false, 0)}>
                          <Skeleton className="w-4 h-4 !rounded-chip" />
                        </TD>
                      )}
                      {shown.map((c, ci) => {
                        const pin = ci === 0 ? pinned(true, lead.check) : null;
                        return (
                          <TD key={c.key} numeric={c.numeric} className={pin?.className} style={pin?.style}>
                            <Skeleton className={cn("h-3.5", skeletonCellClass(ci, i, c.numeric))} />
                          </TD>
                        );
                      })}
                    </TR>
                  ))
                : visible.map((row) => {
                    const id = getRowId(row);
                    const isSel = selected.includes(id);
                    const isOpen = activeRowId != null && id === activeRowId;
                    const cells = rowCells(columns, folded, (c) => c.colSpan?.(row));
                    return (
                      <TR
                        key={id}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        {...(selectable
                          ? press({ onLongPress: () => !isSel && toggleRow(id, true), onTap: () => selected.length > 0 && (toggleRow(id, !isSel), true), ignore: "[data-check]" })
                          : undefined)}
                        aria-selected={selectable ? isSel : undefined}
                        aria-current={isOpen ? "true" : undefined}
                        className={cn("group/row", selectable && "touch:select-none touch:[-webkit-touch-callout:none]")}
                      >
                        {selectable && (
                          <TD data-check="" onClick={(e) => e.stopPropagation()} {...pinned(false, 0)} className={cn(checkCell, pinned(false, 0).className)}>
                            {/* a block, not an inline box: on the text baseline the font's metrics would add to the row's height */}
                            <Checkbox className={cn("flex! w-fit", checkBox)} checked={isSel} onChange={(on) => toggleRow(id, on)} aria-label={t.selectRow} />
                          </TD>
                        )}
                        {cells.shown.map(({ column: c, keys, span }, ci) => {
                          const pin = ci === 0 ? pinned(true, lead.check) : null;
                          const value = c.cell ? c.cell(row) : (valueOf(c, row) ?? "");
                          // a block the fold measure can take out of the columns' widths. In a column that can be pinned
                          // it wraps and asks for no width, split or not: so the table's width never depends on the split
                          const content =
                            keys.length > 1 ? (
                              <div
                                ref={stickyFirstColumn && ci === 0 ? undefined : spanRef(keys)}
                                className={stickyFirstColumn && ci === 0 ? "w-0 min-w-full whitespace-normal break-words" : c.wrap ? "min-w-48 whitespace-normal" : undefined}
                              >
                                {value}
                              </div>
                            ) : (
                              value
                            );
                          // a pinned cell stays as wide as its header: scrolled cells would not line up with theirs under a wider one
                          const split = sticky && ci === 0 && span > 1;
                          return (
                            <React.Fragment key={c.key}>
                              <TD
                                colSpan={span > 1 && !split ? span : undefined}
                                numeric={c.numeric}
                                wrap={c.wrap && keys.length === 1}
                                className={pin?.className}
                                style={pin?.style}
                              >
                                {ci === 0 && shown.length < columns.length ? (
                                  <>
                                    <div>{content}</div>
                                    {/* the folded values: w-0 + min-w-full, so this line wraps in the column's width
                                        instead of widening it */}
                                    <div className="w-0 min-w-full whitespace-normal flex flex-wrap items-start gap-x-3 gap-y-1 text-chrome text-muted mt-1.5" data-folded="">
                                      {cells.folded.map(({ column: f, keys: fKeys }) => {
                                        // no value, no "Header: " (a cell() may draw an element even for an empty value),
                                        // except a cell over several columns: it stands for values that are not there
                                        const raw = valueOf(f, row);
                                        if (fKeys.length === 1 && (raw == null || raw === "")) return null;
                                        const v = f.cell ? f.cell(row) : raw;
                                        if (fKeys.length > 1 && (v == null || v === "")) return null;
                                        return (
                                          // one fact = icon + value; it wraps as a unit (max-w-full, not min-w-0) and, when longer than the line,
                                          // under itself, the icon on its first line
                                          <span key={f.key} className="inline-flex items-start gap-1 max-w-full">
                                            {f.icon && (
                                              <span className="h-[1lh] shrink-0 flex items-center">
                                                <Icon name={f.icon} size="sm" />
                                              </span>
                                            )}
                                            <span className="sr-only">{f.header}: </span>
                                            <span className="min-w-0">{v}</span>
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </>
                                ) : (
                                  content
                                )}
                              </TD>
                              {split && <TD colSpan={span > 2 ? span - 1 : undefined} />}
                            </React.Fragment>
                          );
                        })}
                      </TR>
                    );
                  })}
            </TBody>
          </table>
        </div>
        {!loading && visible.length === 0 && <div className="border-t border-divider">{empty ?? <EmptyState icon="search" title={t.noData} className="!border-0" />}</div>}
      </div>
      {chunked ? (
        !loading && (
          <LoadMore shown={visible.length} total={pages > 1 ? sorted.length : undefined} hasMore={visible.length < sorted.length} onMore={() => list.more(list.chunks)} button={loadMore === "button"} anchorRef={list.anchor} />
        )
      ) : (
        pageSize > 0 && pages > 1 && !loading && <Pagination page={current} pages={pages} onChange={setPage} className="justify-end max-md:hidden" />
      )}
    </div>
  );
}
