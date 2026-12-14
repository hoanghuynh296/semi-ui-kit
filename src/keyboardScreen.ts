"use client";

// Internal: a phone's on-screen keyboard under a text field (round 113u K2). iOS (and Android since Chrome 108) keeps
// the layout viewport and lays the keyboard over it, so Safari pans the whole screen up to show a field at its bottom:
// the header leaves the screen. Instead the screen that holds the field (a modal, the open chat, a record, else the
// AppShell) is made as tall as what stays visible (`visualViewport`), at its offset: the header stays, the content
// scrolls, the field stands on the keyboard (styles/base-global.css `[data-semi-kb-screen]`). A field in no such screen
// (a page that scrolls the document) lifts itself by what the keyboard covers, when it is one that sticks to the bottom.
import { useEffect, useState, type RefObject } from "react";
import { isPhone } from "./phoneQuery";

const MARK = "data-semi-kb-screen";
const TYPED =
  'textarea,input:not([type="button"],[type="checkbox"],[type="color"],[type="file"],[type="image"],[type="radio"],[type="range"],[type="reset"],[type="submit"]),[contenteditable=""],[contenteditable="true"]';
/** px: a smaller change is the browser's own bars. */
const KEYBOARD = 80;

/** The focused text field, when it is `root`'s: inside it, or in a picker's list opened from in it (portaled). */
function typingIn(root: HTMLElement): HTMLElement | null {
  const at = document.activeElement as HTMLElement | null;
  if (!at?.matches(TYPED) || at.hasAttribute("readonly")) return null;
  if (root.contains(at)) return at;
  const layer = at.closest("[data-semi-floating][id]");
  return layer && root.querySelector(`[aria-controls~="${CSS.escape(layer.id)}"]`) ? at : null;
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
 * While a text field of `ref` is focused and the keyboard is up (below md), fits its screen to the visible area.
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
    const clear = () => {
      if (marked) unmark(marked);
      marked = null;
      setLifted(0);
    };
    const update = () => {
      frame = 0;
      const root = ref.current;
      if (!root || (nested && root.parentElement?.closest('.semi-sheet,[data-semi-kb-owner],[data-semi-chat][role="dialog"]'))) return clear();
      const field = typingIn(root);
      const layout = Math.max(window.innerHeight, document.documentElement.clientHeight);
      // pinch zoom is no keyboard
      if (!field || !isPhone() || vv.scale > 1.01 || layout - vv.height <= KEYBOARD) return clear();
      const { screen, bar } = screenOf(root, layout);
      if (screen) {
        const first = marked !== screen;
        if (marked && first) unmark(marked);
        marked = screen;
        screen.setAttribute(MARK, "");
        screen.style.setProperty("--semi-vv-top", `${Math.round(vv.offsetTop)}px`);
        screen.style.setProperty("--semi-vv-height", `${Math.round(vv.height)}px`);
        setLifted(0);
        // the screen just shrank: the field may now be past the end of its scroller
        if (first) {
          const r = field.getBoundingClientRect();
          if (r.bottom > vv.offsetTop + vv.height || r.top < vv.offsetTop) field.scrollIntoView({ block: "nearest" });
        }
      } else if (bar || lift) {
        const now = parseFloat(getComputedStyle(root).bottom) || 0;
        const covered = Math.round(root.getBoundingClientRect().bottom + now - (vv.offsetTop + vv.height));
        setLifted(Math.max(0, covered));
      }
    };
    const soon = () => {
      frame ||= requestAnimationFrame(update);
    };
    soon();
    vv.addEventListener("resize", soon);
    vv.addEventListener("scroll", soon);
    window.addEventListener("resize", soon);
    document.addEventListener("focusin", soon);
    document.addEventListener("focusout", soon);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", soon);
      vv.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      document.removeEventListener("focusin", soon);
      document.removeEventListener("focusout", soon);
      clear();
    };
  }, [ref, active, lift, nested]);
  return lifted;
}
