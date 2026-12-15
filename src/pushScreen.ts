"use client";

// Internal (not exported from the package): iOS's push and pop of a phone's pushed screen (docs/DESIGN_SYSTEM.md §4g "Pushed
// screens", TOKENS.md "Motion"; numbers measured on iOS Settings in the Simulator, round 113z). The new screen slides in from
// the right edge over the old one, which moves `--push-parallax` left and dims by `--push-dim`; leaving reverses it. The
// work is CSS (`styles/base-global.css`, `[data-push]` / `[data-push-under]`); this file only decides whether it plays and
// puts the attributes on for the length of the animation. Nothing plays unless the person turned "Hiệu ứng chuyển trang" on
// (reduced motion forces it off), the width is a phone's, and the Back is not one the browser already animated.
import { useLayoutEffect, useRef } from "react";
import { closedByBrowser } from "./browserBack";
import { pageMotionActive } from "./pageMotion";

const PHONE = "(width < 48rem)";
/** Longer than the longest token (`--motion-pop`, 380ms): the animation's own end normally comes first. */
const FALLBACK_MS = 700;

export const isPhoneWidth = () => typeof window !== "undefined" && (window.matchMedia?.(PHONE).matches ?? false);

/**
 * Does a push / pop play now: a phone, the setting on (reduced motion off), and no Back the browser already animated (the
 * back swipe slid the page itself, `closedByBrowser()`: a second slide of ours would show the screen leave twice).
 */
export const pushPlays = () => isPhoneWidth() && pageMotionActive() && !closedByBrowser();

let stopCurrent: (() => void) | null = null;

/**
 * Plays one push (`"in"`) or pop (`"out"`): `top` is the pushed screen, `under` the screen beneath it (null when there is
 * none to show). The attributes go on now and off when the animation ends. A new run ends the one still playing.
 */
export function runPush(kind: "in" | "out", top: HTMLElement, under: HTMLElement | null, done?: () => void) {
  stopCurrent?.();
  const root = document.documentElement;
  root.setAttribute("data-pushing", kind);
  top.setAttribute("data-push", kind);
  under?.setAttribute("data-push-under", kind);
  let over = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    top.removeEventListener("animationend", onEnd);
    root.removeAttribute("data-pushing");
    const main = document.getElementById("main");
    if (main && main.scrollLeft) main.scrollLeft = 0; // a focus or a tap during the slide may have scrolled the clipped side
    top.removeAttribute("data-push");
    under?.removeAttribute("data-push-under");
    if (stopCurrent === end) stopCurrent = null;
    done?.();
  };
  const onEnd = (e: AnimationEvent) => void (e.target === top && e.animationName.startsWith("semi-push") && end());
  top.addEventListener("animationend", onEnd);
  timer = setTimeout(end, FALLBACK_MS);
  stopCurrent = end;
  return end;
}

/** A copy of `el` that is only a picture: no ids, inert, hidden from assistive technology, no pointer. Not in the document yet. */
export function stillOf(el: HTMLElement): HTMLElement {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copy.querySelectorAll("script").forEach((n) => n.remove());
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  copy.setAttribute("data-push-ghost", "");
  copy.style.pointerEvents = "none";
  return copy;
}

/**
 * A still copy of `el` laid exactly over it (same box in its offset parent, no ids, inert, hidden from assistive technology):
 * what a screen looked like when it is about to be replaced. It is the underlay of a push (the old screen) or the leaving
 * top of a pop. Remove it when the run is done.
 */
export function ghostOf(el: HTMLElement, insert = true): HTMLElement {
  const ghost = stillOf(el);
  Object.assign(ghost.style, {
    position: "absolute",
    top: `${el.offsetTop}px`,
    left: `${el.offsetLeft}px`,
    width: `${el.offsetWidth}px`,
    height: `${el.offsetHeight}px`,
    margin: "0",
  });
  if (insert) el.parentNode?.insertBefore(ghost, el.nextSibling);
  return ghost;
}

/**
 * Starts a push or pop between two screens of one element, the page column of a two-column page: call it before the
 * element shows the other screen, then call the function it returns right after (the DOM then shows the new screen).
 * Returns null when nothing plays. A pop shows the leaving screen as a copy above the real one, which already shows the
 * screen it goes back to.
 */
export function beginScreenPush(page: HTMLElement, kind: "in" | "out"): (() => void) | null {
  if (!pushPlays()) return null;
  // a page scrolled down (the shell's `main` scrolls on a phone): the copy would not be where the screen was seen. The new screen still slides in.
  const still = (page.closest("main")?.scrollTop ?? window.scrollY) < 1;
  const ghost = still ? ghostOf(page) : null;
  return () => {
    const clean = () => ghost?.remove();
    if (kind === "in") runPush("in", page, ghost, clean);
    else if (ghost) runPush("out", ghost, page, clean);
    else clean();
  };
}

/** The screen under a full-screen overlay: the page column that shows. */
export const screenUnder = () => [...document.querySelectorAll<HTMLElement>("[data-page-column]")].find((e) => e.getClientRects().length > 0) ?? null;

/**
 * The push and pop of a full-screen overlay on a phone (`DetailOverlay`; an app's own screen that Back closes can use it too):
 * give the returned ref to the overlay's outermost element. It slides in when `shown` turns true. It cannot stay in the DOM
 * after it closes, so its last picture (copied on the render that closes it, while it is still in the document) slides out
 * to the right instead and goes. The page under it moves and dims in step.
 */
export function useOverlayPush(shown: boolean) {
  const root = useRef<HTMLElement | null>(null);
  const copy = useRef<HTMLElement | null>(null);
  const was = useRef(false);
  if (!shown && was.current && !copy.current && root.current?.isConnected && pushPlays()) copy.current = stillOf(root.current);
  useLayoutEffect(() => {
    if (shown) {
      was.current = true;
      copy.current = null;
      if (root.current && pushPlays()) runPush("in", root.current, screenUnder());
      return;
    }
    if (!was.current) return;
    was.current = false;
    const picture = copy.current;
    copy.current = null;
    if (!picture || !pushPlays()) return;
    document.body.appendChild(picture);
    runPush("out", picture, screenUnder(), () => picture.remove());
  }, [shown]);
  return root;
}

/**
 * The push and pop between two screens that one element shows by turns (the list and the reader of `ListReaderLayout` on a
 * phone): `open` turning true is a push, false a pop. `screen()` is the element that holds both. It must be called in the
 * component that renders the change: the old screen is copied during the render that brings the new one (the document still
 * shows the old), and put under or over the real one in the layout effect that follows.
 */
export function useScreenSwap(open: boolean, screen: () => HTMLElement | null) {
  const prev = useRef(open);
  const snap = useRef<HTMLElement | null>(null);
  if (prev.current !== open && !snap.current) {
    const el = screen();
    if (el && pushPlays() && (el.closest("main")?.scrollTop ?? 0) < 1) snap.current = ghostOf(el, false);
  }
  useLayoutEffect(() => {
    const was = prev.current;
    prev.current = open;
    const copy = snap.current;
    snap.current = null;
    const el = screen();
    if (!copy || was === open || !el) return;
    el.parentNode?.insertBefore(copy, el.nextSibling);
    const clean = () => copy.remove();
    if (open) runPush("in", el, copy, clean);
    else runPush("out", copy, el, clean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}
