"use client";

// Transient feedback after an action ("Đã lưu", "Không kết nối được"): the one toast API (docs/DESIGN_SYSTEM.md §14c).
// Render <ToastHost /> once in the root layout, then call toast({ title, tone }), toast.success("Đã sao chép"),
// toast.undo("Đã xoá", restore) or toast.promise(save(), { loading, success, error }) anywhere. Two sibling live
// regions announce them (danger assertive, the rest polite; never nested); auto-dismiss pauses on hover, on keyboard focus and
// while a finger is on it. On a touch device (the primary pointer is coarse, at any width: a phone, an iPad) and below sm a
// toast is an iOS-style banner: it slides down from the top edge, a swipe up dismisses it, it leaves upward and its surface is
// the one blurred material Semi has for a floating card (styles/base-global.css). A fine pointer from sm up keeps the card
// at the bottom right.
import React, { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "./Button";
import { Icon, type IconName } from "./Icon";
import { keepUsable } from "./inertBehind";
import { useSemiLocale } from "./locale";
import { isTouchDevice } from "./touch";
import { cn, FOCUS_RING } from "../styles/utils";

export type StatusTone = "info" | "success" | "warning" | "danger";

export interface ToastOptions {
  title: React.ReactNode;
  description?: React.ReactNode;
  tone?: StatusTone;
  /** ms before it closes; 0 keeps it until dismissed (default 4000, danger 6000, with an action or undo 8000). */
  duration?: number;
  action?: { label: string; onClick: () => void };
  /** Reverses what just happened: shows the locale's "Hoàn tác" button (`undo`), runs this, closes the toast. Every
   *  destructive action offers it; a dangerous one also asks first with `confirmDelete` / `confirmDialog`. */
  undo?: () => void;
  /** With `undo`: runs once when the undo window closes without an undo (timeout, dismissed, evicted, the page changed,
   *  and on `pagehide`: tab close or reload). It is **best effort and fire-and-forget**: a closing page cannot wait for
   *  it, so send with `fetch(url, { keepalive: true })` or `navigator.sendBeacon`, never await it. The robust pattern is
   *  to **commit first** (a soft delete on the server when the user acts) and let `undo` restore on the server; then a
   *  missed `onCommit` only leaves a soft-deleted row. `undo` must restore on the server too, not only in local state:
   *  it can run after the component that showed the toast is gone. */
  onCommit?: () => void;
  /** Work in progress: a spinner in place of the tone icon and no auto-dismiss, until `updateToast` settles it
   *  (`toast.promise` does that). */
  pending?: boolean;
}

/** What the `toast.success|error|warning|info|undo` helpers take after the title: a duration in ms or options. */
export type ToastExtras = number | Omit<ToastOptions, "title" | "tone">;

interface ToastItem extends ToastOptions {
  id: number;
  /** Bumped by `updateToast`: the card remounts (timer restarts, the right live region announces it), the id stays. */
  rev: number;
  /** When it was shown (ms): a route change right after it is the action's own navigation and keeps an undo toast. */
  at: number;
  /** Closed (and committed) already, still on screen for the banner's exit animation (touch devices and phone widths only); removed after TOAST_EXIT_MS. */
  leaving?: boolean;
}

/** How long a banner takes to leave upward before it is removed (ms). */
const TOAST_EXIT_MS = 220;
/** Below sm the toast is a banner (the same 40rem as `semi-touch:`), and so it is on a touch device at any width. */
const NARROW = "(width < 40rem)";
const banner = () => typeof window !== "undefined" && (!!window.matchMedia?.(NARROW)?.matches || isTouchDevice());
/** A banner that animates out: not under reduced motion (otherwise it is removed at once, as on desktop). */
const animatedExit = () => banner() && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** A navigation within this long of an undo toast being shown is that action's own (delete, then `router.push(list)`). */
export const TOAST_NAV_GRACE = 2000;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Removes toasts and, for an undo toast that closes without being undone, commits it (`onCommit`). */
function drop(all: ToastItem[], undone = false) {
  const gone = all.filter((t) => !t.leaving);
  if (!gone.length) return;
  const ids = new Set(gone.map((t) => t.id));
  if (animatedExit()) {
    // a banner leaves upward first; its callbacks run now, the card goes when the animation has played
    items = items.map((t) => (ids.has(t.id) ? { ...t, leaving: true } : t));
    setTimeout(() => {
      items = items.filter((t) => !ids.has(t.id));
      emit();
    }, TOAST_EXIT_MS + 40);
  } else items = items.filter((t) => !ids.has(t.id));
  emit();
  if (!undone) for (const t of gone) if (t.undo) t.onCommit?.();
}

const actionable = (t: ToastOptions) => !!(t.undo || t.action || t.onCommit);

function show(opts: ToastOptions): number {
  const id = nextId++;
  // success is shown once: the same plain text (same tone and description) still on screen is replaced, never stacked.
  // A toast with undo or an action is never merged: each one carries its own callback.
  const same = (t: ToastItem) =>
    typeof opts.title === "string" && !opts.pending && !t.pending && !actionable(opts) && !actionable(t) &&
    t.title === opts.title && (t.tone ?? "info") === (opts.tone ?? "info") && t.description === opts.description;
  const live = items.filter((t) => !t.leaving);
  const merged = live.filter(same);
  const kept = live.filter((t) => !same(t));
  const next = [...kept, { id, rev: 0, at: Date.now(), ...opts }];
  const evicted = next.slice(0, Math.max(0, next.length - 4));
  items = [...items.filter((t) => t.leaving), ...next.slice(-4)];
  emit();
  for (const t of [...merged, ...evicted]) if (t.undo) t.onCommit?.();
  listenPageHide();
  return id;
}

const extras = (x?: ToastExtras) => (typeof x === "number" ? { duration: x } : x ?? {});

type Kind = (title: React.ReactNode, opts?: ToastExtras) => number;

export interface ToastPromiseMessages<T> {
  /** After this many ms (default 30000; 0 waits for ever) a promise that has not settled turns its toast into the
   *  neutral "Vẫn đang xử lý…" (locale `stillWorking`, not an error: the work may still succeed) and closes on its
   *  normal timer. A rejection always shows `error`; a result that arrives later updates the toast if it is still showing. */
  timeout?: number;
  loading: React.ReactNode;
  success: React.ReactNode | ((value: T) => React.ReactNode);
  error: React.ReactNode | ((error: unknown) => React.ReactNode);
}

interface ToastApi {
  (opts: ToastOptions): number;
  /** Done, and not on screen: `toast.success("Đã sao chép")`. Shown once and never as a modal. */
  success: Kind;
  /** Failed: `toast.error("Không lưu được", { description })` (tone danger, announced assertively). */
  error: Kind;
  warning: Kind;
  info: Kind;
  /** A destructive action that already happened: `toast.undo("Đã xoá 3 dòng", restore)` shows "Hoàn tác" for 8 s. */
  undo: (title: React.ReactNode, onUndo: () => void, opts?: ToastExtras) => number;
  /** Follow a promise: a spinner toast, then success or danger in the same place. Resolves to the promise's value. */
  promise: <T>(promise: Promise<T>, msgs: ToastPromiseMessages<T>) => Promise<T>;
}

export const toast: ToastApi = Object.assign((opts: ToastOptions) => show(opts), {
  success: (title: React.ReactNode, o?: ToastExtras) => show({ title, tone: "success", ...extras(o) }),
  error: (title: React.ReactNode, o?: ToastExtras) => show({ title, tone: "danger", ...extras(o) }),
  warning: (title: React.ReactNode, o?: ToastExtras) => show({ title, tone: "warning", ...extras(o) }),
  info: (title: React.ReactNode, o?: ToastExtras) => show({ title, tone: "info", ...extras(o) }),
  undo: (title: React.ReactNode, undo: () => void, o?: ToastExtras) => show({ title, tone: "success", undo, ...extras(o) }),
  promise: <T,>(promise: Promise<T>, m: ToastPromiseMessages<T>): Promise<T> => {
    const id = show({ title: m.loading, tone: "info", pending: true, duration: 0 });
    const settle = (title: React.ReactNode, tone: StatusTone) => {
      clearTimeout(timer);
      updateToast(id, { title, tone, pending: false, duration: undefined });
    };
    const fail = (e: unknown) => settle(typeof m.error === "function" ? (m.error as (e: unknown) => React.ReactNode)(e) : m.error, "danger");
    const limit = m.timeout ?? 30000;
    const timer = limit > 0 ? setTimeout(() => updateToast(id, { title: <StillWorking />, tone: "info", pending: false, duration: undefined }), limit) : undefined;
    promise.then((v) => settle(typeof m.success === "function" ? (m.success as (v: T) => React.ReactNode)(v) : m.success, "success"), fail);
    return promise;
  },
});

/** Change a toast that is still showing (title, tone, …); its timer restarts. Does nothing once it is closed. */
export function updateToast(id: number, patch: Partial<ToastOptions>) {
  if (!items.some((t) => t.id === id && !t.leaving)) return;
  items = items.map((t) => (t.id === id ? { ...t, ...patch, id, rev: t.rev + 1 } : t)); // same id: updates and dismissToast(id) keep working
  emit();
}

/** Closes a toast. An undo toast closed this way commits (`onCommit`). */
export function dismissToast(id: number) {
  drop(items.filter((t) => t.id === id));
}

/** A route change closes the undo windows of the page that is gone (their `onCommit` runs), except the one the action
 *  itself started: a toast shown within TOAST_NAV_GRACE before the change stays (delete on a detail page, then
 *  `router.push(list)`). */
function dropUndo() {
  const now = Date.now();
  drop(items.filter((t) => t.undo && now - t.at > TOAST_NAV_GRACE));
}

// Tab close and reload: the undo windows end with the page, so their onCommit runs (best effort, see ToastOptions.onCommit)
let listening = false;
function listenPageHide() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pagehide", () => drop(items.filter((t) => t.undo)));
}

/** The "still working" text of a promise toast that timed out, in the provider's language. */
function StillWorking() {
  return <>{useSemiLocale().stillWorking}</>;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Icon + text colour per status tone (shared by Toast and Alert). */
export const STATUS_ICON: Record<StatusTone, { icon: IconName; fg: string; surface: string }> = {
  info: { icon: "info", fg: "text-info-fg", surface: "bg-info-bg border-info-border" },
  success: { icon: "check", fg: "text-success-fg", surface: "bg-success-bg border-success-border" },
  warning: { icon: "alert", fg: "text-warning-fg", surface: "bg-warning-bg border-warning-border" },
  danger: { icon: "alert", fg: "text-danger-fg", surface: "bg-danger-bg border-danger-border" },
};

/** A swipe up of at least this far (px), or a flick of at least `FLICK` px/ms over `FLICK_MIN` px, dismisses a banner. */
const SWIPE_DISMISS = 40;
const FLICK = 0.45;
const FLICK_MIN = 10;
/** Where a banner goes when it leaves (also in styles/base-global.css): above the screen, past the safe area. */
const AWAY = "translateY(calc(-100% - 2rem - env(safe-area-inset-top, 0px)))";

function ToastCard({ item, scale }: { item: ToastItem; scale: number }) {
  const t = useSemiLocale();
  const tone = item.tone ?? "info";
  const base = item.pending ? 0 : item.duration ?? (item.action || item.undo ? 8000 : tone === "danger" ? 6000 : 4000);
  const ms = base * scale;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // paused while pointed at, touched or while keyboard focus is inside (WCAG 2.2.1: time to reach the action and read)
  const hold = useRef({ pointer: false, focus: false, touch: false });
  const start = () => {
    if (timer.current) clearTimeout(timer.current);
    const h = hold.current;
    if (ms > 0 && !h.pointer && !h.focus && !h.touch) timer.current = setTimeout(() => dismissToast(item.id), ms);
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  const set = (k: "pointer" | "focus" | "touch", on: boolean) => {
    hold.current[k] = on;
    if (on) stop();
    else start();
  };
  useEffect(() => {
    start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Swipe up to dismiss (a banner: a touch device, a phone width; a finger or a pen): the card follows the finger, a distance or a flick closes it, anything
  // less springs back. Direct style writes, no re-render per move. The close button stays for keyboard and screen readers.
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; skip: boolean; at: { y: number; t: number }[] } | null>(null);
  const settle = (el: HTMLElement) => {
    el.style.transition = "transform 260ms cubic-bezier(0.2, 0.9, 0.25, 1)";
    el.style.transform = "";
    window.setTimeout(() => (el.style.transition = ""), 280);
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" || !e.isPrimary || !banner() || item.leaving) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, skip: false, at: [{ y: e.clientY, t: e.timeStamp }] };
    set("touch", true);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = card.current;
    if (!d || !el || d.id !== e.pointerId || d.skip) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dy >= 0 || Math.abs(dx) > Math.abs(dy)) {
        d.skip = true; // not an upward swipe: a tap or something else
        return;
      }
      d.on = true;
      el.setPointerCapture(e.pointerId);
      el.style.transition = "none";
    }
    d.at.push({ y: e.clientY, t: e.timeStamp });
    if (d.at.length > 6) d.at.shift();
    el.style.transform = `translateY(${dy < 0 ? dy : Math.min(14, dy * 0.25)}px)`; // a pull down resists
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = card.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    set("touch", false);
    if (!d.on || !el) return;
    const first = d.at[0];
    const last = d.at[d.at.length - 1];
    const dy = last.y - d.y;
    const v = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0; // px/ms, up is negative
    if (e.type !== "pointercancel" && (dy <= -SWIPE_DISMISS || (v <= -FLICK && dy <= -FLICK_MIN))) {
      el.style.transition = `transform ${TOAST_EXIT_MS}ms cubic-bezier(0.4, 0, 1, 1)`;
      el.style.transform = AWAY;
      dismissToast(item.id);
    } else settle(el);
  };
  const s = STATUS_ICON[tone];
  const act = item.undo ? { label: t.undo, onClick: item.undo } : item.action;
  return (
    <div
      ref={card}
      data-semi="ToastHost.Toast"
      data-toast-id={item.id}
      data-rev={item.rev}
      data-leaving={item.leaving ? "" : undefined}
      aria-hidden={item.leaving || undefined}
      inert={item.leaving || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerEnter={() => set("pointer", true)}
      onPointerLeave={() => set("pointer", false)}
      onFocus={() => set("focus", true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) set("focus", false);
      }}
      className="semi-toast pointer-events-auto w-full sm:not-touch:w-[360px] sm:touch:max-w-md bg-panel border border-line rounded-card shadow-overlay p-3 flex items-start gap-2.5"
    >
      <span className={cn("mt-px w-6 h-6 rounded-control border flex items-center justify-center shrink-0", s.surface, s.fg)}>
        {item.pending ? <Spinner className="icon-sm" /> : <Icon name={s.icon} filled size="sm" />}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-ui font-medium text-strong">{item.title}</div>
        {item.description && <div className="text-ui text-muted mt-0.5">{item.description}</div>}
        {act && (
          <button
            type="button"
            data-toast-action
            onClick={() => {
              act.onClick();
              if (item.undo) drop([item], true); // undone: nothing to commit
              else dismissToast(item.id);
            }}
            className={cn("mt-1.5 semi-touch:mt-0 inline-flex items-center min-h-6 min-w-6 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) text-ui font-medium text-strong hover:text-strong transition cursor-pointer rounded-chip", FOCUS_RING)}
          >
            {act.label}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label={t.dismiss}
        onClick={() => dismissToast(item.id)}
        className={cn("w-6 h-6 semi-touch:size-(--semi-touch-target) semi-touch:-my-2.5 semi-touch:-mr-2.5 rounded-control text-muted hover:text-strong hover:bg-raised flex items-center justify-center transition shrink-0 cursor-pointer", FOCUS_RING)}
      >
        <Icon name="close" size="sm" />
      </button>
    </div>
  );
}

const EMPTY: ToastItem[] = [];

/** Toast stack: top on a touch device (any width) and below sm, bottom-right with a fine pointer from sm. */
export interface ToastHostProps {
  /** Keyboard shortcut that focuses the newest toast's action (default "Alt+T"; `false` turns it off). Modifiers
   *  `Alt` `Ctrl` `Shift` `Meta` plus one letter. It is ignored while typing (inputs, textareas, contenteditable) and
   *  during IME composition. Firefox on Windows and Linux may open its Alt menu bar on Alt+letter; choose
   *  `"Ctrl+Alt+T"` or turn it off there. */
  hotkey?: string | false;
  /** Multiplies every auto-dismiss time (WCAG 2.2.1, "time to read"): 2 doubles them, for a product whose users read
   *  slowly or use a screen magnifier. Default 1; 0 keeps every toast until it is dismissed. */
  durationScale?: number;
  /** Name of the notification region (default: locale `notifications`, "Thông báo"). Change it when a page section has
   *  the same name, e.g. a "Thông báo" settings group, so the two landmarks can be told apart. */
  label?: string;
}

/**
 * Closes the undo windows when the route changes (their onCommit runs); the first render is not a change.
 * Kept apart from ToastHost because usePathname() suspends while a dynamic route is prerendered: here it is wrapped in
 * its own <Suspense>, so an app never needs one around ToastHost and the toast stack always renders (#82).
 */
function RouteWatcher() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else dropUndo();
  }, [path]);
  return null;
}

export function ToastHost({ label, durationScale = 1, hotkey = "Alt+T" }: ToastHostProps = {}) {
  const t = useSemiLocale();
  const region = useRef<HTMLElement>(null);
  useEffect(() => keepUsable(region.current), []);
  // the hotkey moves keyboard focus to the newest toast's action (it then stays open: focus pauses the timer), so a keyboard user can reach Hoàn tác in time
  useEffect(() => {
    if (hotkey === false) return;
    const parts = hotkey.toLowerCase().split("+").map((p) => p.trim());
    const key = parts[parts.length - 1];
    const want = { alt: parts.includes("alt"), ctrl: parts.includes("ctrl"), shift: parts.includes("shift"), meta: parts.includes("meta") };
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey !== want.alt || e.ctrlKey !== want.ctrl || e.shiftKey !== want.shift || e.metaKey !== want.meta) return;
      if (e.key.toLowerCase() !== key && e.code !== `Key${key.toUpperCase()}`) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName))) return;
      const cards = [...(region.current?.querySelectorAll<HTMLElement>("[data-toast-id]") ?? [])];
      const newest = cards.sort((x, y) => Number(y.dataset.toastId) - Number(x.dataset.toastId))[0];
      const act = newest?.querySelector<HTMLElement>("[data-toast-action]") ?? newest?.querySelector<HTMLElement>("button");
      if (act) {
        e.preventDefault();
        act.focus();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [hotkey]);
  const list = useSyncExternalStore(subscribe, () => items, () => EMPTY);
  // two sibling live regions, never nested: danger toasts are assertive, the rest polite; cards carry no live role
  const col = "flex flex-col gap-2 items-stretch sm:not-touch:items-end sm:touch:items-center empty:hidden";
  return (
    <>
      <Suspense fallback={null}>
        <RouteWatcher />
      </Suspense>
      <section
        data-semi="ToastHost"
        ref={region}
        aria-keyshortcuts={hotkey || undefined}
        aria-label={label ?? t.notifications}
        className="fixed z-toast inset-x-0 top-0 sm:not-touch:top-auto sm:not-touch:bottom-0 sm:not-touch:left-auto sm:not-touch:right-[min(max(var(--semi-chat-dock,0px),var(--semi-float-dock,0px)),calc(100vw-22rem))] p-3 sm:not-touch:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col gap-2 items-stretch sm:not-touch:items-end pointer-events-none"
      >
        <div aria-live="assertive" className={col}>
          {list.filter((it) => it.tone === "danger").map((item) => (
            <ToastCard key={`${item.id}:${item.rev}`} item={item} scale={durationScale} />
          ))}
        </div>
        <div aria-live="polite" className={col}>
          {list.filter((it) => it.tone !== "danger").map((item) => (
            <ToastCard key={`${item.id}:${item.rev}`} item={item} scale={durationScale} />
          ))}
        </div>
      </section>
    </>
  );
}
