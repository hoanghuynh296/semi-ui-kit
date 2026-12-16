"use client";

// Internal (not exported from index): the round float buttons of a phone (docs/DESIGN_SYSTEM.md §14, "Float button"):
// AppShell's `header.floatAction` and a minimised floating chat, one stack at the bottom right above the page's bottom
// bars. Below md only, and hidden while the screen is a full screen of its own, a dialog or sheet is open, a chat is
// open, or the on-screen keyboard is up.
import React, { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBottomClearance } from "./bottomClearance";
import { keyboardInset } from "./formGuard";
import { Icon, type IconName } from "./Icon";
import { hasPhysicalKeyboard } from "./keyboard";
import { isPhone, subscribePhone } from "./phoneQuery";
import { cn, FOCUS_RING } from "../styles/utils";

/** The app's main header action (AppShell `header.floatAction`): a header button from md, a float button on phones. */
export interface ShellFloatAction {
  /** The button's text in the header, and the float button's accessible name ("Trợ lý", "Soạn thư"). */
  label: string;
  icon: IconName;
  onClick?: () => void;
  /** A route instead of `onClick`. On that route the float button is not shown. */
  href?: string;
  /**
   * The action opens the app's assistant: the `ChatPanel` / `AIChat` without `scope`. While that chat is minimised on a
   * phone this one button stands for it, and pressing it brings the chat back instead of calling `onClick`.
   */
  opensChat?: boolean;
}

// ─── The stack ───────────────────────────────────────────────────────────────────────────────────────────────────

type Entry = { id: string; opensChat?: boolean; main?: boolean; chat?: { appWide: boolean; restore: () => void } };
type State = { entries: Entry[]; focus: string | null };
const EMPTY: State = { entries: [], focus: null };
let state = EMPTY;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((cb) => cb());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const useStack = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);

/** The app-wide chat the main action stands for. */
const claimed = (entries: Entry[]) => (entries.some((e) => e.main && e.opensChat) ? entries.find((e) => e.chat?.appWide) : undefined);
/** Bottom to top: the main action, then the minimised chats in the order they came down. */
const stacked = (entries: Entry[]) => {
  const taken = claimed(entries);
  return [...entries.filter((e) => e.main), ...entries.filter((e) => !e.main && e !== taken)];
};

function add(entry: Entry) {
  set({ ...state, entries: [...state.entries.filter((e) => e.id !== entry.id), entry] });
  return () => set({ entries: state.entries.filter((e) => e.id !== entry.id), focus: state.focus === entry.id ? null : state.focus });
}

/** A minimised chat hands focus to the button that stands for it, once that button shows. */
export function focusChatFloat(chatId: string) {
  const { entries } = state;
  const main = claimed(entries)?.id === chatId ? entries.find((e) => e.main) : undefined;
  set({ ...state, focus: main?.id ?? chatId });
}

// ─── What covers them ────────────────────────────────────────────────────────────────────────────────────────────

/** `screen`: a full screen of its own. `layer`: something over the page for now. `over`: shown above a screen that keeps the tab bar. */
type Cover = "screen" | "layer" | "over" | null;

/** A screen of its own on a phone: where the tab bar is hidden too (styles/base-global.css), and drawer mode alike. */
const SCREENS = [
  "[data-shell-column][data-shell-record]:not(:has([data-list-reader]))",
  "[data-shell-column]:has([data-form-screen]):not(:has([data-page-subnav]))",
  '[data-shell-column][data-shell-deeper]:has([data-form-actions="page"], [data-form-actions="header"]):not(:has([data-page-subnav]))',
  "body:not(:has([data-app-shell])) [data-form-screen]",
];
const LAYERS = [
  '[role="dialog"]:not([data-semi-chat])',
  '[role="alertdialog"]',
  '[aria-modal="true"]',
  "[data-more-sheet]",
  '[data-semi-floating][role="menu"]',
  '[data-semi-floating] [role="menu"]',
  '[data-semi-floating][role="listbox"]',
  '[data-semi-floating] [role="listbox"]',
  "[data-chat-open]",
].join(",");
const TYPED =
  'textarea,input:not([type="button"],[type="checkbox"],[type="color"],[type="file"],[type="image"],[type="radio"],[type="range"],[type="reset"],[type="submit"]),[contenteditable=""],[contenteditable="true"]';

const onScreen = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
const found = (selector: string) => [...document.querySelectorAll(selector)].filter(onScreen);

function keyboardUp(): boolean {
  const vv = window.visualViewport;
  if (vv && keyboardInset(vv, window.innerHeight)) return true;
  const el = document.activeElement;
  // Android resizes the page for its keyboard, so a focused field on a touch device counts by itself
  return Boolean(!hasPhysicalKeyboard() && el?.matches(TYPED) && !el.hasAttribute("readonly"));
}

function cover(): Cover {
  if (SCREENS.some((s) => found(s).length) || (window.matchMedia("(width < 41.5rem)").matches && found("[data-list-reader][data-reader-open]").length)) return "screen";
  const layers = found(LAYERS);
  if (layers.some((el) => !el.closest("[data-keeps-tab-bar]")) || keyboardUp()) return "layer";
  return layers.length ? "over" : null;
}

function useCover(): Cover {
  const [now, setNow] = useState<Cover>("layer");
  useLayoutEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      setNow(cover());
    };
    const soon = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    const mo = new MutationObserver(soon);
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ["class", "style", "hidden", "role", "aria-modal", "data-chat-open", "data-reader-open", "data-shell-record", "data-shell-deeper"],
    });
    const events = ["focusin", "focusout", "transitionend", "animationend"] as const;
    events.forEach((e) => document.addEventListener(e, soon));
    window.addEventListener("resize", soon);
    window.visualViewport?.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      events.forEach((e) => document.removeEventListener(e, soon));
      window.removeEventListener("resize", soon);
      window.visualViewport?.removeEventListener("resize", soon);
    };
  }, []);
  return now;
}

// The room the buttons take, on <html>: `--semi-float-inset` ends every page scroll clear of them (base-global.css),
// `--semi-float-dock` keeps the toasts of a wide phone beside them.
const rooms = new Map<string, boolean>();
function room(id: string, takes: boolean | null) {
  if (takes === null) rooms.delete(id);
  else rooms.set(id, takes);
  const count = [...rooms.values()].filter(Boolean).length;
  const root = document.documentElement.style;
  if (count) {
    root.setProperty("--semi-float-inset", `${count * STEP + 8}px`);
    root.setProperty("--semi-float-dock", "72px");
  } else {
    root.removeProperty("--semi-float-inset");
    root.removeProperty("--semi-float-dock");
  }
}

// ─── The button ──────────────────────────────────────────────────────────────────────────────────────────────────

/** A button (56px) and the gap above it. */
const STEP = 68;

function FloatButton({ id, label, icon, href, onPress, popup }: { id: string; label: string; icon: IconName; href?: string; onPress?: () => void; popup?: boolean }) {
  const { entries, focus } = useStack();
  const ref = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  const index = stacked(entries).findIndex((e) => e.id === id);
  const covered = useCover();
  const shown = covered === null || covered === "over";
  const clear = useBottomClearance(ref, index >= 0);
  // what the button opened gives focus back to it: it was hidden then, so the opener could not
  const pressed = useRef(false);
  const hidden = useRef(false);

  useEffect(() => {
    room(id, index >= 0 && covered !== "screen");
    return () => room(id, null);
  }, [id, index, covered]);

  useLayoutEffect(() => {
    if (!shown) {
      hidden.current = true;
      return;
    }
    // focus is nowhere: on the body, or left in the chat that is on its way out
    const lost = document.activeElement === document.body || Boolean(document.activeElement?.closest("[inert]"));
    const back = pressed.current && hidden.current && lost;
    if (focus !== id && !back) return;
    ref.current?.focus({ preventScroll: true });
    pressed.current = hidden.current = false;
    if (focus === id) set({ ...state, focus: null });
  }, [shown, focus, id]);

  if (index < 0) return null;
  const props = {
    ref,
    "data-float-button": "",
    "aria-label": label,
    "aria-haspopup": popup ? ("dialog" as const) : undefined,
    onClick: () => {
      pressed.current = true;
      hidden.current = false;
      onPress?.();
    },
    style: { bottom: `calc(max(${clear}px, env(safe-area-inset-bottom)) + ${16 + index * STEP}px)` },
    // neutral, never the brand fill: the page keeps its one brand button
    className: cn(
      "md:hidden print:hidden fixed right-[max(1rem,env(safe-area-inset-right))] size-14 rounded-full flex items-center justify-center cursor-pointer",
      "bg-inverted text-on-inverted shadow-overlay motion-safe:active:scale-(--motion-press) motion-safe:[transition:transform_var(--motion-hover),scale_var(--motion-hover)]",
      covered === "over" ? "z-[calc(var(--z-modal)+1)]" : "z-drawer",
      !shown && "invisible",
      FOCUS_RING,
    ),
    children: <Icon name={icon} size="lg" />,
  };
  return createPortal(href ? <Link {...props} href={href} /> : <button {...props} type="button" />, document.body);
}

/** The button of a minimised chat on a phone; none of its own where the shell's main action stands for it. */
export function ChatFloat({ id, label, icon, appWide, onRestore }: { id: string; label: string; icon: IconName; appWide: boolean; onRestore: () => void }) {
  const restore = useRef(onRestore);
  restore.current = onRestore;
  useEffect(() => add({ id, chat: { appWide, restore: () => restore.current() } }), [id, appWide]);
  return <FloatButton id={id} label={label} icon={icon} onPress={() => restore.current()} popup />;
}

/** AppShell's `header.floatAction` on a phone. */
export function MainFloat({ action }: { action: ShellFloatAction }) {
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  return phone ? <PhoneMain action={action} /> : null;
}

const pathOf = (path: string) => path.split(/[?#]/)[0].replace(/\/+$/, "");

function PhoneMain({ action }: { action: ShellFloatAction }) {
  const id = useId();
  const path = usePathname();
  const chat = claimed(useStack().entries)?.chat;
  const here = action.href !== undefined && pathOf(path ?? "") === pathOf(action.href);
  useEffect(() => (here ? undefined : add({ id, main: true, opensChat: action.opensChat })), [id, here, action.opensChat]);
  return (
    <FloatButton
      id={id}
      label={action.label}
      icon={action.icon}
      href={chat ? undefined : action.href}
      onPress={chat ? chat.restore : action.onClick}
      popup={action.opensChat}
    />
  );
}
