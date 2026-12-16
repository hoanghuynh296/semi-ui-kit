"use client";

// Search and filters (#99, C-032 L2 + L17; 1.0 #150): the sticky context bar of a list page (position: sticky, pinned
// BarActions slot) and its wide pill search. Search sits with what it searches (round 114d, F1): a list alone has it in
// the route header as an icon that opens it, or on the title row of its sub view's panel (C-188); a list beside another
// panel has the bar at the top of its own panel.
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Menu, Tooltip } from "./Overlay";
import { useSemiLocale } from "./locale";
import { FilterSheet } from "./FilterSheet";
import type { FilterDef } from "./filterParams";
import { OneRowBarContext } from "./oneRowBar";
import { CoveredContext, ShellTitleContext, useWideShell } from "./shellTitle";
import { PanelSearchContext } from "./panelTitle";
import { useListPanel, useSearchHide, useStickyBar } from "./stickyBar";
import { STICKY_TOOLBAR } from "../styles/surfaces";
import { StuckBack, useStickyRow } from "./stickyRow";
import { cn, HIT_AREA } from "../styles/utils";
import { holdPending, subscribeUrl } from "./urlState";

/** A sort choice shown by FilterChipRow / PhoneFilterBar (a menu) and FilterPanel (a row of chips). */
export interface SortDef {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

/** The page's views in the phone config sheet; the first option is the default. */
export interface ViewDef {
  /** Names the row and its sheet ("Trạng thái"). */
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

/** What `SearchPill config` needs to own the phone sheet itself: the `useFilterParams` result and the page's sort and views. */
export interface PillFilters {
  filters: FilterDef[];
  onChange: (key: string, selected: string[], mode?: "push" | "replace") => void;
  onClear: () => void;
  /** The first option is the default (it does not count on the badge). */
  sort?: SortDef;
  views?: ViewDef;
  /** Rows matching now, on the sheet's button. */
  resultCount?: number;
}

/** One page action shown by `BarActions` at the right of `SearchPill` while `StickyContextBar` is pinned. */
export interface BarAction {
  key: string;
  label: string;
  icon: IconName;
  onSelect?: () => void;
  /** Marks the page's main action (listed first in the `•••` menu; the lone button of a bar is `inverse`). */
  primary?: boolean;
  /**
   * Button variant when it is the only action of the bar. Defaults to `"inverse"` for `primary` actions (matching content-card
   * title rows) and `"surface"` for others. Pass `"primary"` only if this is the page\'s main button, `"brand"` only for the product\'s
   * signature action.
   */
  variant?: "inverse" | "primary" | "brand" | "subtle" | "surface" | "ghost";
  /**
   * Keep the label next to the icon when the action is the only one of the bar. Only where the icon alone is unclear,
   * could be mistaken for another or several buttons look alike; default: icon only (the label is the accessible name
   * and the tooltip). The button is at most 24rem wide: a longer label is cut with an ellipsis (the tooltip has it all).
   */
  showLabel?: boolean;
  disabled?: boolean;
}

/**
 * Page actions shown **outside** the pill, at its right, while `StickyContextBar` is pinned (`data-stuck`): pass it to
 * `SearchPill`'s `actions`. They hide while the search field has focus (`data-searching`, 150ms fade, out of the
 * accessibility tree and taking zero layout space when hidden), so the pill takes the whole row then.
 *
 * One action (and no `menu`) is its own round button; more than one are all in a single round `•••` menu button
 * (filled dots), the `primary` first, then the others in order, then `menu`. Buttons are 44px, as high as the pill.
 */
export function BarActions({
  actions,
  menu,
  moreLabel,
  className,
}: {
  /** Primary and secondary page actions. */
  actions: BarAction[];
  /** Extra overflow items, always inside the `•••` menu (after `actions`). */
  menu?: BarAction[];
  /** Accessible name and tooltip of the `•••` button (default locale `moreActions`). */
  moreLabel?: string;
  className?: string;
}) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && ref.current?.closest("[data-field-frame]")) {
      console.warn("[semi] BarActions is inside the SearchPill: pass it to SearchPill `actions` (outside the pill) instead of `trailing`; its 44px buttons overflow the pill's border.");
    }
  });
  const all = [...actions.filter((a) => a.primary), ...actions.filter((a) => !a.primary), ...(menu ?? [])];
  if (!all.length) return null;
  const overflowLabel = moreLabel ?? t.moreActions;
  const one = all.length === 1 ? all[0] : null;
  // the buttons are the pill's 44px; the slot sits outside the pill (inside it they would overflow its border, #355)
  return (
    <div ref={ref} data-semi="BarActions" data-bar-actions="" className={cn("semi-bar-actions", className)}>
      {one ? (
        <Tooltip content={one.label}>
          {one.showLabel ? (
            <Button size="md" shape="round" variant={one.variant ?? (one.primary ? "inverse" : "surface")} icon={one.icon} className="!h-11 px-4 max-w-[24rem]" aria-label={one.label} disabled={one.disabled} onClick={one.onSelect}>
              <span className="min-w-0 truncate semi-marks">{one.label}</span>
            </Button>
          ) : (
            <Button size="md" shape="round" variant={one.variant ?? (one.primary ? "inverse" : "surface")} iconOnly icon={one.icon} className="!size-11 [&>svg]:icon-unset-5" aria-label={one.label} disabled={one.disabled} onClick={one.onSelect} />
          )}
        </Tooltip>
      ) : (
        <Menu
          label={overflowLabel}
          items={all.map((a) => ({ label: a.label, icon: a.icon, disabled: a.disabled, onSelect: a.onSelect }))}
          trigger={
            <Tooltip content={overflowLabel}>
              <Button size="md" shape="round" variant="surface" className="!size-11 !p-0" aria-label={overflowLabel}>
                <Icon name="more" size="lg" className="icon-unset-6" />
              </Button>
            </Tooltip>
          }
        />
      )}
    </div>
  );
}

// from lg: one wrapping row. The search (`data-bar-search`, a SearchPill; on a wide AppShell layout it is drawn in the route header
// instead and takes no room here) takes 16rem. A slot with a FilterChipRow counts at its max-content, so the two are one row
// exactly while everything on it shows, and the row's own width is the same filtered, idle or selecting (OneRowBarContext, #429);
// on its own row too narrow, its chips scroll. Any other slot sits beside the search from 16rem; with no search in the bar it
// has the row. A hidden slot is no flex item, so a search alone fills the row. CSS only: nothing to measure.
const SAME_ROW =
  "lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-3 lg:[&>[data-bar-search]]:flex-[1_1_16rem] lg:[&>[data-bar-search]]:min-w-0 lg:[&>:not([data-bar-search])]:flex-[999_1_16rem] lg:[&>:not([data-bar-search])]:min-w-auto lg:[&>:not([data-bar-search])]:max-w-full lg:[&>:not([data-bar-search]):has([data-filter-chips])]:basis-auto lg:[&>:not([data-bar-search]):has([data-filter-chips])]:min-w-0 lg:[&>:not([data-bar-search]):has([data-filter-chips])]:w-auto";

// The bar at the top of a list panel: rows stacked, the panel's colour, nothing outside the panel's edges.
const IN_PANEL = "sticky top-0 z-sticky shrink-0 flex flex-col gap-2 p-2 bg-card rounded-t-card border-b border-divider";

/**
 * Where a `SearchPill` is: in no list page's bar (`null`), in a bar over the page (`"bar"`: on a wide AppShell layout it is
 * drawn in the route header), in a bar at the top of a list panel (`"panel"`: it stays there), or in a bar that is not
 * placed yet (`"pending"`, the first client render of a wide layout).
 */
const SearchHostContext = createContext<"bar" | "panel" | "pending" | null>(null);

/**
 * The search and filter bar of a list page, pinned to the top of the scrolling content while the rows scroll under it.
 * The page writes it once (a `Page` `toolbar`); **where it is drawn follows what the page holds** (from 768px):
 * - **One list, table or grid and no other content panel:** the bar stays over it with the filter and sort rows, and its
 *   `SearchPill` is an icon at the right end of AppShell's route header. In a sub view of a two-column page with one
 *   content panel, that icon is on the panel's title row instead, beside the sub view's actions.
 * - **A list that shares the page with another panel** (`ListReaderLayout`, or your own pane marked `data-list-panel`): the
 *   whole bar is drawn at the top of that list's panel, the panel's width, search first. It sticks there. A scroll down
 *   takes the search away and a scroll up brings it back (a transform; never at the top, while focused, holding a query, or
 *   when the list is too short); a hidden panel takes the bar with it. Decided by structure, not by the width: an empty
 *   reader counts, a navigation panel (`SubNav`) or a detail over the list (`DetailOverlay`, a drawer) does not.
 * - Several lists on one page (a dashboard): no page bar; each card has its own `SearchPill`.
 * - Below 768px the bar is over the list as before, the search its first row.
 *
 * Sticky behaviour (#150, round 114b B2): native, nothing else.
 * - `position: sticky` in the scroller it is drawn in: the browser sticks and scrolls it on every input. Semi never writes
 *   the scroll position, never snaps the page (no pin on focus, no hold after new results, no page-height floor) and has no
 *   wheel listener. A reader beside a list scrolls on its own and never changes the sticky state.
 * - `data-stuck` on the bar while it is held at the top (the shadow, the compact `BarActions`), read from its position.
 * - On a `Page fixed` (the card stays, a pane scrolls: a mail or ticket screen) the bar is stuck while that pane (the list of a
 *   `ListReaderLayout`) is scrolled, at every width from 664px; nothing to write.
 * - Filter, sort and search changes touch nothing: the page keeps its scroll position (the browser's), and a result list
 *   shorter than the view just ends sooner.
 * - From 1024px, a bar over the page without a header search: the filter slot sits beside the search while all of it shows
 *   (#380, #429), else under it.
 * - Exposes `data-stuck` (and `data-stuck-pane` on a fixed page), `data-searching` (the search field has focus),
 *   `data-list-search` (drawn in a list panel) and `data-search-hidden` on the bar, `data-sticky-host` on the scroller and
 *   `--semi-sticky-head` (the bar's height, where a `DataTable` header sticks) on it, clearing them on unmount.
 */
export function StickyContextBar({
  children,
  label,
  pin = true,
  className,
}: {
  /**
   * The search (SearchPill), then the filters slot: FilterChipRow, or for a page with one filter of few options its
   * choices inline (SegmentedControl, a chip row, #385), or a select. From 1024px (lg) the two share one row while
   * everything in a 16rem search and the FilterChipRow is fully visible; when something would be cut the filters drop to
   * their own row and the search fills the first. The row keeps one width filtered, idle or selecting (see FilterChipRow),
   * so these never change the number of rows. Any other slot sits beside the search when it has 16rem. Below 1024px they
   * stack (the pill has `config`, the filters slot is `max-sm:hidden`, except a `FilterChipRow inline`). The list sits
   * 16px under the bar.
   */
  children: React.ReactNode;
  /** Accessible name of the region ("Tìm và lọc khách hàng"); leave it out when the bar holds only a search. */
  label?: string;
  /** Enable the sticky position and its `data-stuck` / `data-searching` state (default `true`). */
  pin?: boolean;
  className?: string;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const wide = useWideShell();
  const { slot, ready } = useListPanel(barRef, wide);
  useStickyBar(barRef, pin, slot);
  useStickyRow(barRef, pin, slot);
  useSearchHide(barRef, slot);
  // STICKY_TOOLBAR has py-2.5 (10px bottom padding) + -my-2.5; mb-1.5 (6px) leaves 16px from the filter row to the list.
  const bar = (
    <div data-semi="StickyContextBar"
      ref={barRef}
      data-sticky-bar=""
      data-list-search={slot ? "" : undefined}
      role={label ? "search" : undefined}
      aria-label={label}
      className={cn(slot ? IN_PANEL : cn(STICKY_TOOLBAR, "shrink-0 flex flex-col gap-2 mb-1.5", SAME_ROW), className)}
    >
      <StuckBack />
      <SearchHostContext.Provider value={slot ? "panel" : wide && !ready ? "pending" : "bar"}>
        <OneRowBarContext.Provider value>{children}</OneRowBarContext.Provider>
      </SearchHostContext.Provider>
    </div>
  );
  return slot ? createPortal(bar, slot) : bar;
}

/**
 * The search of a list: one per list, it feeds the list (or DataTable). **It sits with what it searches** (from 768px; the
 * page does nothing):
 * - **In a `StickyContextBar` of a page with one list and no other content panel**, under AppShell: an icon button at the
 *   route header's right end, the page's actions to its left. A click, a tap or `/` opens the field, 320px, growing
 *   leftwards over what is beside it with a short motion and no relayout (none under reduced motion). Leaving it empty
 *   closes it; holding a query it stays open (160px at rest, the header then folds the actions into ⋯ first; with still no
 *   room for the title it is the icon, marked as on). Escape clears, then closes and gives the icon focus. `actions`
 *   (BarActions) is not drawn there (the header has the page's actions).
 * - **In the same bar written by a sub view** (the content of a `Page layout="two-column"` with a `SubNav` and one content
 *   panel): the same icon on the panel's title row, beside the sub view's actions, not in the route header (C-188). The
 *   page's own search (its `toolbar`) stays in the header. Keep the query in the sub view (its state, or a URL key of
 *   its own), so another sub view never shows it.
 * - **In a `StickyContextBar` of a list beside another panel:** at the top of the list's panel, its full width (see
 *   `StickyContextBar`). `actions` is not drawn under AppShell.
 * - **Anywhere else** (a card of a dashboard, your own toolbar), below 768px, in a frame without AppShell's header, or with
 *   `place="bar"`: where it is rendered.
 *
 * Its `label` names what it searches ("Tìm đơn hàng"): it is the field's and the icon's name and tooltip, and what tells it
 * from an app-wide search in the nav. Typing calls `onChange` after `debounce` ms; the clear button and Escape clear at
 * once. A history push of useFilterParams / useDetailParam / openDetail during the debounce sends the pending text first,
 * so the query stays on the entry it was typed on. `focusKey` focuses it from anywhere on the page (not while typing in
 * another field); in the header, on a panel's title row and in a list panel it is `/` unless you pass another (`""`: none).
 */
export function SearchPill({
  value,
  onChange,
  label,
  placeholder,
  debounce = 250,
  focusKey,
  shortcut,
  trailing,
  config,
  actions,
  place = "auto",
  className,
}: {
  value: string;
  /**
   * Gets the text after the debounce. For a query in the URL write it at once with
   * `useFilterParams().setParams({ q: v }, "replace")`: a push during the debounce (opening a row, a filter chip) then
   * keeps it on the list's entry. `router.replace`, nuqs or state + an effect land after that push.
   */
  onChange: (value: string) => void;
  /** Accessible name ("Tìm khách hàng"); also the placeholder when none is given. */
  label: string;
  placeholder?: string;
  /** Milliseconds to wait after the last key before `onChange` (0: every key). */
  debounce?: number;
  /**
   * A key that focuses the field from anywhere on the page, e.g. "/". Shown as a key cap while the field is empty. Default
   * "/" for the list's search in the route header, on a panel's title row or in a list panel, none elsewhere; `""` turns it off.
   */
  focusKey?: string;
  /** Key cap shown while empty when the app binds the shortcut itself ("⌘K" for a command palette). */
  shortcut?: string;
  /** Extra tools at the right end (pinned `<BarActions />`, image search, voice). */
  trailing?: React.ReactNode;
  /**
   * The one round button at the right end of the pill, below 640px only, that opens the page's config panel (filters and
   * sort together, also on a page with views or selection; there is no search field in the panel, the pill is the
   * search). Wider screens show the filter row instead. The page keeps its panel open state and its filters; the button shows how many are on. Exception:
   * `FilterChipRow inline` stays on phones, and `config` holds only the sort (an `OptionSheet`).
   * Give it the filters (`PillFilters`) and the pill owns the sheet (`FilterSheet`) and the badge; or `onClick` for a
   * panel of the page's own.
   */
  config?: PillFilters | {
    onClick: () => void;
    /** Filter groups with a selection, plus 1 when the sort is not the default. 0 hides the badge. */
    badge?: number;
    /** Accessible name and tooltip (default locale `filtersAndSort`, which also says the count). */
    label?: string;
    /** The panel is open (`aria-expanded`). */
    open?: boolean;
  };
  /**
   * Outside the pill, at its right: the page's `<BarActions />`. With it the pill and the actions are one row; the
   * pill takes the whole row while the actions are hidden. In a `StickyContextBar` row beside the filters (from 1024px)
   * the two share the search's 16rem: the pill narrows while the actions show, the filters do not move.
   */
  actions?: React.ReactNode;
  /**
   * Where a wide layout draws it. `"auto"` (default): with what it searches (see above); `"bar"`: it stays in its bar
   * (which still goes into a list panel); `"header"`: the route header, also for a pill outside a `StickyContextBar`
   * (e.g. a `Page` `toolbar` of your own) or beside a detail panel. Below 768px it is always where it is rendered.
   */
  place?: "auto" | "bar" | "header";
  className?: string;
}) {
  const t = useSemiLocale();
  const bridge = useContext(ShellTitleContext);
  const host = useContext(SearchHostContext);
  const wide = useWideShell();
  const covered = useContext(CoveredContext);
  const panel = useContext(PanelSearchContext);
  const alone = !covered && (host === "bar" || host === "pending");
  // C-188: the search of a sub view (one content panel beside a SubNav) is on that panel's title row, not in the header
  const inTitle = Boolean(panel?.on && alone && place === "auto");
  // E3, F1: a wide AppShell layout draws the search of a list alone in the route header (the bridge's search holder)
  const wants = inTitle || Boolean(bridge && !covered && place !== "bar" && (place === "header" || alone));
  const searchEl = wants && wide && host !== "pending" ? (inTitle ? panel?.el : bridge?.searchEl) ?? null : null;
  const claimSearch = inTitle ? undefined : bridge?.claimSearch;
  useEffect(() => (searchEl && claimSearch ? claimSearch() : undefined), [searchEl, claimSearch]);
  // in a list panel the header has the page's actions: none beside the field
  const beside = host === "panel" && bridge ? undefined : actions;
  // the header's icon opens the field; it stays open while it has focus or holds a query
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
  const setHolds = inTitle ? panel?.setHolds : bridge?.setSearchHolds;
  const holds = Boolean(text);
  useEffect(() => {
    if (searchEl) setHolds?.(holds);
  }, [searchEl, setHolds, holds]);
  // the title row's holder stays for the next sub view: it forgets this search's query with it
  const leaveHolds = inTitle && searchEl ? panel?.setHolds : undefined;
  useEffect(() => (leaveHolds ? () => leaveHolds(false) : undefined), [leaveHolds]);
  const shown = open || (holds && !(inTitle ? panel?.compact : bridge?.searchCompact));
  const headRef = useRef<HTMLDivElement>(null);
  const backToIcon = useRef(false);
  const key = focusKey ?? (searchEl || host === "panel" ? "/" : undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // the pending send: held by the shared URL state, so a push (opening a row, a filter chip) sends it first onto the
  // current entry instead of it replacing the pushed one late (#128); the path it was typed on
  const pending = useRef<{ release: () => void; path: string } | null>(null);
  const sent = useRef(value);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current?.release();
    pending.current = null;
  };
  // the value changed from outside (back / forward, a "Xoá lọc" that also clears the query): show it
  useEffect(() => {
    if (value !== sent.current) {
      // a pending debounced send would overwrite what came from outside (Back / Forward restoring the URL)
      cancel();
      sent.current = value;
      setText(value);
    }
  }, [value]);
  // another route (a search in a layout, a Link clicked while typing): the text belongs to the page it was typed on
  useEffect(
    () =>
      subscribeUrl(() => {
        if (pending.current && pending.current.path !== window.location.pathname) cancel();
      }),
    [],
  );
  useEffect(() => cancel, []);
  // the same search kept mounted across a switch of sub view: nothing of the one left behind (open field, text not yet sent)
  const item = panel?.item;
  const itemOf = useRef(item);
  useEffect(() => {
    if (itemOf.current === item) return;
    itemOf.current = item;
    cancel();
    sent.current = value;
    setText(value);
    setOpen(false);
  });
  const emit = (next: string, now = false) => {
    cancel();
    const path = window.location.pathname;
    const send = () => {
      cancel();
      if (window.location.pathname !== path) return;
      sent.current = next;
      onChangeRef.current(next);
    };
    if (now || debounce <= 0) send();
    else {
      timer.current = setTimeout(send, debounce);
      pending.current = { release: holdPending(send), path };
    }
  };
  const headEl = useRef(searchEl);
  headEl.current = searchEl;
  useEffect(() => {
    if (!key) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== key || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const input = inputRef.current;
      if (input) {
        // a list hidden behind an open record has no search on screen
        if (!input.getClientRects().length) return;
        e.preventDefault();
        // a search scrolled out of its list panel comes back with the focus; the list must not move for it
        input.focus({ preventScroll: Boolean(input.closest("[data-search-hidden]")) });
      } else if (headEl.current) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [key]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (backToIcon.current) headRef.current?.querySelector("button")?.focus();
    backToIcon.current = false;
  }, [open]);
  const [sheet, setSheet] = useState(false);
  const own = config && "filters" in config ? config : undefined;
  const custom = config && !("filters" in config) ? config : undefined;
  const changed = (d: SortDef | ViewDef | undefined) => Number(Boolean(d && d.options[0] && d.value !== d.options[0].value));
  const badge = own ? own.filters.filter((f) => f.selected.length > 0).length + changed(own.sort) + changed(own.views) : custom?.badge;
  const expanded = own ? sheet : (custom?.open ?? false);
  const hint = shortcut ?? key;
  const clear = () => {
    setText("");
    emit("", true);
    inputRef.current?.focus();
  };
  // outline-offset-0 is deliberate (the one capsule that does not use offset 2): the focus outline of the pill frame sits ON its
  // border, like every field frame (data-field-frame), instead of floating 2px outside it. DESIGN_SYSTEM, capsule rule.
  const pill = (
    <div data-semi="SearchPill" data-field-frame="" data-query={holds ? "" : undefined} data-bar-search={beside || searchEl ? undefined : ""} data-search-up={wants && !beside && !searchEl ? "" : undefined} className={cn("flex items-center gap-2 h-11 semi-touch:min-h-(--semi-touch-target) ps-4 pe-1.5 rounded-full bg-field border border-field-line focus-within:border-field-line-focus focus-within:bg-field-focus has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-0 has-[input:focus-visible]:outline-focus transition-colors", searchEl && "!h-9 w-full", className)}>
      <Icon name="search" size="sm" className="[--semi-icon-unset:18px] text-muted shrink-0" />
      <input
        ref={inputRef}
        type="search"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          emit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && text) {
            e.preventDefault(); // clears the search, not a Modal around it
            e.stopPropagation();
            clear();
          } else if (e.key === "Enter") emit(text, true);
          // in the header an empty field's Escape closes it, back to its icon
          else if (e.key === "Escape" && searchEl) {
            backToIcon.current = true;
            inputRef.current?.blur();
          }
        }}
        placeholder={placeholder ?? label}
        aria-label={label}
        enterKeyHint="search"
        className="flex-1 min-w-0 h-full bg-transparent outline-none text-ui max-sm:text-input semi-touch:text-input text-strong placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button
          type="button"
          onClick={clear}
          aria-label={t.clearSearch}
          title={t.clearSearch}
          className="w-control h-control semi-touch:relative semi-touch:before:absolute semi-touch:before:top-1/2 semi-touch:before:left-1/2 semi-touch:before:size-(--semi-touch-target) semi-touch:before:-translate-1/2 shrink-0 rounded-full flex items-center justify-center text-muted hover:text-strong hover:bg-tint-hover active:bg-tint-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid"
        >
          <Icon name="close" size="sm" className="icon-unset-4" />
        </button>
      ) : (
        hint && (
          <kbd aria-hidden className="max-sm:hidden inline-flex h-6 min-w-6 px-1.5 mr-1.5 items-center justify-center rounded-chip border border-line text-chrome font-medium text-body font-sans">
            {hint}
          </kbd>
        )
      )}
      {config && (
        <Button
          variant="ghost"
          size="md"
          shape="round"
          iconOnly
          icon="sliders"
          badge={badge}
          aria-label={custom?.label ?? t.filtersAndSort(badge ?? 0)}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          data-pill-config=""
          onClick={custom ? custom.onClick : () => setSheet(true)}
          // a 36px circle inside the 42px of the pill (the 1px border and 3px around it); the touch size is an invisible area
          // (HIT_AREA), not the drawn size, so the button never grows out of the pill (#355)
          className={cn("!size-9 !min-h-0 !min-w-0 pointer-coarse:max-sm:!min-h-0 pointer-coarse:max-sm:!min-w-0 semi-touch:!min-h-0 semi-touch:!min-w-0 [&>svg]:icon-unset-5 shrink-0 sm:hidden", HIT_AREA)}
        />
      )}
      {trailing && (searchEl ? <span className="hidden group-focus-within/search:contents group-data-[open]/search:contents">{trailing}</span> : trailing)}
      {own && <FilterSheet {...own} open={sheet} onClose={() => setSheet(false)} />}
    </div>
  );
  if (searchEl) {
    // the header's holder is the icon button (160px while it holds a query); the field is an overlay on its right edge that
    // grows leftwards on focus (styles/base-global.css [data-route-search-pill]): nothing beside it moves
    return createPortal(
      <div
        ref={headRef}
        {...{ [inTitle ? "data-panel-search-pill" : "data-route-search-pill"]: "" }}
        data-open={open ? "" : undefined}
        className="group/search"
        onFocus={(e) => {
          if (e.target instanceof HTMLInputElement) setOpen(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        {shown ? (
          pill
        ) : (
          <Tooltip content={label}>
            <Button variant={holds ? "subtle" : "ghost"} iconOnly icon="search" aria-label={label} aria-expanded={false} onClick={() => setOpen(true)} />
          </Tooltip>
        )}
      </div>,
      searchEl,
    );
  }
  if (!beside) return pill;
  return (
    <div data-bar-search="" data-search-up={wants ? "" : undefined} className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{pill}</div>
      {beside}
    </div>
  );
}
