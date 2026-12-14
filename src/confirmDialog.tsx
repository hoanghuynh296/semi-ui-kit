"use client";

// App-styled replacement for window.confirm() (docs/DESIGN_SYSTEM.md §14). Mount <ConfirmHost /> once in the root
// layout, then `if (await confirmDialog({ title: "Xoá?", tone: "danger" })) …` anywhere. No state library needed.
import React, { useRef, useSyncExternalStore } from "react";
import { useDialog } from "./a11y";
import { useSemiLocale } from "./locale";
import { normalizeSearch } from "./listQuery";
import type { ReactNode } from "react";
import { MODAL_BTN_DANGER, MODAL_BTN_PRIMARY, MODAL_BTN_SUBTLE } from "../styles/buttons";
import { cn } from "../styles/utils";
import { useScrollEdges } from "./scrollEdges";
import { scrollEdgeFades } from "./scrollEdgeFades";

export interface ConfirmOptions {
  title: string;
  /** Body text; "\n" starts a new line. */
  message?: string;
  /** Label of the button that does the action, e.g. "Xoá" (default "Đồng ý"). */
  confirmLabel?: string;
  /** Label of the button that backs out, e.g. "Giữ đơn". Default "Huỷ"; when `confirmLabel` itself starts with that word
   *  ("Huỷ đơn", "Cancel order") it is the locale's `keep` ("Giữ lại"), so the two buttons never read the same. */
  cancelLabel?: string;
  /** "danger" paints the confirm button red (delete, stop, discard). */
  tone?: "default" | "danger";
  /** Optional icon shown centred above the title (the caller sizes and colours it). */
  icon?: ReactNode;
}

type Asked = Omit<ConfirmOptions, "title"> & { title?: string; kind?: "delete"; name?: string };
type Current = (Asked & { id: number }) | null;

let current: Current = null;
let nextId = 1;
let pending: ((ok: boolean) => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function resolveConfirm(ok: boolean) {
  const done = pending;
  pending = null;
  current = null;
  emit();
  done?.(ok);
}

/** Resolves true when the user picks the confirm button. A dialog opened while another shows cancels the first. */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return ask(opts);
}

function ask(opts: Asked): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    pending?.(false);
    pending = resolve;
    current = { ...opts, id: nextId++ };
    emit();
  });
}

export interface ConfirmDeleteOptions {
  /** The object that goes: shown in the title, so the user sees what is lost ("Xoá "Máy in 3"?"). */
  name: string;
  /** Replaces the locale's `deleteMessage` (empty by default). Say what else goes ("12 bản in cũng bị xoá"), and that it
   *  cannot be undone only when no undo follows. */
  message?: string;
  /** Default: the locale's `delete` ("Xoá"). Name the verb when it is not a delete ("Ngắt kết nối"). */
  confirmLabel?: string;
  /** Replaces the locale's title (`deleteTitle(name)`). */
  title?: string;
  cancelLabel?: string;
}

/** For a dangerous delete (it affects data, something sensitive or money; the builder judges from the project): a dialog
 *  that names the object, with a red button ("Xoá") and Huỷ, followed by `toast.undo`. A normal action skips the dialog
 *  and only offers the undo (DESIGN_SYSTEM.md §14c). The texts come from the locale of the provider that wraps
 *  `<ConfirmHost />` (`deleteTitle(name)`, `deleteMessage`, `delete`); a prop wins. */
export function confirmDelete(o: ConfirmDeleteOptions): Promise<boolean> {
  return ask({ ...o, kind: "delete", tone: "danger" });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Mounted once in the root layout; renders the dialog opened by `confirmDialog()`. */
export function ConfirmHost() {
  const c = useSyncExternalStore(subscribe, () => current, () => null);
  const panelRef = useRef<HTMLDivElement>(null);
  const t = useSemiLocale();
  const { titleId } = useDialog(panelRef, !!c, () => resolveConfirm(false));
  const messageRef = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(messageRef);

  if (!c) return null;
  const danger = c.tone === "danger";
  const title = c.title ?? (c.kind === "delete" ? t.deleteTitle(c.name ?? "") : "");
  const message = c.message ?? (c.kind === "delete" ? t.deleteMessage : undefined);
  const confirmText = c.confirmLabel || (c.kind === "delete" ? t.delete : t.ok);
  // "Huỷ đơn" beside a "Huỷ" that keeps the order would read as the same button twice (also written "Hủy")
  const cancelsSomething = `${normalizeSearch(confirmText)} `.startsWith(`${normalizeSearch(t.cancel)} `);
  const cancelText = c.cancelLabel || (cancelsSomething ? t.keep : t.cancel);
  const descId = `${titleId}-desc`;

  return (
    <div data-semi="ConfirmHost" data-control-size="regular"
      className="fixed inset-0 z-dialog flex items-center justify-center p-4 bg-overlay backdrop-blur-lg"
      role="presentation"
      onClick={() => resolveConfirm(false)}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? descId : undefined}
        // At most 92% of the screen: the title and message scroll above the buttons, which always show (#223).
        className="bg-panel border border-line rounded-panel w-full max-w-sm max-h-[92dvh] flex flex-col shadow-overlay overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative min-h-0 flex flex-col">
          {/* Icon, title and message scroll together between the panel's top and the buttons (#223); keyed so a confirm that replaces another starts at the top. */}
          <div
            key={c.id}
            ref={messageRef}
            // focusable while it scrolls (and while it has focus), so arrow keys can scroll it
            tabIndex={edges.focusable ? 0 : undefined}
            role={edges.focusable ? "group" : undefined}
            aria-labelledby={edges.focusable ? titleId : undefined}
            className={cn(
              "min-h-0 overflow-y-auto overscroll-contain scroll-py-8 px-5 pt-5 space-y-2 outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid",
              c.icon ? "text-center" : undefined,
            )}
          >
            {c.icon && <div className="flex justify-center pb-1">{c.icon}</div>}
            <h3 id={titleId} className="text-lead font-semibold text-strong break-words">
              {title}
            </h3>
            {message && (
              <p id={descId} className="text-ui text-muted leading-relaxed whitespace-pre-line break-words">
                {message}
              </p>
            )}
          </div>
          {scrollEdgeFades(edges)}
        </div>
        <div
          className={`px-5 pt-4 pb-5 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-2 shrink-0 ${c.icon ? "*:flex-1" : "justify-end max-sm:*:flex-1"}`}
        >
          <button type="button" data-autofocus={danger ? "" : undefined} onClick={() => resolveConfirm(false)} className={MODAL_BTN_SUBTLE}>
            {cancelText}
          </button>
          <button
            type="button"
            data-autofocus={danger ? undefined : ""}
            onClick={() => resolveConfirm(true)}
            className={danger ? MODAL_BTN_DANGER : MODAL_BTN_PRIMARY}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
