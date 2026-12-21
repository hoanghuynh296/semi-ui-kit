"use client";

// An item of a list opens over the list (L9) instead of on its own page: its own URL (`?open=<id>`), ‹ › (and ← →)
// through the current result set with "n / N", close / Esc / Back returns to the list at the same scroll position
// (the list never unmounts). `actions` (the main one + ⋯) top the side column from 1024px and are a bar pinned at the bottom
// below it, so the main one is always on screen; `side` holds the facts. Existing detail routes stay as deep-link
// targets. From md the header is a fixed 56px row: at rest the whole title is on it (the content's first block, drawn up
// into it, rowTitle.ts), once scrolled the row holds it on one line (C-180). On a phone (below md) it is a screen: edge to
// edge, the header holds ‹, ⋯ and the main action (top right), the title and subtitle are large on top of the body and
// show in the header once scrolled away, and ‹ › are a floating pill at the bottom.
import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, createContext, useContext } from "react";
import { pushTabScreen } from "./tabRetap";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { useDialog, useScrollLock } from "./a11y";
import { afterLayers } from "./historyLayer";
import { inertBehind } from "./inertBehind";
import { LargeTitleStore, useLargeTitle, useLargeTitleBar } from "./largeTitle";
import { BarLines, phoneOrder, usePhone, useScrolledPast, useShownText } from "./phoneHeader";
import { scrolledUnder, useTitleSlot } from "./rowTitle";
import { currentSearch, isStep, patchSearch, popEntry, recordParams, RECORD_STEP, SUB_PARAM, subscribeUrl, viewParams } from "./urlState";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";
import { scrollFade } from "./scrollFade";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { useOverlayPush } from "./pushScreen";

/** What useDetailParam returns: the open id and the ways to change it (all write the URL). */
export interface DetailParamState {
  /** The id in the URL (`?open=`), or null when nothing is open (also during the server render and hydration). */
  openId: string | null;
  /** Open an item: a new history entry, so Back closes it. */
  open: (id: string) => void;
  /** Move to another item (‹ ›): replaces the entry, so Back still goes to the list. */
  show: (id: string) => void;
  /** Close: goes back when this page opened the item (the list's entry), else removes the param. */
  close: () => void;
}

/**
 * Open an item of the DetailOverlay on this route from anywhere (a CommandPalette item, a notification): a new
 * history entry with `?<key>=<id>`, read at once by useDetailParam. Use it instead of `router.push("?open=…")` to the
 * same route: without the Navigation API (Firefox, Safari < 26) the hook cannot hear Next's own same-route navigation
 * unless the list re-renders. For another route, navigate there with the param in the URL (the hook reads it on mount).
 */
export function openDetail(id: string, key = "open") {
  viewParams.add(key);
  recordParams.add(key);
  patchSearch({ [key]: id }, "push", RECORD_STEP);
}

/**
 * The open item of a DetailOverlay in the URL, on the same URL state as useFilterParams (Next App Router safe: no Next
 * history state of our own, deferred listeners, no `useSearchParams`; it follows Back / Forward). Keep the other list
 * state (filters, query, sort) in the URL too, so a shared link opens the same item over the same results. Opening is a
 * history entry, ‹ › replace it, and `close()` goes back when this list pushed the entry (also after a reload or Back
 * then Forward), else removes the param (a deep link), so the list never gets a duplicate entry. `close()` keeps the
 * `?sub=` item of a two-column page (the browser's Back returns to the entry as it was); a URL write right after it
 * lands on the list's entry.
 */
export function useDetailParam(key = "open"): DetailParamState {
  viewParams.add(key);
  recordParams.add(key);
  const search = useSyncExternalStore(subscribeUrl, currentSearch, () => "");
  const openId = useMemo(() => new URLSearchParams(search).get(key), [search, key]);
  const open = useCallback((id: string) => openDetail(id, key), [key]);
  const show = useCallback((id: string) => patchSearch({ [key]: id }, "replace"), [key]);
  const close = useCallback(
    () =>
      afterLayers(() => {
        if (!isStep(RECORD_STEP)) return patchSearch({ [key]: null }, "replace");
        const sub = new URLSearchParams(currentSearch()).get(SUB_PARAM);
        popEntry(() => {
          // the app switched the list after the record was pushed: closing stays on the list it shows. Not on a phone's
          // screen of lists (no `sub` there), which a `?sub=` would leave
          const now = new URLSearchParams(currentSearch()).get(SUB_PARAM);
          if (sub && now !== sub && (now || !window.matchMedia?.("(width < 48rem)").matches)) patchSearch({ [SUB_PARAM]: sub }, "replace");
        });
      }),
    [key],
  );
  return { openId, open, show, close };
}

/** Where the side column starts (`lg`): from here `actions` are in it, below in the bar at the bottom. */
const WIDE = "(min-width: 64rem)";
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia?.(WIDE); // not in a test DOM
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
const useWide = () => useSyncExternalStore(subscribeWide, () => !!window.matchMedia?.(WIDE).matches, () => false);

/** A record on a phone covers AppShell's tab bar. A screen that is not a record sets this: it stops above the bar, which
 * stays usable (nothing of the kit does today: "Giao diện" is an item screen of Settings, shellPhone.tsx). */
export const KeepTabBarContext = createContext(false);

const PHONE = "(width < 48rem)";
function useTabBarUnder(shown: boolean) {
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!shown) return setBar(null);
    const query = window.matchMedia?.(PHONE); // not in a test DOM
    const read = () => setBar(query?.matches ? document.querySelector<HTMLElement>("[data-tab-bar]") : null);
    read();
    query?.addEventListener("change", read);
    return () => query?.removeEventListener("change", read);
  }, [shown]);
  return bar;
}

/** The round icon button of the header (close, copy link, ‹ ›). */
const NAV =
  "w-control h-control semi-touch:size-(--semi-touch-target) shrink-0 rounded-full bg-tint text-strong hover:bg-tint-hover active:bg-tint-hover flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid";

/** The header's copy of a phone's large title and subtitle (a component of its own: only it renders when the title
 * collapses). */
function DetailBarTitle({ store, subRef }: { store: LargeTitleStore; subRef: React.RefObject<HTMLDivElement | null> }) {
  const { large } = useLargeTitleBar(store);
  const sub = useShownText(subRef);
  return large && <BarLines title={large.text} state={large.state} sub={sub} on={large.collapsed} className="flex-1 basis-0 px-1" />;
}

export function DetailOverlay({
  open,
  onClose,
  title,
  state,
  subtitle,
  index,
  total,
  onPrev,
  onNext,
  onCopyLink,
  label,
  barTitle,
  children,
  actions,
  side,
  related,
}: {
  /** Drive it from the URL: `open={openId !== null}` with useDetailParam. */
  open: boolean;
  /**
   * Close button, Escape and a click on the backdrop. With useDetailParam pass its `close`. Below md the dialog is a
   * full screen over AppShell's tab bar and the button is ‹.
   */
  onClose: () => void;
  /**
   * The record's title, whole at rest however long: from md on the header's row (further lines go down into the body),
   * below md large on top of the body. Once the content scrolls, one line in the header.
   */
  title: React.ReactNode;
  /**
   * The record's state: its icon beside the title, also in the header once scrolled past. Pass it for every record that
   * has one, and give the state row in the body (a `Badge`) the same tone, icon and word.
   */
  state?: RecordState;
  /**
   * The sub line under the title: who and when (the buyer, the sender and the time), the region, the category. Whole under
   * the title at rest; once scrolled, one line under the header's copy.
   */
  subtitle?: React.ReactNode;
  /** Place of the item in the current result set (0-based) and its size: shows "n / N". */
  index?: number;
  total?: number;
  /** Previous / next item of the result set; leave out at the ends (the button is disabled). ← → do the same. */
  onPrev?: () => void;
  onNext?: () => void;
  /** Shows a "copy link" button (the URL already opens this item). */
  onCopyLink?: () => void;
  /** Accessible name of the dialog when `title` is not plain text. */
  label?: string;
  /** @deprecated No effect: below md every record has its title large on top of the body; from md never. */
  largeTitle?: boolean;
  /** The text in the header once scrolled, when the title's own text is not it: a title with a `Badge`, or a short form (1.5.0+). */
  barTitle?: string;
  /** The item itself. */
  children: React.ReactNode;
  /**
   * The record's actions: the main `Button` or `SplitButton` (reply, the status change) first, then one ⋯ `Menu` with
   * the rest. From 1024px they top the side column, from md they are a bar pinned at the bottom of the dialog (the first
   * one takes the room left), below md they are in the header at the top right, the main one last with ⋯ left of it
   * (keep extra icon buttons in the menu: the header is one row). So the main action is on screen whatever the record's
   * length. Never also in `side` or `children`: what is there is not moved to the header.
   */
  actions?: React.ReactNode;
  /** Facts beside the record. Right column from `lg`, below the content before. */
  side?: React.ReactNode;
  /** Related items, under the main content. */
  related?: React.ReactNode;
}) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => scrollFade(scrollRef.current));
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const shown = open && mounted;
  // over a tab bar it is not modal: the bar is a way out, so no trap, and everything else is inert instead
  const keepTabBar = useContext(KeepTabBarContext);
  const tabBar = useTabBarUnder(shown && keepTabBar);
  // it covers the page over the tab bar too: Back closes it there as well
  useDialog(ref, shown, onClose, { modal: !tabBar, history: true });
  useScrollLock(shown && Boolean(tabBar));
  // over the bar it is a screen of the tab: a tap on the active tab leaves it, like its ‹ back
  const back = useRef(onClose);
  useLayoutEffect(() => {
    back.current = onClose;
  });
  const overBar = Boolean(tabBar);
  useEffect(() => (overBar ? pushTabScreen(() => back.current()) : undefined), [overBar]);
  // what was on body when it opened: later nodes may be its own widgets, so they are not behind it
  const before = useRef<WeakSet<Element> | null>(null);
  if (shown) before.current ??= new WeakSet(document.body.children);
  else before.current = null;
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!tabBar || !root) return;
    const free = inertBehind(root, before.current ?? new WeakSet(document.body.children), [tabBar]);
    release.current = free;
    return free;
  }, [tabBar]);
  // before the trap's own cleanup gives focus back: an inert opener cannot take it
  useLayoutEffect(() => () => release.current?.(), [tabBar, shown]);
  const wide = useWide();
  // the overlay's own bar: not the scope of the page behind, and not one for a title inside `children`
  const [store] = useState(() => new LargeTitleStore());
  // below md: the large title in the body, the actions in the header, ‹ › at the bottom
  const phone = usePhone();
  const largeRef = useLargeTitle(phone, barTitle, store, true, state);
  const subRef = useRef<HTMLDivElement>(null);
  // from md: the title is the content's first block, on the header's row until something scrolls
  const headRef = useRef<HTMLDivElement | null>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const past = useScrolledPast(headRef, blockRef, shown && !phone, scrolledUnder);
  const slot = useTitleSlot(headRef, blockRef, shown && !phone);
  const titleText = useShownText(textRef);
  const subText = useShownText(subRef);
  const { setBar } = store;
  const setHead = useCallback(
    (el: HTMLDivElement | null) => {
      headRef.current = el;
      setBar(el);
    },
    [setBar],
  );

  // the list keeps its scroll: remember it on open, put it back if anything moved it while the overlay was up
  useLayoutEffect(() => {
    if (!shown) return;
    const y = window.scrollY;
    return () => {
      requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y });
      });
    };
  }, [shown]);

  // ← → step through the results (not while typing, not with a modifier)
  const prevRef = useRef(onPrev);
  const nextRef = useRef(onNext);
  prevRef.current = onPrev;
  nextRef.current = onNext;
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='menu'], [role='listbox'], [role='slider']")) return;
      const go = e.key === "ArrowLeft" ? prevRef.current : e.key === "ArrowRight" ? nextRef.current : undefined;
      if (!go || !ref.current?.contains(el)) return;
      e.preventDefault();
      go();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown]);

  // at an end the button just pressed turns disabled and would drop focus to the body: hand it to the other one
  const prevBtn = useRef<HTMLButtonElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const hasPrev = Boolean(onPrev);
  const hasNext = Boolean(onNext);
  const lastFocus = useRef<"prev" | "next" | null>(null);
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      lastFocus.current = e.target === prevBtn.current ? "prev" : e.target === nextBtn.current ? "next" : null;
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, []);
  useEffect(() => {
    // (Chrome blurs a disabled button only at the next frame, so do not wait for activeElement to change)
    if (lastFocus.current === "next" && !hasNext) prevBtn.current?.focus();
    else if (lastFocus.current === "prev" && !hasPrev) nextBtn.current?.focus();
  }, [hasPrev, hasNext]);

  // a new item starts at its top
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
    scrollRef.current?.querySelectorAll<HTMLElement>("[data-detail-scroll]").forEach((el) => el.scrollTo?.({ top: 0 }));
  }, [index, title]);

  // a phone's record is a pushed screen: it slides in from the right and out again (pushScreen.ts)
  const rootRef = useOverlayPush(shown);
  if (!shown) return null;
  const counted = index !== undefined && total !== undefined && total > 0;
  const stepper = Boolean(onPrev || onNext || counted);
  // one stepper: in the header from md, the floating pill below it
  const steps = (
    <>
      {counted && (
        <span className="text-chrome text-muted tabular-nums px-1">
          <span aria-hidden>
            {index + 1} / {total}
          </span>
          <span className="sr-only">{t.itemOf(index + 1, total)}</span>
        </span>
      )}
      {stepper && (
        <>
          <button ref={prevBtn} type="button" onClick={onPrev} disabled={!onPrev} aria-label={t.prevItem} title={`${t.prevItem} (←)`} aria-keyshortcuts="ArrowLeft" className={cn(NAV, "semi-touch-hit", phone && "max-md:bg-transparent max-md:hover:bg-item-hover")}>
            <Icon name="back" size="sm" className="icon-unset-4 max-md:rotate-90" />
          </button>
          <button ref={nextBtn} type="button" onClick={onNext} disabled={!onNext} aria-label={t.nextItem} title={`${t.nextItem} (→)`} aria-keyshortcuts="ArrowRight" className={cn(NAV, "semi-touch-hit", phone && "max-md:bg-transparent max-md:hover:bg-item-hover")}>
            <Icon name="chevron" size="sm" className="icon-unset-4 max-md:rotate-90" />
          </button>
        </>
      )}
    </>
  );
  const phoneActions = phone && actions ? phoneOrder(actions) : null;
  return createPortal(
    <div ref={rootRef as React.RefObject<HTMLDivElement>} data-semi="DetailOverlay" data-control-size="regular" data-keeps-tab-bar={tabBar ? "" : undefined} className={cn("fixed inset-0 z-modal flex items-stretch justify-center max-md:bg-panel-3 md:p-4 lg:p-6", tabBar && "max-md:bottom-[calc(4rem+1px+env(safe-area-inset-bottom))]")}>
      <div className="absolute inset-0 bg-overlay backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal={tabBar ? undefined : true}
        // a click on its text keeps the focus inside, for Esc
        tabIndex={-1}
        aria-labelledby={label ? undefined : titleId}
        aria-label={label}
        className="relative w-full max-w-[1240px] flex flex-col bg-panel-3 md:rounded-panel max-md:pt-[env(safe-area-inset-top)] shadow-overlay overflow-hidden"
      >
        {/* From md one row (56px) that never resizes: close, the one-line copy of a scrolled title, the counter and ‹ ›; clear
            at rest, over the title under it. A phone: ‹, the copy, the actions (more than fit wrap, never clipped) */}
        <div
          ref={setHead}
          data-detail-header=""
          className={cn(
            "flex items-center gap-2 px-3 sm:px-4 border-b shrink-0",
            phone
              ? "flex-wrap min-h-14 py-1 border-divider"
              : cn(
                  "relative z-sticky h-14 motion-safe:[transition:background-color_var(--motion-hover),border-color_var(--motion-hover)]",
                  past ? "bg-panel-3 border-divider" : "border-transparent pointer-events-none [&>button]:pointer-events-auto [&>[data-detail-nav]]:pointer-events-auto",
                ),
          )}
        >
          {/* a phone's screen is left by ‹, as every record screen there; a dialog is closed by × */}
          <button type="button" onClick={onClose} aria-label={t.close} title={`${t.close} (Esc)`} className={cn(NAV, "max-md:bg-transparent max-md:hover:bg-item-hover max-md:-ml-1")}>
            <Icon name="close" size="sm" className="icon-unset-4 max-md:hidden" />
            <Icon name="back" size="lg" className="md:hidden" />
          </button>
          {phone ? (
            <DetailBarTitle store={store} subRef={subRef} />
          ) : (
            <BarLines title={barTitle ?? titleText} state={state} sub={subText} on={past} size="text-lead" className="flex-1 basis-0 px-1" />
          )}
          {phone ? (
            phoneActions && (
              <div role="group" aria-label={t.actions} data-detail-actions="" className={cn("ml-auto shrink-0 flex items-center gap-2 *:w-auto! *:flex-none!", phoneActions.className)}>
                {phoneActions.nodes}
              </div>
            )
          ) : (
            <div data-detail-nav="" className="semi-touch-row-lg ml-auto shrink-0 flex items-center gap-2">
              {onCopyLink && (
                <button type="button" onClick={onCopyLink} aria-label={t.copyLink} title={t.copyLink} className={NAV}>
                  <Icon name="copy" size="lg" className="icon-unset-4" />
                </button>
              )}
              {steps}
            </div>
          )}
        </div>
        <div ref={scrollRef} className={cn("flex-1 min-h-0 overflow-y-auto overscroll-contain lg:overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_360px]", phone ? (stepper ? "pb-[calc(5rem+env(safe-area-inset-bottom))] scroll-pb-24" : !tabBar && "pb-[env(safe-area-inset-bottom)]") : "-mt-14 scroll-pt-14")}>
          <div ref={scrollFade} data-detail-scroll className={cn("lg:overflow-y-auto lg:overscroll-contain p-4 sm:p-6 flex flex-col gap-6 min-w-0", !phone && "scroll-pt-14")}>
            {!phone && (
              // up to the dialog's top, out of the column's padding: the header's row is over it, clear until it scrolls
              <div ref={blockRef} data-detail-title="" style={slot ? { paddingLeft: slot.paddingLeft, paddingRight: slot.paddingRight } : undefined} className="shrink-0 -mt-6 -mx-6 px-6 min-h-14 pb-3 border-b border-divider text-lead pt-[calc((3.5rem-1px-1lh)/2)] wrap-anywhere">
                <div className="flex items-start gap-2 min-w-0">
                  <h2 ref={textRef} id={titleId} className="min-w-0 text-lead font-semibold text-strong semi-marks">
                    {title}
                  </h2>
                  {state && <StateMark state={state} size="sm" className="text-lead" />}
                </div>
                {subtitle && <div ref={subRef} className="mt-0.5 text-ui text-muted">{subtitle}</div>}
              </div>
            )}
            {phone && (
              <div data-detail-large-title="" className="wrap-anywhere">
                <div className="flex items-start gap-2 min-w-0">
                  <h2 ref={largeRef} id={titleId} className="min-w-0 text-tab-xl font-normal text-strong">
                    {title}
                  </h2>
                  {state && <StateMark state={state} className="text-tab-xl" />}
                </div>
                {subtitle && <div ref={subRef} className="mt-1 text-ui text-muted">{subtitle}</div>}
              </div>
            )}
            {children}
            {related}
          </div>
          {(side || (actions && wide)) && (
            <aside ref={scrollFade} data-detail-scroll aria-label={actions ? undefined : t.actions} className="lg:overflow-y-auto lg:overscroll-contain p-4 sm:p-6 lg:bg-panel-4 flex flex-col gap-5 border-t border-divider lg:mt-[calc(3.5rem-1px)]">
              {actions && wide && (
                <div role="group" aria-label={t.actions} data-detail-actions="" className="flex flex-col gap-3">
                  {actions}
                </div>
              )}
              {side}
            </aside>
          )}
        </div>
        {actions && !wide && !phone && (
          <div
            role="group"
            aria-label={t.actions}
            data-detail-actions=""
            // the tab bar under it holds the safe area
            className={cn("shrink-0 flex flex-wrap items-center gap-2 border-t border-divider px-4 sm:px-6 pt-3 *:first:flex-1", tabBar ? "pb-3" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]")}
          >
            {actions}
          </div>
        )}
        {phone && stepper && (
          // ‹ › over the bottom of the record; the content ends clear of it
          <div data-detail-pill="" className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div data-detail-nav="" className="semi-touch-row-lg pointer-events-auto flex items-center gap-1 p-1 rounded-full bg-panel-3 border border-divider shadow-overlay">
              {steps}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
