"use client";

// Internal: a phone's on-screen keyboard under a text field (round 113u K2). iOS (and Android since Chrome 108) keeps
// the layout viewport and lays the keyboard over it, so Safari pans the whole screen up to show a field at its bottom:
// the header leaves the screen. Instead the screen that holds the field (a modal, the open chat, a record, else the
// AppShell) is made as tall as what stays visible (`visualViewport`), at its offset: the header stays, the content
// scrolls, the field stands on the keyboard (styles/base-global.css `[data-semi-kb-screen]`). A field in no such screen
// (a page that scrolls the document) lifts itself by what the keyboard covers, when it is one that sticks to the bottom.
//
// iPhone (round 113v R1): Safari pans the screen on focus, before `visualViewport` says anything, so following it moved
// the header down again afterwards. The pan is prevented instead: while focus lands, the field is drawn far up, where
// nothing needs panning to. A tap must do that before the focus, so it focuses the field itself. Then only the bottom
// of the screen moves, when the keyboard's size is known.
//
// Round 113y (measured on the iOS 26 Simulator, never inferred): Safari pans on EVERY focus that lands on a field the
// keyboard would cover, also when the keyboard is already up (a tap from one field to another: scrollY 73 / 300 and the
// screen 73 / 227px up for a frame, then pushed back by the follow). So the pan is held for each focus, not only the
// first. And the screen is released only when the keyboard really leaves (`visualViewport` grows), never on a blur: a
// blur to the next field, or a tap after "Done" while the keyboard still hides, used to drop the screen to full height
// and raise it again about 200 ms later (modal bottom 446 -> 775 -> 446).
import { useEffect, useState, type RefObject } from "react";
import { isPhone } from "./phoneQuery";

const MARK = "data-semi-kb-screen";
const TYPED =
  'textarea,input:not([type="button"],[type="checkbox"],[type="color"],[type="file"],[type="image"],[type="radio"],[type="range"],[type="reset"],[type="submit"]),[contenteditable=""],[contenteditable="true"]';
/** px: a smaller change is the browser's own bars. */
const KEYBOARD = 80;
/** ms: a screen whose field blurred waits this long for the next focus or for the keyboard to leave, then lets go. */
const RELEASE = 800;

/** `at` when it is a text field of `root`: inside it, or in a picker's list opened from in it (portaled). */
function fieldOf(root: HTMLElement, at: HTMLElement | null): HTMLElement | null {
  if (!at?.matches?.(TYPED) || at.hasAttribute("readonly")) return null;
  if (root.contains(at)) return at;
  const layer = at.closest("[data-semi-floating][id]");
  return layer && root.querySelector(`[aria-controls~="${CSS.escape(layer.id)}"]`) ? at : null;
}

const typingIn = (root: HTMLElement) => fieldOf(root, document.activeElement as HTMLElement | null);

/** Safari on an iPhone: the one that pans before it says how tall the keyboard is. */
const pans = () => /iPhone|iPod/.test(navigator.userAgent);

const held = new WeakSet<HTMLElement>();
/** Draws `field` far up for the frame in which Safari decides whether to pan to it. */
function holdPan(field: HTMLElement) {
  if (held.has(field)) return;
  held.add(field);
  const before = field.style.transform;
  field.style.transform = "translateY(-2000px)";
  requestAnimationFrame(() => {
    field.style.transform = before;
    held.delete(field);
  });
}

/** The screen that holds `root`: its outermost fixed ancestor when that covers the screen, else the AppShell. */
function screenOf(root: HTMLElement, layout: number): { screen: HTMLElement | null; bar: boolean } {
  let fixed: HTMLElement | null = null;
  for (let p: HTMLElement | null = root; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") fixed = p;
  if (!fixed) return { screen: root.closest<HTMLElement>("[data-app-shell]"), bar: false };
  const r = fixed.getBoundingClientRect();
  const full = fixed.hasAttribute(MARK) || (r.height >= layout * 0.75 && r.width >= window.innerWidth * 0.9);
  // an app's own fixed bar at the bottom is no screen: it lifts
  return full ? { screen: fixed, bar: false } : { screen: null, bar: true };
}

function unmark(el: HTMLElement) {
  el.removeAttribute(MARK);
  el.style.removeProperty("--semi-vv-top");
  el.style.removeProperty("--semi-vv-height");
}

/**
 * While a text field of `ref` is focused and the keyboard is up (below md), fits its screen to the visible area, and
 * keeps it so across a blur until the keyboard leaves (`visualViewport` grows), so a blur never drops it.
 * Returns the px the element itself must be lifted by (its `bottom`): only without a screen, for `lift` (it sticks to
 * the bottom of its scroller) or inside a fixed bar. `nested`: a modal, sheet or floating chat around it does this
 * itself, so do nothing there.
 */
export function useKeyboardScreen(ref: RefObject<HTMLElement | null>, { active = true, lift = false, nested = false }: { active?: boolean; lift?: boolean; nested?: boolean } = {}): number {
  const [lifted, setLifted] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    let frame = 0;
    let marked: HTMLElement | null = null;
    let shown: HTMLElement | null = null;
    let touch: { x: number; y: number; at: number } | null = null;
    let engaged = false;
    let release = 0;
    const layoutHeight = () => Math.max(window.innerHeight, document.documentElement.clientHeight);
    const elsewhere = (root: HTMLElement) => nested && Boolean(root.parentElement?.closest('.semi-sheet,[data-semi-kb-owner],[data-semi-chat][role="dialog"]'));
    const clear = () => {
      clearTimeout(release);
      release = 0;
      engaged = false;
      if (marked) unmark(marked);
      marked = null;
      shown = null;
      setLifted(0);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      const root = ref.current;
      if (!root || elsewhere(root)) return clear();
      const field = typingIn(root);
      const layout = layoutHeight();
      // pinch zoom is no keyboard
      const keyboard = isPhone() && vv.scale <= 1.01 && layout - vv.height > KEYBOARD;
      if (!keyboard || (!field && !engaged)) return clear();
      // a blur only: the next focus (or the keyboard leaving, which `visualViewport` says) decides, so nothing moves in between
      if (field) {
        clearTimeout(release);
        release = 0;
      } else release ||= window.setTimeout(clear, RELEASE);
      const { screen, bar } = screenOf(root, layout);
      if (screen) {
        const first = marked !== screen;
        if (marked && first) unmark(marked);
        marked = screen;
        engaged = true;
        screen.setAttribute(MARK, "");
        screen.style.setProperty("--semi-vv-top", `${Math.round(vv.offsetTop)}px`);
        screen.style.setProperty("--semi-vv-height", `${Math.round(vv.height)}px`);
        setLifted(0);
        // the screen just shrank, or focus moved: the field may be past the end of its scroller (nothing to do while typing)
        if (field && (first || shown !== field)) field.scrollIntoView({ block: "nearest" });
        if (field) shown = field;
      } else if (bar || lift) {
        engaged = true;
        const now = parseFloat(getComputedStyle(root).bottom) || 0;
        const covered = Math.round(root.getBoundingClientRect().bottom + now - (vv.offsetTop + vv.height));
        setLifted(Math.max(0, covered));
      }
    };
    const soon = () => {
      frame ||= requestAnimationFrame(update);
    };
    /** The field of ours a phone's focus is about to land on (the keyboard opens, or is already up), when this hook will fit the screen to it. */
    const opening = (at: EventTarget | null, keyboardUp = true): HTMLElement | null => {
      const root = ref.current;
      if (!root || !pans() || !isPhone() || vv.scale > 1.01 || elsewhere(root)) return null;
      const field = fieldOf(root, at as HTMLElement | null);
      if (!field || (!keyboardUp && layoutHeight() - vv.height > KEYBOARD)) return null;
      const { screen, bar } = screenOf(root, layoutHeight());
      return screen || bar || lift ? field : null;
    };
    const onFocusIn = (e: FocusEvent) => {
      const field = opening(e.target);
      if (field) holdPan(field);
      soon();
    };
    const onTouchStart = (e: TouchEvent) => {
      const at = e.touches[0];
      touch = e.touches.length === 1 ? { x: at.clientX, y: at.clientY, at: e.timeStamp } : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const from = touch;
      const to = e.changedTouches[0];
      touch = null;
      // a tap only: a scroll or a long press that ends on the field stays the browser's
      if (!from || e.defaultPrevented || !e.cancelable || e.timeStamp - from.at > 500 || Math.hypot(to.clientX - from.x, to.clientY - from.y) > 10) return;
      // with the keyboard up the tap stays the browser's (caret place); the focus below holds the pan
      const field = opening(e.target);
      if (!field || field === document.activeElement || (field as HTMLInputElement).disabled) return;
      e.preventDefault();
      holdPan(field);
      field.focus({ preventScroll: true });
      field.click(); // the app's own tap handler (a picker that opens on click)
    };
    soon();
    // applied in the event itself: a frame later the old size was painted once more
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    // a pan Safari still makes (the document scrolls first, `visualViewport` says so up to 400 ms later): follow it at once
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchend", onTouchEnd, { passive: false });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", soon);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", soon);
      clear();
    };
  }, [ref, active, lift, nested]);
  return lifted;
}
