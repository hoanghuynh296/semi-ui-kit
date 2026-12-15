"use client";

// Side sheet for secondary tasks that keep the page in view (filters, record details, settings).
// Right edge on desktop by default; `side="bottom"` gives a phone-style bottom sheet, `side="top"` one from the top.
// Same dialog behaviour as Modal.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { useScrollEdges } from "./scrollEdges";
import { scrollEdgeFades } from "./scrollEdgeFades";
import { useDialog } from "./a11y";
import { isTopDialog, overModalDialog, subscribeDialogs } from "./dialogStack";
import { closedByBrowser } from "./historyLayer";
import { inertBehind } from "./inertBehind";
import { useSemiLocale } from "./locale";
import { useSheetDrag, useSheetKeyboard, useSheetWidth, type DrawerDetent } from "./sheetDetents";
import { setSheetInset } from "./sheetInset";
import { MODAL_CLOSE, MODAL_FOOT, MODAL_TITLE } from "../styles/surfaces";
import { cn } from "../styles/utils";

export type { DrawerDetent };

const NO_DETENTS: readonly DrawerDetent[] = [];
const ORDER: readonly DrawerDetent[] = ["medium", "large"];

const PANEL: Record<"right" | "left" | "bottom" | "top", string> = {
  right: "inset-y-0 right-0 w-full sm:max-w-md sm:border-l slide-panel-in",
  left: "inset-y-0 left-0 w-full sm:max-w-md sm:border-r",
  bottom: "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-panel border-t",
  top: "inset-x-0 top-0 max-h-[85dvh] rounded-b-panel border-b",
};

export function Drawer({
  controlSize,
  open,
  onClose,
  title: titleProp,
  side = "right",
  footer: footerProp,
  autoFocusFirstField = true,
  className,
  detents,
  detent: detentProp,
  defaultDetent,
  onDetentChange,
  nonModalAtMedium = false,
  closeButton = true,
  history,
  onBodyScroll,
  headStart: headStartProp,
  headEnd: headEndProp,
  grouped = false,
  children: childrenProp,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** right (default) / left: side sheet; bottom: phone-style sheet; top: a sheet from the top (announcements, search). */
  side?: "right" | "left" | "bottom" | "top";
  /** Actions pinned to the bottom (MODAL_FOOT). */
  footer?: React.ReactNode;
  /** Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. @default true */
  autoFocusFirstField?: boolean;
  /** Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). */
  controlSize?: "small" | "regular" | "large";
  /** Width override for side drawers (e.g. "sm:max-w-lg"). */
  className?: string;
  /**
   * Resting heights of a bottom sheet below `sm` (`side="bottom"` only): `medium` is half the screen, `large` nearly all
   * of it. Adds a grabber (a button that toggles the two) and dragging by the head; dragging down past the lowest
   * closes. One of them alone is a fixed height. From `sm` up, and without it, the sheet is as tall as its content.
   */
  detents?: readonly DrawerDetent[];
  /** The current detent (controlled). Pair with `onDetentChange`. */
  detent?: DrawerDetent;
  /** The detent it opens at (uncontrolled). @default the lowest of `detents` */
  defaultDetent?: DrawerDetent;
  /** A drag or the grabber chose another detent. Not called when the on-screen keyboard raises the sheet. */
  onDetentChange?: (detent: DrawerDetent) => void;
  /**
   * At `medium` the page behind stays usable: no backdrop, no focus trap, no `inert`, the page scrolls, Escape closes
   * only from inside the sheet. At `large`, from `sm` up, and over another modal dialog, the sheet is modal. Meanwhile
   * `--semi-sheet-inset` on the root element holds the covered height: AppShell makes room by it, another page pads its end. @default false
   */
  nonModalAtMedium?: boolean;
  /** The X in the head. `false` for a sheet that has its own "Xong" (Escape, the scrim and a drag down still close it). @default true */
  closeButton?: boolean;
  /**
   * The back swipe / Back button closes the sheet (calls `onClose`) instead of leaving the page: while it blocks the page
   * it owns one history entry, and closing by hand pops it. Filters written to the URL meanwhile (`useFilterParams`) are
   * kept, stacked sheets close one at a time, and a sheet whose open state is in the URL (`useDetailParam`) gets no second
   * entry. `false`: no entry (the app handles Back itself). `true`: also while a `nonModalAtMedium` sheet is at medium.
   * Unset: an entry while the sheet is modal.
   */
  history?: boolean;
  /** The body (the scrolling part between the head and the footer) scrolled: `OptionSheet` grows a long list to large by it. */
  onBodyScroll?: (scrollTop: number) => void;
  /**
   * The leading side of the head (iOS style): "Đặt lại", a back button. With `headStart` or `headEnd` the title is
   * centred between them and there is no X (`closeButton` is ignored).
   */
  headStart?: React.ReactNode;
  /** The trailing side of the head: "Xong". See `headStart`. */
  headEnd?: React.ReactNode;
  /**
   * The inset grouped look of the phone sheets (`FilterSheet`, `OptionSheet`): the surface is `bg-canvas` and the head has
   * no line under it, so the content's rounded `bg-panel` groups stand out. @default false
   */
  grouped?: boolean;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const t = useSemiLocale();
  const rests = side === "bottom" && !!detents?.length;
  const sheet = useSheetWidth(rests);
  const list = sheet ? ORDER.filter((d) => detents!.includes(d)) : NO_DETENTS;
  const [own, setOwn] = useState<DrawerDetent | null>(null);
  const [shown, setShown] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setShown(true);
      setOwn(null); // a new opening starts at its own detent again
    } else if (closedByBrowser()) setShown(false); // the back swipe has slid it away already: no second exit
  }
  if (!open && shown && !sheet) setShown(false);
  const closing = !open && shown && sheet;
  const wanted = detentProp ?? own ?? defaultDetent ?? list[0];
  const detent = list.includes(wanted) ? wanted : list[0];
  const changeRef = useRef(onDetentChange);
  changeRef.current = onDetentChange;
  const controlled = detentProp !== undefined;
  const setDetent = useCallback(
    (d: DrawerDetent) => {
      if (!controlled) setOwn(d);
      if (d !== detent) changeRef.current?.(d);
    },
    [detent, controlled],
  );
  const overModal = useSyncExternalStore(subscribeDialogs, () => open && rests && nonModalAtMedium && overModalDialog(ref.current), () => false);
  const modal = !(sheet && nonModalAtMedium && detent === "medium" && !overModal);
  // what it showed last, while it slides out
  const now = { title: titleProp, footer: footerProp, children: childrenProp, headStart: headStartProp, headEnd: headEndProp };
  const content = useRef(now);
  if (open) content.current = now;
  const { title, footer, children, headStart, headEnd } = closing ? content.current : now;
  const sides = headStart !== undefined || headEnd !== undefined;

  const active = open && mounted;
  // what is on body before the sheet's own children put anything there (their effects run before this one's)
  const before = useRef<WeakSet<Element> | null>(null);
  if (rests && active) before.current ??= new WeakSet(document.body.children);
  else if (!closing) before.current = null;
  // was focus inside when it crossed `sm`? Its head is another tree there, so a focused button goes
  const wasSheet = useRef(sheet);
  const hadFocus = useRef(false);
  if (wasSheet.current !== sheet) hadFocus.current = !!ref.current?.contains(document.activeElement);
  useLayoutEffect(() => {
    wasSheet.current = sheet;
    const root = ref.current;
    if (!hadFocus.current || !root) return;
    hadFocus.current = false;
    if (!root.contains(document.activeElement) && isTopDialog(root)) root.querySelector<HTMLElement>("[data-sheet-grabber],button")?.focus({ preventScroll: true });
  }, [sheet]);
  const { titleId } = useDialog(ref, active, onClose, { autoFocusFirstField, modal, history });
  const keyboard = useSheetKeyboard(ref, active && sheet);
  const drag = useSheetDrag({ panel: ref, open, active: active && sheet, detents: list, setDetent, onClose });
  // turned modal while open (grown, rotated), or its focused grabber went: focus comes in, unless a dialog on top has it;
  // then once that one closes, if it could not give focus back
  useEffect(() => {
    const root = ref.current;
    if (!active || !rests || !modal || !root) return;
    const enter = () => {
      const at = document.activeElement;
      if (!isTopDialog(root) || (at !== root && root.contains(at)) || at?.closest("[data-semi-floating]")) return;
      root.querySelector<HTMLElement>("[data-sheet-grabber],button")?.focus({ preventScroll: true });
    };
    enter();
    let on = true;
    const off = subscribeDialogs(() => queueMicrotask(() => on && enter()));
    return () => {
      on = false;
      off();
    };
  }, [active, rests, sheet, modal]);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!active || !sheet || !modal || !root) return;
    const free = inertBehind(root, before.current ?? new WeakSet(document.body.children));
    release.current = free;
    return free;
  }, [active, sheet, modal]);
  // before the trap's own cleanup gives focus back: an inert opener cannot take it
  useLayoutEffect(() => () => release.current?.(), [active, sheet, modal]);
  useEffect(() => {
    const root = ref.current;
    if (!active || modal || !root) return;
    // the resting height, not the sheet's own: that changes on every frame of a drag
    const rest = root.parentElement?.querySelector<HTMLElement>('[data-sheet-probe="medium"]');
    if (!rest) return;
    const set = () => setSheetInset(root, rest.offsetHeight);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(rest);
    const free = () => {
      ro.disconnect();
      setSheetInset(root, null);
    };
    release.current = free;
    return free;
  }, [active, modal]);
  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(() => setShown(false), 400); // transitionend never came
    return () => clearTimeout(id);
  }, [closing]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(bodyRef);
  const clamp = useClampToggle<HTMLHeadingElement>(`${open}:${typeof title === "string" ? title : ""}`);
  useEffect(() => setMounted(true), []);
  if ((!open && !closing) || !mounted) return null;

  const head = sides ? (
    <>
      <div className="min-w-0 flex-1 basis-0 flex justify-start">{headStart}</div>
      <div className="min-w-0 max-w-[60%] min-h-control pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) flex items-center">
        <h2 id={titleId} className={cn(MODAL_TITLE, "text-center line-clamp-2 semi-marks")}>
          {title}
        </h2>
      </div>
      <div className="min-w-0 flex-1 basis-0 flex justify-end">{headEnd}</div>
    </>
  ) : (
    <>
      <div
        data-sheet-nodrag={clamp.expanded ? "" : undefined}
        className="min-w-0 flex-1 min-h-control pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) flex items-center gap-1"
      >
        <h2 id={titleId} ref={clamp.ref} className={cn(MODAL_TITLE, "flex-1", !clamp.expanded && "line-clamp-3 semi-marks", clamp.expanded && "max-h-[40dvh] overflow-y-auto overscroll-contain outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid rounded-control")}
          tabIndex={clamp.expanded ? 0 : undefined}>
          {title}
        </h2>
        {clamp.cut && <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={titleId} className="self-start" />}
      </div>
      {closeButton && (
        <button type="button" onClick={onClose} aria-label={t.close} className={cn(MODAL_CLOSE, "self-start")}>
          <Icon name="close" size="sm" className="icon-unset-4" />
        </button>
      )}
    </>
  );

  return createPortal(
    <div data-semi="Drawer" data-control-size={controlSize} className={cn("fixed inset-0 z-modal", (!modal || closing) && "pointer-events-none")}>
      {modal && (
        <div
          className={cn("absolute inset-0 bg-overlay backdrop-blur-sm", sheet && "semi-sheet-backdrop")}
          data-closing={closing ? "" : undefined}
          onClick={onClose}
          aria-hidden
        />
      )}
      {list.map((d) => (
        <span key={d} aria-hidden data-sheet-probe={d} data-detent={d} className="semi-sheet-h absolute bottom-0 left-0 w-0 invisible pointer-events-none" />
      ))}
      <div
        ref={ref}
        role="dialog"
        aria-modal={modal && !closing ? "true" : undefined}
        aria-labelledby={titleId}
        // a press on its text puts focus in the sheet, so Escape closes it
        tabIndex={sheet && !modal ? -1 : undefined}
        inert={closing || undefined}
        data-detent={sheet ? detent : undefined}
        data-keyboard={sheet && keyboard ? "" : undefined}
        data-closing={closing ? "" : undefined}
        onTransitionEnd={closing ? (e) => e.target === e.currentTarget && setShown(false) : undefined}
        style={sheet && keyboard ? ({ "--semi-sheet-kb": `${keyboard.inset}px`, "--semi-sheet-visible": `${keyboard.visible}px` } as React.CSSProperties) : undefined}
        className={cn("absolute border-line", grouped ? "bg-canvas" : "bg-panel", "shadow-overlay flex flex-col", PANEL[side], sheet && "semi-sheet semi-sheet-h pointer-events-auto outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid", className)}
      >
        {sheet ? (
          <div data-sheet-head="" className={cn("relative shrink-0 touch-none select-none", !grouped && "border-b border-divider")} onPointerDown={drag.onPointerDown}>
            {list.length > 1 ? (
              <button
                type="button"
                data-sheet-grabber=""
                aria-label={t.expandSheet}
                aria-expanded={detent === "large"}
                onClick={() => !drag.wasDrag() && setDetent(detent === "large" ? "medium" : "large")}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  setDetent(e.key === "ArrowUp" ? "large" : "medium");
                }}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-11 flex justify-center pt-2 cursor-grab active:cursor-grabbing outline-none focus-visible:[&>span]:outline-2 focus-visible:[&>span]:outline-focus focus-visible:[&>span]:outline-offset-2 focus-visible:[&>span]:outline-solid"
              >
                <span className="h-1.5 w-9 rounded-full bg-muted" />
              </button>
            ) : (
              <span aria-hidden className="absolute top-2 left-1/2 -translate-x-1/2 h-1.5 w-9 rounded-full bg-muted" />
            )}
            <div className="px-5 pt-6 pb-3 flex items-center justify-between gap-3">{head}</div>
          </div>
        ) : (
          <div className={cn("px-5 pt-4 max-sm:pt-[max(1rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-3 shrink-0", !grouped && "border-b border-divider")}>{head}</div>
        )}
        <div className={cn("relative flex-1 min-h-0 flex flex-col", grouped && "[&>[data-scroll-edge]]:from-canvas")}>
          <div
            ref={bodyRef}
            data-sheet-body=""
            onScroll={onBodyScroll ? (e) => onBodyScroll(e.currentTarget.scrollTop) : undefined}
            // at medium most content scrolls: keyboard users scroll it here (as in confirmDialog)
            tabIndex={sheet && edges.focusable ? 0 : undefined}
            role={sheet && edges.focusable ? "group" : undefined}
            aria-labelledby={sheet && edges.focusable ? titleId : undefined}
            className={cn("flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-py-8 p-5 space-y-4", sheet && "outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid", sheet && !footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))]")}
          >
            {children}
          </div>
          {scrollEdgeFades(edges)}
        </div>
        {footer && <div className={MODAL_FOOT}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
