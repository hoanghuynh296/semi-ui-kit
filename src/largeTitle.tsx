"use client";

// A large page title that collapses into the top bar on touch (#246). The page's h1 is the only heading; the bar draws an
// aria-hidden copy of its text that fades in (opacity only) once the h1 has gone under the bar. The two meet in a scope:
// AppShell has one, a frame of its own wraps its bar and page in `LargeTitleScope`.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { TABLET_QUERY } from "./shellTitle";
import { cn } from "../styles/utils";

/** The condition of `semi-large:` (styles/base-global.css). */
const LARGE_TITLE_QUERY = "(width < 40rem)";
/** The bar takes over while the last strip of the heading (under its baseline) still shows. */
const EARLY_PX = 8;

/** What the bar draws (internal). `null`: no large title on screen, also on desktop and in the server HTML. */
export type LargeTitleState = {
  /** The bar's copy. */
  text: string;
  /** The heading's own text. */
  heading: string;
  /** The heading has gone under the bar. */
  collapsed: boolean;
  /** The title is a large one on touch: the bar shows its copy once collapsed. Else the current crumb comes back. */
  bar: boolean;
  /** The record's state, marked beside the copy too. */
  state?: RecordState;
} | null;

const sameState = (a?: RecordState, b?: RecordState) => a?.label === b?.label && a?.tone === b?.tone && a?.icon === b?.icon;

export class LargeTitleStore {
  bar: HTMLElement | null = null;
  /** AppShell's thin bar on a phone under the tab bar (C-105): the bar there, the route header being hidden. */
  phoneBar: HTMLElement | null = null;
  private state: LargeTitleState = null;
  /** The large titles on screen, oldest first: the newest has the bar, and when it goes the one before has it again. */
  private titles = new Map<object, NonNullable<LargeTitleState>>();
  private subs = new Set<() => void>();
  /** The drawn sticky rows (search, tabs) under this bar: with one, a phone's bar has no title (stickyRow.tsx). */
  private rows = new Set<object>();
  hasRow = () => this.rows.size > 0;
  setRow(owner: object, on: boolean) {
    if (this.rows.has(owner) === on) return;
    if (on) this.rows.add(owner);
    else this.rows.delete(owner);
    this.subs.forEach((fn) => fn());
  }
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  get = () => this.state;
  put(owner: object, next: LargeTitleState) {
    if (next) this.titles.set(owner, next);
    else this.titles.delete(owner);
    const top = [...this.titles.values()].pop() ?? null;
    const now = this.state;
    if (now === top || (now && top && now.text === top.text && now.heading === top.heading && now.collapsed === top.collapsed && now.bar === top.bar && sameState(now.state, top.state))) return;
    this.state = top;
    this.subs.forEach((fn) => fn());
  }
  setBar = (el: HTMLElement | null) => {
    this.bar = el;
  };
  setPhoneBar = (el: HTMLElement | null) => {
    this.phoneBar = el;
  };
  /** The bar that is on screen: the thin one while it is drawn. */
  onScreen = () => (this.phoneBar?.getClientRects().length ? this.phoneBar : this.bar);
}

/** Internal: the scope (`LargeTitleScope`). */
export const LargeTitleContext = createContext<LargeTitleStore | null>(null);

const noSub = () => () => {};
const none = () => null;
const no = () => false;

/** Whether a sticky row is on screen under the bar. */
export function useHasStickyRow() {
  const store = useContext(LargeTitleContext);
  return useSyncExternalStore(store?.subscribe ?? noSub, store?.hasRow ?? no, no);
}

/** Whether `semi-large:` holds, for what differs in the DOM (DetailOverlay, which has no server HTML: false there). */
export function useLargeTitleOn(enabled: boolean) {
  const subscribe = useCallback(
    (fn: () => void) => {
      if (!enabled) return () => {};
      const mq = window.matchMedia?.(LARGE_TITLE_QUERY); // not in jsdom
      mq?.addEventListener("change", fn);
      return () => mq?.removeEventListener("change", fn);
    },
    [enabled],
  );
  return useSyncExternalStore(subscribe, () => enabled && !!window.matchMedia?.(LARGE_TITLE_QUERY).matches, () => false);
}

/** The bar's side: what to draw, and the ref of the bar's element. `own`: a store that is not the scope's. */
export function useLargeTitleBar(own?: LargeTitleStore) {
  const scope = useContext(LargeTitleContext);
  const store = own ?? scope;
  return { large: useSyncExternalStore<LargeTitleState>(store?.subscribe ?? noSub, store?.get ?? none, none), barRef: store?.setBar };
}

const plain = (s: string) => s.replace(/\s+/g, " ").trim();
/**
 * The page's side: a ref for the one heading, which is watched and reported to the bar. `text` is the bar's copy;
 * without it the heading's own text. Every title is watched on every width (the bar hides its crumb while it shows);
 * `bar`: it is also a large title, copied into the bar on touch. `own`: as above. `tablet`: the large title of a page with a parent
 * on a tablet (md up to below xl, E9): the bar takes its copy in that range instead of below 640px.
 */
export function useLargeTitle(enabled: boolean, text?: string, own?: LargeTitleStore, bar = true, state?: RecordState, tablet = false) {
  const scope = useContext(LargeTitleContext);
  const store = own ?? scope;
  const label = useRef(text);
  const mark = useRef(state);
  const report = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    label.current = text;
    mark.current = state;
    report.current?.();
  }, [text, state?.label, state?.tone, state?.icon]);
  useEffect(() => {
    if (enabled && bar && !store && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui largeTitle: no bar to collapse into. Use it inside AppShell (with its route header), or wrap your RouteHeader and page in <LargeTitleScope>.");
  }, [enabled, bar, store]);

  return useCallback(
    (el: HTMLElement | null) => {
      if (!enabled || !store || !el) return;
      const owner = {};
      const mq = window.matchMedia?.(tablet ? TABLET_QUERY : LARGE_TITLE_QUERY);
      if (!mq) return;
      let io: IntersectionObserver | null = null;
      let cover = 0;
      let collapsed = false;

      const drawn = () => el.getClientRects().length > 0;
      const put = () => {
        const heading = plain(el.textContent ?? "");
        const copy = plain(label.current ?? "") || heading;
        // not a heading that is not drawn, not one in a dialog of its own (the bar is behind it)
        const on = copy && drawn() && el.closest('[role="dialog"]') === (store.onScreen() ?? el).closest('[role="dialog"]');
        store.put(owner, on ? { text: copy, heading, collapsed, bar: bar && mq.matches, state: mark.current } : null);
      };
      /** False when the observer was made anew: its first answer comes next. */
      const watch = () => {
        put();
        // in a pane or tab that is kept but hidden: what it was is forgotten, and it is watched anew once it is back
        if (!drawn()) {
          collapsed = false;
          cover = -1;
          return false;
        }
        // how much of the screen's top the bar covers now (a sticky bar may first scroll up to it)
        const next = Math.max(0, Math.ceil(store.onScreen()?.getBoundingClientRect().bottom ?? 0)) + EARLY_PX;
        if (io && next === cover) return true;
        io?.disconnect();
        cover = next;
        // the window, whatever scrolls: what a scroller cuts off does not intersect it either. A title further down counts
        // as on screen, so a jump from there to past it is seen (in a scroller: engines with scrollMargin)
        io = new IntersectionObserver(
          (entries) => {
            if (!watch()) return;
            const { isIntersecting, boundingClientRect: box, rootBounds } = entries[entries.length - 1];
            collapsed = !isIntersecting && !!rootBounds && box.top < rootBounds.top + window.innerHeight / 2; // above, not further down
            put();
          },
          { root: document, rootMargin: `-${cover}px 0px 100000px 0px`, scrollMargin: "0px 0px 100000px 0px" } as IntersectionObserverInit,
        );
        io.observe(el);
        return false;
      };
      const onChange = () => void watch();

      report.current = put;
      onChange();
      // the heading goes or comes back with its pane or tab; the bar's place (a rotation, a bar that mounts later); the text
      const ro = new ResizeObserver(onChange);
      ro.observe(el);
      ro.observe(document.documentElement);
      const mo = new MutationObserver(put);
      mo.observe(el, { childList: true, characterData: true, subtree: true });
      mq.addEventListener("change", onChange);
      return () => {
        mq.removeEventListener("change", onChange);
        ro.disconnect();
        mo.disconnect();
        io?.disconnect();
        io = null;
        if (report.current === put) report.current = null;
        store.put(owner, null);
      };
    },
    [enabled, bar, store, tablet],
  );
}

/** The bar's copy of the title: one line, cut with an ellipsis, out of the accessibility tree; only its opacity changes. */
export function BarTitle({ large, className }: { large: NonNullable<LargeTitleState>; className?: string }) {
  return (
    <span
      aria-hidden
      data-bar-title=""
      className={cn(
        "flex items-center min-w-0 text-lead font-semibold text-strong pointer-events-none motion-safe:[transition:opacity_var(--motion-hover)]",
        large.collapsed && large.bar ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {/* semi-marks gives the line room at its top only; the same room at its bottom keeps the box centred in the bar (#295) */}
      <span className="min-w-0 truncate semi-marks pb-(--semi-marks) -mb-(--semi-marks)">{large.text}</span>
      {large.state && <StateMark state={large.state} size="sm" className="ml-1.5" />}
    </span>
  );
}
