"use client";

// Internal (not exported from index.ts): `data-page-live` on a Page and a PageEnter while they are shown. A kept-alive hidden
// route (React Activity) runs the layout clean-up, so the mark is gone while it is hidden; the server HTML has it. CSS asks
// for it (`:has(> [data-page-layout][data-page-live])`) instead of for `display: none` in the `style` attribute: a
// `:has()` that reads `style` made every inline style change in the shell restyle all of it (tens of ms each).
import { useLayoutEffect, type RefObject } from "react";

export function useLiveMark(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.setAttribute("data-page-live", "");
    return () => {
      el.removeAttribute("data-page-live");
    };
  }, [ref]);
}
