"use client";

// Search and filters (#99, C-032 L2 + L17; 1.0 #150): the sticky context bar of a list page (position: sticky,
// focus-pin in 250ms ease-out, pinned BarActions slot) and its wide pill search.
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Menu, Tooltip } from "./Overlay";
import { useSemiLocale } from "./locale";
import { FilterSheet } from "./FilterSheet";
import type { FilterDef } from "./filterParams";
import { OneRowBarContext } from "./oneRowBar";
import { ShellTitleContext, useWideShell } from "./shellTitle";
import { useStickyBar } from "./stickyBar";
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

/** Tells a `SearchPill` it is in a list page's bar: on a wide AppShell layout it is drawn in the route header (E3). */
const SearchHostContext = createContext(false);

/**
 * The search and filter bar of a list page, pinned to the top of the scrolling content while the rows scroll under it.
 *
 * Sticky behaviour (#150, round 114b B2): native, nothing else.
 * - `position: sticky` in the page's one scroller, a `ListReaderLayout` under it included (its list flows in the page,
 *   its reader sticks beside it): the browser sticks and scrolls it on every input. Semi never writes the scroll position,
 *   never snaps the page (no pin on focus, no hold after new results, no page-height floor) and has no wheel listener. A
 *   reader beside a list scrolls on its own and never changes the sticky state.
 * - `data-stuck` on the bar while it is held at the top (the shadow, the compact `BarActions`), read from its position.
 * - On a `Page fixed` (the card stays, a pane scrolls: a mail or ticket screen) the bar is stuck while that pane (the list of a
 *   `ListReaderLayout`) is scrolled, at every width from 664px; nothing to write.
 * - Filter, sort and search changes touch nothing: the page keeps its scroll position (the browser's), and a result list
 *   shorter than the view just ends sooner.
 * - Wide layouts under AppShell (768px and up): the bar holds only the filter and sort rows; the `SearchPill` in it is drawn in the
 *   route header (E3, below). Without AppShell, or below 768px, the search is the bar's first row as before.
 * - From 1024px without a header search: the filter slot sits beside the search while all of it shows (#380, #429), else under it.
 * - Exposes `data-stuck` (and `data-stuck-pane` on a fixed page) and `data-searching` (the search field has focus) on the
 *   bar, `data-sticky-host` on the scroller and `--semi-sticky-head` (the bar's height, where a `DataTable` header sticks)
 *   on it, clearing them on unmount.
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
  useStickyBar(barRef, pin);
  useStickyRow(barRef, pin);
  // STICKY_TOOLBAR has py-2.5 (10px bottom padding) + -my-2.5; mb-1.5 (6px) leaves 16px from the filter row to the list.
  return (
    <div data-semi="StickyContextBar"
      ref={barRef}
      data-sticky-bar=""
      role={label ? "search" : undefined}
      aria-label={label}
      className={cn(STICKY_TOOLBAR, "shrink-0 flex flex-col gap-2 mb-1.5", SAME_ROW, className)}
    >
      <StuckBack />
      <SearchHostContext.Provider value>
        <OneRowBarContext.Provider value>{children}</OneRowBarContext.Provider>
      </SearchHostContext.Provider>
    </div>
  );
}

/**
 * The search of a list page: one per page, it feeds the list (or DataTable). **On a wide AppShell layout (768px and up) a
 * `SearchPill` in a `StickyContextBar` is drawn in the route header, at its right end** (the page does nothing): 160px, the
 * page's actions to its left; focus (or the `focusKey`) grows it to 320px leftwards over what is beside it, with a short
 * motion and no relayout (an overlay; none under reduced motion), Escape on an empty field or leaving it shrinks it. The header
 * folds the page's actions into ⋯ before the search shrinks, and turns it into an icon button that opens it when even that
 * leaves the title less than its room. The bar then holds only the filter and sort rows. `actions` (BarActions) is not drawn
 * there (the header has the page's actions). Below 768px, in a frame without AppShell's header, or with `place="bar"` it
 * stays the bar's first row. Typing calls `onChange` after
 * `debounce` ms; the clear button and Escape clear at once. A history push of useFilterParams / useDetailParam /
 * openDetail during the debounce sends the pending text first, so the query stays on the entry it was typed on. `focusKey` ("/") focuses it from anywhere on the page
 * (not while typing in another field).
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
  /** A key that focuses the field from anywhere on the page, e.g. "/". Shown as a key cap while the field is empty. */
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
   * Where a wide AppShell layout draws it. `"auto"` (default): a pill in a `StickyContextBar` goes to the route header (see above);
   * `"bar"`: it stays where it is rendered; `"header"`: the route header also for a pill outside a `StickyContextBar`
   * (e.g. a `Page` `toolbar` of your own). Below 768px it is always where it is rendered.
   */
  place?: "auto" | "bar" | "header";
  className?: string;
}) {
  const t = useSemiLocale();
  const bridge = useContext(ShellTitleContext);
  const inBar = useContext(SearchHostContext);
  const wide = useWideShell();
  // E3: a wide AppShell layout draws the page's search in the route header (the bridge's search holder)
  const wants = Boolean(bridge && place !== "bar" && (place === "header" || inBar));
  const searchEl = wants && wide ? bridge?.searchEl ?? null : null;
  const compact = Boolean(searchEl && bridge?.searchCompact);
  const claimSearch = bridge?.claimSearch;
  useEffect(() => (searchEl && claimSearch ? claimSearch() : undefined), [searchEl, claimSearch]);
  // the icon button of a header with no room for the pill opens it, as long as it has focus
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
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
  useEffect(() => {
    if (!focusKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== focusKey || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      if (compactRef.current) setOpen(true);
      else inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focusKey]);
  const compactRef = useRef(compact);
  compactRef.current = compact;
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!compact) setOpen(false);
  }, [compact]);
  const [sheet, setSheet] = useState(false);
  const own = config && "filters" in config ? config : undefined;
  const custom = config && !("filters" in config) ? config : undefined;
  const changed = (d: SortDef | ViewDef | undefined) => Number(Boolean(d && d.options[0] && d.value !== d.options[0].value));
  const badge = own ? own.filters.filter((f) => f.selected.length > 0).length + changed(own.sort) + changed(own.views) : custom?.badge;
  const expanded = own ? sheet : (custom?.open ?? false);
  const hint = shortcut ?? focusKey;
  const clear = () => {
    setText("");
    emit("", true);
    inputRef.current?.focus();
  };
  // outline-offset-0 is deliberate (the one capsule that does not use offset 2): the focus outline of the pill frame sits ON its
  // border, like every field frame (data-field-frame), instead of floating 2px outside it. DESIGN_SYSTEM, capsule rule.
  const pill = (
    <div data-semi="SearchPill" data-field-frame="" data-bar-search={actions || searchEl ? undefined : ""} data-search-up={wants && !actions && !searchEl ? "" : undefined} className={cn("flex items-center gap-2 semi-touch:min-h-(--semi-touch-target) ps-4 pe-1.5 rounded-full bg-field border border-field-line focus-within:border-field-line-focus focus-within:bg-field-focus has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-0 has-[input:focus-visible]:outline-focus transition-colors", searchEl ? "h-9 w-full" : "h-11", className)}>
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
          // in the header an empty field's Escape lets go of it: the pill shrinks back
          else if (e.key === "Escape" && searchEl) inputRef.current?.blur();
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
    // the header's holder is 160px (or the 32px icon button); the pill is an overlay on its right edge that grows leftwards on focus
    // (styles/base-global.css [data-route-search-pill]): nothing beside it moves
    return createPortal(
      <div
        data-route-search-pill=""
        data-open={compact ? (open ? "" : undefined) : undefined}
        className="group/search"
        onBlur={(e) => {
          if (compact && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        {compact && !open ? (
          <Tooltip content={label}>
            <Button variant={text ? "subtle" : "ghost"} iconOnly icon="search" aria-label={label} aria-haspopup="true" aria-expanded={false} onClick={() => setOpen(true)} />
          </Tooltip>
        ) : (
          pill
        )}
      </div>,
      searchEl,
    );
  }
  if (!actions) return pill;
  return (
    <div data-bar-search="" data-search-up={wants ? "" : undefined} className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{pill}</div>
      {actions}
    </div>
  );
}
