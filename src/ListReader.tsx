"use client";

// 1.0 list + reader layout and general reader header (#149, #118, owner decision 2026-11-23):
// - List card + reader card, each its own scroller (`overflow-y-auto overscroll-contain`), filling the content
//   column's remaining height on a fixed screen (`AppShell page="fixed"` and `<Page fixed>` together, a pair; zero hand-tuned calc in apps).
// - Open item lives in the URL (`useDetailParam` → `?open=`, Back closes); `recordTitle` tells the shell a record is open via
//   `useRecordOpen(recordTitle)` (not a crumb).
// - When the layout is narrower than list + 16px + a 360px reader (a container query on the layout, #188), the reader
//   replaces the list with a Back button (`ReaderHeader` reads `onClose` from context).
// - Reader header (general pattern for mail, tickets, chat): one row, wrapping title on the left (at least 70% of the
//   row, clamped to 3 lines), [•••] menu then one main action on the right, top-aligned, identical button height
//   (`h-control`), sticky while the body scrolls; every other action goes into •••. When the actions do not fit beside
//   a 70% title (a narrow pane), they move to a row under the title (#188).
import React, { createContext, useContext, useEffect, useId, useLayoutEffect, useRef } from "react";
import { Button } from "./Button";
import { EmptyState } from "./Feedback";
import type { IconName } from "./Icon";
import { Menu, type MenuItem } from "./Overlay";
import { useRecordOpen } from "./RouteHeader";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { useSemiLocale } from "./locale";
import { BarLines, usePhone, useScrolledPast, useShownText } from "./phoneHeader";
import { PaneToggle, usePaneHide, visibleToggle } from "./paneHide";
import type { PaneHideOptions } from "./paneHideOptions";
import { CARD } from "../styles/surfaces";
import { cn, TOUCH_ROW } from "../styles/utils";
import { scrollFade } from "./scrollFade";
import { flows } from "./stickyBar";
import { OneLineRows, ReaderKey } from "./readerContext";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { useScreenSwap } from "./pushScreen";

// The width (container query on the layout, not the viewport) from which list and reader sit side by side: the list
// width + the 16px gap + a 360px reader (#188). Below it the reader replaces the list (with ReaderHeader's Back).
type ReaderContextValue = { onClose?: () => void; backHidden?: string; openKey?: string | null; paneToggle?: React.ReactNode };
const ReaderContext = createContext<ReaderContextValue>({});

/** The single main action on the right of `ReaderHeader`, beside the `•••` menu. */
export interface ReaderMainAction {
  label: string;
  icon?: IconName;
  onClick: () => void;
  /** Button variant (default `"inverse"`). */
  variant?: "inverse" | "primary" | "brand" | "subtle" | "surface";
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Sticky one-row header of a reader pane (general pattern for mail, tickets, chat; owner decision 2026-11-23):
 * - Left: Back button while the reader replaces the list (wired automatically from `ListReaderLayout`'s `onClose`;
 *   below `lg` with your own `onBack`) + wrapping `title` (at least 70% of the row; clamped to 3 lines, the full text
 *   in the native tooltip when it is a string) and optional muted `meta` line underneath.
 * - Right: `[•••]` `Menu` (all secondary / overflow actions) then one main `action`, top-aligned (`items-start`),
 *   both buttons at identical `md` (`h-control`) height. In a narrow pane, where they do not fit beside a 70% title,
 *   they move to their own row under the title, on the right (#188).
 * - Stays sticky (`sticky top-0 z-sticky bg-app`) while the reader body scrolls underneath.
 * - On a phone (below md) the sticky header is one row, Back, then `•••` and the main action at the top right; `title`
 *   and `meta` are under it, the title large, and scroll with the body. Once they have scrolled away the header shows them
 *   between Back and the actions, one line each. For a conversation with a customer pass their name as `title`: it is
 *   the large title at the top of the thread.
 */
export function ReaderHeader({
  title,
  state,
  meta,
  action,
  moreActions,
  moreLabel,
  onBack,
  backLabel,
  headingLevel = 2,
  className,
}: {
  /**
   * Subject or record title (a thread: the customer's name) on the left; wraps, at most 3 lines (a string also shows in
   * full as the native tooltip; a cut title gets a toggle that shows it whole, #196). Below md: large and whole, under
   * the header's row.
   */
  title: React.ReactNode;
  /**
   * The record's state (a ticket, an order): its icon beside the title, also in the header once scrolled past. Give the
   * state row in the body (a `Badge`) the same tone, icon and word.
   */
  state?: RecordState;
  /** Optional quiet meta line directly under the title (sender and time, channel, ticket id). */
  meta?: React.ReactNode;
  /** The one main action on the right (e.g. Trả lời / Reply), or a custom button element at `size="md"`. */
  action?: ReaderMainAction | React.ReactNode;
  /** Every other reader action (Chuyển tiếp, Lưu trữ, Đóng ticket, Xoá…) goes into this `•••` Menu. */
  moreActions?: MenuItem[];
  /** Accessible name of the `•••` menu (default locale `moreActions`). */
  moreLabel?: string;
  /** Back handler (defaults to the enclosing `ListReaderLayout`'s `onClose`). Inside a `ListReaderLayout` the button shows while the reader replaces the list; outside one, below `lg`. */
  onBack?: () => void;
  /** Accessible name of the phone Back button (default locale `backToList`). */
  backLabel?: string;
  /** Heading level for the reader title (default 2: the page `h1` sits above). */
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const t = useSemiLocale();
  const ctx = useContext(ReaderContext);
  const handleBack = onBack ?? ctx.onClose;
  // inside a ListReaderLayout the Back button follows the layout's split (also with an app's own onBack: at 1024 with
  // a rail + SubNav the list is hidden while the viewport is lg); outside one, below lg
  const backHidden = ctx.backHidden ?? "lg:hidden";
  const H = `h${headingLevel}` as const;
  const titleId = useId();
  // a title cut at 3 lines gets a toggle that shows it in full (touch screens never show the native tooltip, #196)
  // keyed on the open item (or a string title), so a re-render with a JSX title does not collapse it
  const clamp = useClampToggle<HTMLHeadingElement>(ctx.openKey ?? (typeof title === "string" ? title : null));
  // below md: the actions' row is the sticky header, the title is large under it and copied into it once scrolled away
  const phone = usePhone();
  const barRef = useRef<HTMLElement>(null);
  const largeRef = useRef<HTMLHeadingElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const past = useScrolledPast(barRef, largeRef, phone);
  const headText = useShownText(largeRef);
  const metaText = useShownText(metaRef);

  const isMainAction = (a: unknown): a is ReaderMainAction =>
    Boolean(a) && typeof a === "object" && !React.isValidElement(a) && typeof (a as ReaderMainAction).label === "string";

  const back = handleBack && (
    <Button
      variant="ghost"
      size="md"
      iconOnly
      icon="back"
      aria-label={backLabel ?? t.backToList}
      onClick={handleBack}
      className={cn(backHidden, "-ml-1.5")}
    />
  );
  const actions = (moreActions?.length || action) ? (
        <div data-reader-actions="" className={cn("shrink-0 ml-auto flex items-center gap-2", TOUCH_ROW)}>
          {moreActions && moreActions.length > 0 && (
            <Menu
              label={moreLabel ?? t.moreActions}
              items={moreActions}
              trigger={
                <Button variant="subtle" size="md" iconOnly icon="more" aria-label={moreLabel ?? t.moreActions} />
              }
            />
          )}
          {action
            ? isMainAction(action)
              ? (
                <Button
                  variant={action.variant ?? "inverse"}
                  size="md"
                  icon={action.icon}
                  disabled={action.disabled}
                  loading={action.loading}
                  onClick={action.onClick}
                >
                  {action.label}
                </Button>
              )
              : action
            : null}
        </div>
  ) : null;

  // one slot for both: a slot of its own would change the ids (useId) of every header without a toggle. A fragment
  // either way, Back first in it: the button stays mounted when the toggle comes or goes.
  const leading = ctx.paneToggle ? (
    <>
      {back}
      {ctx.paneToggle}
    </>
  ) : (
    <>{back}</>
  );

  if (phone)
    return (
      <>
        <header
          ref={barRef}
          data-semi="ReaderHeader"
          data-reader-header=""
          className={cn("sticky top-0 z-sticky shrink-0 bg-app border-b px-3 min-h-14 py-1 flex flex-wrap items-center gap-2 min-w-0", past ? "border-divider" : "border-transparent", className)}
        >
          {leading}
          <BarLines title={headText} state={state} sub={metaText} on={past} className="flex-1 basis-0" />
          {actions}
        </header>
        <div data-reader-title="" className="shrink-0 px-4 pt-1 wrap-anywhere">
          <div className="flex items-start gap-2 min-w-0">
            <H ref={largeRef} id={titleId} tabIndex={-1} data-reader-focus="" className="min-w-0 text-tab-xl font-normal text-strong outline-none">
              {title}
            </H>
            {state && <StateMark state={state} className="text-tab-xl" />}
          </div>
          {meta && <div ref={metaRef} className="mt-1 text-ui text-muted">{meta}</div>}
        </div>
      </>
    );

  return (
    <header data-semi="ReaderHeader"
      data-reader-header=""
      className={cn(
        "sticky top-0 z-sticky shrink-0 bg-app border-b border-divider px-4 sm:px-5 py-3 flex flex-wrap items-start gap-x-3 gap-y-2 min-w-0",
        className,
      )}
    >
      {leading}
      {/* flex-wrap + a minimum of 70% of the row for the heading itself plus 28px for its expand toggle (#196): the
          title keeps most of the row and the actions wrap under it when they do not fit */}
      <div data-reader-title="" className="min-w-[calc(70%+1.75rem)] flex-1 pt-1">
        <div className="flex items-end gap-1 min-w-0">
          {/* tabIndex -1: ListReaderLayout moves focus here when the reader replaces the focused list row */}
          <H
            tabIndex={-1}
            className={cn(!state && "flex-1", "min-w-0 text-lead font-semibold text-strong break-words outline-none", !clamp.expanded && "line-clamp-3 semi-marks")}
            ref={clamp.ref}
            id={titleId}
            data-reader-focus=""
            title={typeof title === "string" ? title : undefined}
          >
            {title}
          </H>
          {state && <StateMark state={state} size="sm" className="self-start text-lead ml-1" />}
          {clamp.cut && <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={titleId} />}
        </div>
        {meta && <div className="text-chrome text-muted mt-0.5">{meta}</div>}
      </div>
      {actions}
    </header>
  );
}

// Side by side from list + 16px gap + 360px reader (container query on the layout's own width, #188); literal classes
// for Tailwind. `hide`: the pane not shown while single; `back`: hides ReaderHeader's Back while side by side; `toggle`:
// shows the list's toggle only while side by side (#250).
const SPLIT = {
  sm: {
    grid: "@min-[41.5rem]/reader-layout:grid-cols-[18rem_minmax(0,1fr)]",
    hide: "@max-[41.5rem]/reader-layout:hidden",
    back: "@min-[41.5rem]/reader-layout:hidden",
    toggle: "hidden @min-[41.5rem]/reader-layout:flex",
  },
  md: {
    grid: "@min-[45.5rem]/reader-layout:grid-cols-[22rem_minmax(0,1fr)]",
    hide: "@max-[45.5rem]/reader-layout:hidden",
    back: "@min-[45.5rem]/reader-layout:hidden",
    toggle: "hidden @min-[45.5rem]/reader-layout:flex",
  },
  lg: {
    grid: "@min-[48.5rem]/reader-layout:grid-cols-[25rem_minmax(0,1fr)]",
    hide: "@max-[48.5rem]/reader-layout:hidden",
    back: "@min-[48.5rem]/reader-layout:hidden",
    toggle: "hidden @min-[48.5rem]/reader-layout:flex",
  },
} as const;

/**
 * List + reader layout (#149, #118): a list card on the left and a reader card on the right, each its own independent
 * scroll container (`overflow-y-auto overscroll-contain`), filling the remaining height of a fixed screen (`AppShell page="fixed"`
 * and `<Page fixed>` together, a pair; a layout shared by routes that scroll differently passes `page` per route) with zero hand-tuned `calc()`. Drive `open` and `onClose` from `useDetailParam()` (`?open=`, Back
 * closes); `recordTitle` tells the shell a record is open (the phone's record screen); it is not a breadcrumb: the trail never
 * names a record opened in a reader (`useRecordCrumb` is for a record that is a route of its own).
 * When the layout itself is narrower than the list + 16px + a 360px reader (a container query, not the viewport: a rail,
 * a sub-nav or a side panel all count), opening an item swaps the reader in place of the list (with `ReaderHeader`'s
 * Back button), so the reader never drops below 360px (#188). As a direct child of a `Page` body it then also takes the
 * page's header (title, actions, search, filters) off the screen, until Back. On a phone the record is then a screen of
 * its own: edge to edge down to the tab bar, without the card.
 * Pick nothing for the person: `open` comes from the URL (`useDetailParam`), never a preselected first item, which would
 * open a phone straight on the reader; side by side the reader shows `empty`.
 * From 768px a `StickyContextBar` of the page (its `SearchPill`, filters and sort) is drawn at the top of the list panel,
 * since the reader beside it would make a search in the header ambiguous; the page writes nothing for it. A list hidden by
 * an open record takes it along.
 * On a phone (below 664px) a fixed page with this layout scrolls as one, under `AppShell`: the title scrolls away, a
 * `StickyContextBar` in `toolbar` sticks at the top and the rows run down to the tab bar. Nothing to write for it.
 * Under a `StickyContextBar` (a scrolling page) the layout stays in the page's one scroller: the list flows in it and,
 * side by side, the reader sticks (under a bar over the layout; at the top when the bar is in the list panel) and scrolls on
 * its own, so the bar sticks natively. On a fixed page (here: the card stays and
 * the list pane scrolls) the bar is stuck while the list is scrolled, at every width from 664px; nothing to write.
 * The panel sticks the moment the bar sticks and always ends at the bottom of the view, before and after (its room is a scroll-driven
 * animation from where it sits to the bottom of the view).
 */
export function ListReaderLayout({
  list,
  reader,
  open,
  openKey,
  onClose,
  recordTitle,
  empty,
  listWidth = "md",
  hideList,
  listLabel,
  readerLabel,
  className,
  gridClassName,
}: {
  /** List items (e.g. `Item` rows with `selected={openId === id}`). Scrolls inside the list card. */
  list: React.ReactNode;
  /** The open record (`<ReaderHeader … />` + body). Shown when `open` is true. */
  reader: React.ReactNode;
  /** True while an item is open (`openId !== null` from `useDetailParam()`). Never preselect an item: see above. */
  open: boolean;
  /** Identifier of the open item (resets reader scroll to top when switching items). */
  openKey?: string | null;
  /** Close handler (`useDetailParam().close`, wired to `ReaderHeader`'s Back button while the reader replaces the list). */
  onClose?: () => void;
  /** The open record's name, while `open` is true: the shell knows a record is on screen (a phone's record screen has its own header). It is not a breadcrumb. */
  recordTitle?: string | null;
  /** Empty state shown in the reader card, while list and reader sit side by side, when no item is open. */
  empty?: React.ReactNode;
  /** Width of the list card side by side: `"sm"` 288px, `"md"` 352px (default), `"lg"` 400px. Side by side from 664 / 728 / 776px of layout width. */
  listWidth?: "sm" | "md" | "lg";
  /**
   * Lets people hide the list while it sits beside an open record (1.5.0+): a toggle at the start of the reader (in
   * `ReaderHeader`, or in a row of its own without one) and Alt / ⌥ + `\`. The toggle brings the list back; with nothing
   * open the list always shows, and the next opening hides it again. While the reader replaces the list (narrow) there
   * is no toggle. Pass options to start hidden, to remember the choice or to turn the shortcut off.
   * @default false
   */
  hideList?: boolean | PaneHideOptions;
  /** Accessible name of the list region (default locale `listLabel`). */
  listLabel?: string;
  /** Accessible name of the reader region (default locale `readerLabel`). */
  readerLabel?: string;
  /** Classes of the outer element (`data-list-reader`, the container the split is measured on): size and placement. */
  className?: string;
  /** Classes of the inner grid that holds the two panes (gap, columns). Before 1.1 `className` landed here. */
  gridClassName?: string;
}) {
  const t = useSemiLocale();
  const readerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  /** The row that opened the reader (or was focused last), to give focus back when the list returns. */
  const lastRow = useRef<HTMLElement | null>(null);
  /** The person has been in the list: an opening comes from there (Safari does not focus a clicked button). */
  const listTouched = useRef(false);
  const pane = usePaneHide("list", hideList, listRef);
  // A phone's fixed page scrolls as one, in the shell's card (styles/base-global.css): a record starts at its top, and the
  // list comes back where it was. Before the focus effect below, so the row it focuses is already in view.
  const rootRef = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  // a phone's list ↔ record switch is iOS's push / pop (pushScreen.ts): the screen that holds both
  useScreenSwap(open, () => rootRef.current?.closest<HTMLElement>("[data-page-column]") ?? null);
  const scrolledFor = useRef(open);
  const flowCard = () => (flows() && rootRef.current?.closest("[data-page-fixed]") ? rootRef.current.closest<HTMLElement>("[data-shell-card]") : null);
  useEffect(() => {
    const root = rootRef.current;
    const card = root?.closest<HTMLElement>("[data-shell-card]");
    if (!root || !card) return;
    const keep = () => {
      if (!root.hasAttribute("data-reader-open") && flowCard()) listScroll.current = card.scrollTop;
    };
    keep();
    card.addEventListener("scroll", keep, { passive: true });
    return () => card.removeEventListener("scroll", keep);
  }, []);
  useLayoutEffect(() => {
    if (scrolledFor.current === open) return;
    scrolledFor.current = open;
    const card = flowCard();
    if (card) card.scrollTop = open ? 0 : listScroll.current;
  }, [open]);
  useEffect(() => { scrollFade(listRef.current); scrollFade(readerRef.current); });
  // nothing open: the list always shows (an empty reader alone would be a dead end)
  const listHidden = pane.hidden && open;
  useEffect(() => {
    const el = pane.enabled ? listRef.current : null;
    const onClick = () => {
      listTouched.current = true;
    };
    // before the row's own handler, which may open the record at once
    el?.addEventListener("click", onClick, true);
    return () => el?.removeEventListener("click", onClick, true);
  }, [pane.enabled]);
  useRecordOpen(open ? recordTitle : null);

  useEffect(() => {
    // a thread opens at its newest message (MessageThread)
    if (open && !readerRef.current?.querySelector("[data-message-thread]")) readerRef.current?.scrollTo?.({ top: 0 });
  }, [open, openKey]);

  // remember the open row while it is marked (Item: aria-current="true")
  useEffect(() => {
    if (!open) return;
    const row = listRef.current?.querySelector<HTMLElement>('[aria-current="true"], [aria-selected="true"]');
    if (row) lastRow.current = row;
  }, [open, openKey]);

  // One pane replacing the other (narrow layout) hides the focused element: move focus to what took its place, so it
  // never drops to <body>. Side by side nothing moves.
  const wasOpen = useRef(open);
  const wasListHidden = useRef(listHidden);
  useLayoutEffect(() => {
    const listWasHidden = wasListHidden.current;
    wasListHidden.current = listHidden;
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    const active = document.activeElement as HTMLElement | null;
    const lost = (pane: HTMLElement | null) =>
      !active || active === document.body || !active.isConnected || Boolean(pane?.contains(active));
    const hidden = (el: HTMLElement | null) => !!el && el.getClientRects().length === 0;
    // a hard load of ?open= with a remembered hidden list: nothing was in the list, so the focus stays where it is, as
    // without the choice (narrow, the reader takes the focus as without hideList)
    const onLoad = listHidden && !listTouched.current && Boolean(visibleToggle("list", listRef.current));
    if (open && !onLoad && hidden(listRef.current) && lost(listRef.current)) {
      const pane = readerRef.current;
      const target = pane?.querySelector<HTMLElement>("[data-reader-focus]") ?? pane;
      if (target === pane && pane && !pane.hasAttribute("tabindex")) pane.tabIndex = -1;
      target?.focus({ preventScroll: true });
    } else if (!open && (listWasHidden || hidden(readerRef.current)) && lost(readerRef.current)) {
      const list = listRef.current;
      const row =
        (lastRow.current?.isConnected && list?.contains(lastRow.current) ? lastRow.current : null) ??
        Array.from(list?.querySelectorAll<HTMLElement>('[aria-current="true"], [aria-selected="true"], a[href], button:not([disabled]), [tabindex="0"]') ?? []).find(
          // a row, not the search and filters at the panel's top
          (el) => !el.closest("[data-list-search-slot]"),
        );
      row?.focus();
    }
  }, [open, listHidden]);

  const split = SPLIT[listWidth];
  const paneToggle = pane.enabled && open ? <PaneToggle kind="list" pane={pane} className={cn(split.toggle, "shrink-0 -ml-1.5")} /> : undefined;
  const readerNode = (
    <ReaderKey.Provider key="reader" value={openKey}>
      {reader}
    </ReaderKey.Provider>
  );
  return (
    <ReaderContext.Provider value={{ onClose, backHidden: split.back, openKey, paneToggle }}>
      {/* the container: its width (not the viewport) decides side by side or one pane */}
      <div ref={rootRef} data-semi="ListReaderLayout" data-list-reader="" data-panels="" data-list-width={listWidth} data-reader-open={open ? "" : undefined} className={cn("@container/reader-layout flex-1 min-h-0 min-w-0 flex flex-col", className)}>
        <div className={cn("flex-1 min-h-0 min-w-0 grid grid-cols-1 gap-group", split.grid, gridClassName)}>
          <section
            ref={pane.ref}
            id={pane.id}
            onFocus={(e) => {
              if (e.target === e.currentTarget) return;
              lastRow.current = e.target as HTMLElement;
              listTouched.current = true;
            }}
            aria-label={listLabel ?? t.listLabel}
            data-reader-list=""
            // the page's search and filter rows are drawn at the top of this panel (StickyContextBar)
            data-list-panel=""
            className={cn(
              CARD,
              "min-h-0 flex flex-col overflow-y-auto overscroll-contain divide-y divide-divider",
              open && split.hide,
              listHidden && "!hidden",
            )}
          >
            <OneLineRows.Provider value>{list}</OneLineRows.Provider>
          </section>
          <section
            ref={readerRef}
            aria-label={readerLabel ?? t.readerLabel}
            data-reader-pane=""
            className={cn(
              CARD,
              "min-h-0 flex flex-col overflow-y-auto overscroll-contain [--semi-app:var(--semi-card)]",
              !open && split.hide,
              pane.enabled && "group/reader-pane",
              listHidden && "col-span-full", // also with an app's own columns (gridClassName)
            )}
          >
            {open ? (
              // the reader keeps its key with and without the toggle's row: it stays mounted when hideList changes
              paneToggle ? (
                [
                  // a reader without ReaderHeader: the toggle gets a row of its own
                  <div key="toggle" className={cn(split.toggle, "sticky top-0 z-sticky shrink-0 bg-app px-4 py-2 group-has-[[data-reader-header]]/reader-pane:!hidden")}>
                    {paneToggle}
                  </div>,
                  readerNode,
                ]
              ) : (
                readerNode
              )
            ) : (
              <div data-reader-empty="" className="flex-1 flex items-center justify-center p-6">
                {empty ?? <EmptyState icon="mail" title={t.readerEmpty} className="!border-0" />}
              </div>
            )}
          </section>
        </div>
      </div>
    </ReaderContext.Provider>
  );
}
