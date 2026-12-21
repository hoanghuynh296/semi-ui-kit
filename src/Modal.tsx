"use client";

// Shared modal dialog of the Semi Design System (docs/DESIGN_SYSTEM.md §14).
// Full screen on phones (< sm), centred rounded-panel dialog from sm up, with standard MODAL_HEAD + MODAL_FOOT.
// Focus moves into the dialog and stays there, returns to the opener on close; the page behind does not scroll.
// On a phone (below md) the close button is at the left, where ‹ is, and a `FormActions` footer is the header's Submit.
import React, { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { useScrollEdges } from "./scrollEdges";
import { scrollEdgeFades } from "./scrollEdgeFades";
import { useBackdropClose, useDialog } from "./a11y";
import { isTopDialog } from "./dialogStack";
import { FormHeaderSlot } from "./formHeader";
import { usePhone } from "./phoneHeader";
import { useSemiLocale } from "./locale";
import {
  MODAL_BACKDROP,
  MODAL_CLOSE,
  MODAL_FOOT,
  MODAL_HEAD,
  MODAL_PANEL,
  MODAL_TITLE,
} from "../styles/surfaces";
import { cn } from "../styles/utils";
import { useKeyboardScreen } from "./keyboardScreen";

/** How long `busy` holds a dialog: an action that never settles must not trap the user (no Escape, no X) for ever. */
const BUSY_HOLD_MS = 10_000;

/** True while `busy` holds the dialog: from the start of `busy`, for at most BUSY_HOLD_MS. `overdue` after that. */
function useBusyHold(busy: boolean) {
  const [overdue, setOverdue] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => setOverdue(true), BUSY_HOLD_MS);
    return () => {
      clearTimeout(id);
      setOverdue(false);
    };
  }, [busy]);
  return { held: busy && !overdue, overdue: busy && overdue };
}

/** Keeps focus in the dialog through `busy`: a focused control that gets disabled (or removed) hands focus to the panel,
 *  not to the page behind, and gets it back when `busy` ends, unless the user moved on meanwhile. Only the top dialog moves
 *  focus. Returns the panel's focus handler: it remembers the control that had focus last. */
function useBusyFocus(panelRef: RefObject<HTMLElement | null>, busy: boolean) {
  const last = useRef<HTMLElement | null>(null);
  const wasBusy = useRef(false);
  // while busy: a control inside may be disabled in a later commit than `busy`, without a render of the Modal
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!busy || !panel) return;
    const keep = () => {
      const active = document.activeElement;
      const lost = !active || active === document.body || (panel.contains(active) && active.matches(":disabled"));
      if (lost && isTopDialog(panel)) panel.focus({ preventScroll: true });
    };
    keep();
    const seen = new MutationObserver(keep);
    seen.observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
    return () => seen.disconnect();
  }, [busy, panelRef]);
  // after every render: under another dialog, focus waits until this one is the top again
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      last.current = null;
      wasBusy.current = false;
      return;
    }
    if (busy) {
      wasBusy.current = true;
      return;
    }
    if (!wasBusy.current || !isTopDialog(panel)) return;
    wasBusy.current = false;
    const active = document.activeElement;
    if (active && active !== document.body && active !== panel) return;
    const usable = (el: HTMLElement | null) => (el && panel.contains(el) && !el.matches(":disabled") ? el : null);
    (
      usable(last.current) ??
      usable(panel.querySelector<HTMLElement>("[data-autofocus],[autofocus]")) ??
      panel.querySelector<HTMLElement>("button:not(:disabled),a[href]") ??
      panel
    ).focus({ preventScroll: true });
  });
  return (e: React.FocusEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget && e.currentTarget.contains(e.target)) last.current = e.target;
  };
}

export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  maxWidth = "max-w-lg",
  closeOnBackdrop = true,
  autoFocusFirstField = true,
  role = "dialog",
  closeButton,
  busy,
  history = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** Optional one-line description under the title (announced with the dialog). */
  description?: React.ReactNode;
  /**
   * Action buttons rendered inside MODAL_FOOT (use MODAL_BTN_PRIMARY / MODAL_BTN_SUBTLE / MODAL_BTN_DANGER or <Button size="modal">).
   * A form's footer is `<FormActions placement="modal" …>`: below md its Submit then sits at the header's right, Cancel
   * goes (× does it) and the footer with it.
   */
  footer?: React.ReactNode;
  /** Width class on >= sm screens (e.g. "max-w-md", "max-w-lg", "max-w-2xl"). */
  maxWidth?: string;
  /** Close when the backdrop is clicked (turn off for forms that would lose input). */
  closeOnBackdrop?: boolean;
  /** Focus the first text-like field when opening on devices with a physical keyboard (`(hover: hover) and (pointer: fine)`). Touch phones keep the keyboard closed. @default true */
  autoFocusFirstField?: boolean;
  /** "alertdialog" for a question the user must answer (confirm an action): the description and the body are read with
   * the title, and the X goes (see `closeButton`). Put the safe button first in `footer`, or mark it `data-autofocus`. @default "dialog" */
  role?: "dialog" | "alertdialog";
  /** Show the X in the header. Default: shown, except in an `alertdialog` with a `footer` (its buttons answer it). With
   * `false`, the dialog needs a button that closes it: on a phone there is no backdrop to tap and no Escape key. */
  closeButton?: boolean;
  /** An action is running: holds the dialog open (Escape, the backdrop and the X do nothing) and keeps focus in it while its
   * buttons are disabled. The hold ends when `busy` is false again, or after 10 seconds: then Escape, the backdrop and an X
   * call `onClose` again, so an action that never settles cannot trap the user. Closing does not cancel the action. */
  busy?: boolean;
  /** The back swipe / Back button closes the dialog (calls `onClose`) instead of leaving the page: it owns one history entry
   * while open, and closing by hand pops it (`docs/DESIGN_SYSTEM.md` §4a "Back and overlays"). `false`: no entry, for an app
   * that handles Back itself (a dialog whose open state is its own route, a test that counts history entries). @default true */
  history?: boolean;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const t = useSemiLocale();
  const isBusy = open && mounted && busy === true;
  const { held, overdue } = useBusyHold(isBusy);
  const close = held ? () => undefined : onClose;
  const { titleId } = useDialog(panelRef, open && mounted, close, { autoFocusFirstField, history });
  const onPanelFocus = useBusyFocus(panelRef, isBusy);
  const descId = `${titleId}-desc`;
  const bodyId = `${titleId}-body`;
  const alert = role === "alertdialog";
  const hasBody = children !== undefined && children !== null && typeof children !== "boolean" && children !== "";
  const describedBy = cn(description ? descId : undefined, alert && hasBody && bodyId) || undefined;
  const showClose = (closeButton ?? !(alert && footer)) || overdue;
  const backdrop = useBackdropClose(closeOnBackdrop && !held ? onClose : undefined);
  const bodyRef = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(bodyRef);
  // A long title wraps and clamps to 3 lines; the toggle shows it whole (also on touch, where `title=` never shows).
  const clamp = useClampToggle<HTMLHeadingElement>(`${open}:${typeof title === "string" ? title : ""}`);
  // below md × is where ‹ is, at the left
  const phone = usePhone();

  useEffect(() => {
    setMounted(true);
  }, []);

  // a phone's keyboard under a field: the dialog fits what stays visible, so its head and footer stay on screen
  useKeyboardScreen(panelRef, { active: open && mounted });

  if (!open || !mounted) return null;

  const closeNode = showClose && (
    <button
      type="button"
      data-modal-close=""
      onClick={onClose}
      disabled={held || undefined}
      aria-label={t.close}
      className={cn(MODAL_CLOSE, "self-start", held && "disabled:opacity-40 disabled:pointer-events-none")}
    >
      <Icon name="close" size="sm" className="icon-unset-4" />
    </button>
  );

  return createPortal(
    <div data-semi="Modal" data-control-size="regular" className={MODAL_BACKDROP} {...backdrop}>
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        data-semi-kb-owner=""
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        // focusable only for dialogs that can be busy: the panel holds focus while their buttons are disabled
        tabIndex={busy === undefined ? undefined : -1}
        className={cn(`${MODAL_PANEL} ${maxWidth}`, busy !== undefined && "outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid")}
        onFocus={onPanelFocus}
        onClick={(e) => e.stopPropagation()}
      >
        <div data-modal-head="" className={`${MODAL_HEAD} border-b border-divider`}>
          <FormHeaderSlot place="lead" />
          {phone && closeNode}
          {/* As tall as the close button, so a one-line title stays centred on it and a wrapped one starts at its top. */}
          <div className="min-w-0 flex-1 min-h-control pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) flex flex-col justify-center">
            <div className="flex items-start gap-1">
              <h2 id={titleId} ref={clamp.ref} className={cn(MODAL_TITLE, "flex-1", !clamp.expanded && "line-clamp-3 semi-marks", clamp.expanded && "max-h-[40dvh] overflow-y-auto overscroll-contain outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid rounded-control")}
              tabIndex={clamp.expanded ? 0 : undefined}>
                {title}
              </h2>
              {clamp.cut && <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={titleId} />}
            </div>
            {description && (
              <p id={descId} className="text-ui text-muted mt-0.5">
                {description}
              </p>
            )}
          </div>
          {!phone && closeNode}
          <FormHeaderSlot place="actions" />
        </div>
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div ref={bodyRef} data-modal-body="" id={alert && hasBody ? bodyId : undefined} className="p-5 flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-py-8 space-y-4">
            {children}
          </div>
          {scrollEdgeFades(edges)}
        </div>
        {footer && <div data-modal-foot="" className={MODAL_FOOT}>{footer}</div>}
        {busy !== undefined && (
          <span role="status" className="sr-only">
            {overdue ? t.stillWorking : null}
          </span>
        )}
      </div>
    </div>,
    document.body,
  );
}
