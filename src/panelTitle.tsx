// The title row of the one content panel of a two-column page (round 114e, C-184): the sub view's name, its actions at
// the right end. Drawn by Page from the SubNav item and by AppearancePane, from md; below md the "‹ + name" row is that
// row (subTitle.tsx), so nothing here shows there. It also holds the sub view's own list search (C-188): SearchPill
// draws itself in the row's holder, told by PanelSearchContext.
import * as React from "react";
import { createContext, useLayoutEffect, useMemo, useState } from "react";
import { cn, TOUCH_ROW } from "../styles/utils";

export interface PanelSearch {
  /** The content is one panel with a title row: a list's search goes on it. */
  on: boolean;
  /** The SubNav item on screen: a search left mounted across a switch starts afresh. */
  item: string | undefined;
  /** The row's holder. */
  el: HTMLElement | null;
  setEl: (el: HTMLElement | null) => void;
  /** The search holds a query (the pill says it). */
  holds: boolean;
  setHolds: (v: boolean) => void;
  /** The row has no room for the field with its query: it stays the icon button. */
  compact: boolean;
}

/** `null` outside a two-column page's content: a search of the page's own (its `toolbar`) stays in the route header. */
export const PanelSearchContext = createContext<PanelSearch | null>(null);

/** The field at rest with a query in it, as in the route header. */
const FIELD = "10rem";

/** Page's side of the holder. A query widens it to the field only where that moves nothing under the row. */
export function usePanelSearch(on: boolean, item: string | undefined): PanelSearch {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [holds, setHolds] = useState(false);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const row = el?.closest<HTMLElement>("[data-page-panel-title]");
    if (!el || !row || !holds) return setCompact(false);
    const read = () => {
      const { width } = el.style;
      el.style.width = `${el.offsetHeight}px`; // the icon button's square
      const rest = row.offsetHeight;
      el.style.width = FIELD;
      const wide = row.offsetHeight;
      el.style.width = width;
      setCompact(wide > rest);
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(row);
    return () => ro.disconnect();
  }, [el, holds, item]);
  return useMemo(() => ({ on, item, el, setEl, holds, setHolds, compact }), [on, item, el, holds, compact]);
}

export function PanelTitle({ label, search, children }: { label: React.ReactNode; search?: PanelSearch; children?: React.ReactNode }) {
  return (
    // a row as tall as a control, with or without actions, so the content under it does not move from one item to the next.
    // Actions that do not fit beside the name go under it: neither is cut.
    <div data-page-panel-title="" className="max-md:hidden shrink-0 mb-4 min-w-0 min-h-control semi-touch:min-h-(--semi-touch-target) flex flex-wrap items-center gap-x-3 gap-y-2">
      <h2 className="min-w-0 break-words text-section font-medium text-strong">{label}</h2>
      {children || search?.on ? (
        // nothing to show (no actions, a holder no search has drawn in): no box, so it never takes a line
        <div className={cn("ml-auto flex flex-wrap items-center justify-end gap-2 [&:has(>[data-panel-search]:empty:only-child)]:hidden", TOUCH_ROW)}>
          {children ? (
            <div data-page-panel-actions="" className={cn("flex flex-wrap items-center justify-end gap-2", search?.on && "flex-1")}>
              {children}
            </div>
          ) : null}
          {search?.on ? (
            <div data-panel-search="" ref={search.setEl} className={cn("relative shrink-0 h-control semi-touch:h-(--semi-touch-target) empty:hidden", search.holds && !search.compact ? "w-40" : "w-control semi-touch:w-(--semi-touch-target)")} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
