"use client";

// Internal (not exported from index): the room the page's bottom bars take, for what floats over them (the floating chat,
// the float buttons of a phone).
import React, { useEffect, useState } from "react";

/** What stays docked at the bottom of a page; an app marks its own with `data-semi-bottom-bar`. */
const BOTTOM_BARS = "[data-form-actions],[data-workspace-action],[data-semi-bottom-bar]";

/** How far up from the bottom of the screen the page's own bottom bars reach, under the floating chat or button. */
export function useBottomClearance(ref: React.RefObject<HTMLElement | null>, active: boolean): number {
  const [clear, setClear] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const panel = ref.current;
      if (!panel) return;
      // offset*, not the client rect: the slide-in's transform must not move it
      const left = panel.offsetLeft;
      const right = left + panel.offsetWidth;
      // the lowest first: a bar standing on another (page actions over a tab bar over the home indicator) counts too
      const bars = [...document.querySelectorAll(BOTTOM_BARS)].map((el) => el.getBoundingClientRect()).sort((a, b) => b.bottom - a.bottom);
      let top = window.innerHeight;
      for (const r of bars) {
        if (!r.height || r.right <= left || r.left >= right || r.bottom < top - 96) continue;
        top = Math.min(top, r.top);
      }
      setClear(Math.max(0, Math.round(window.innerHeight - top)));
    };
    const soon = () => {
      frame ||= requestAnimationFrame(measure);
    };
    soon();
    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    window.addEventListener("scroll", soon, true);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      window.removeEventListener("resize", soon);
      window.removeEventListener("scroll", soon, true);
    };
  }, [ref, active]);
  return clear;
}
