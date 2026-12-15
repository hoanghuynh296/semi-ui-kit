"use client";

// The one definition of a touch device (round 114a, C-159): the PRIMARY pointer is coarse, `(pointer: coarse)`. A phone and
// an iPad are touch; a laptop, a desktop and an iPad whose primary input is a trackpad or mouse are not. Everything that
// differs by touch (chunked paging, the toast banner, the composer's Enter, the number pad) asks this, in code through
// `useTouchDevice()` / `isTouchDevice()` and in a class through the `touch:` / `not-touch:` variants
// (styles/base-global.css). Width is a different question: `usePhone` (below md) is for a layout that does not fit.
import { useSyncExternalStore } from "react";

/** The media query behind `useTouchDevice` and the `touch:` variant. */
export const TOUCH = "(pointer: coarse)";

/** Now, outside React. False on the server and where `matchMedia` is missing (a test DOM). */
export function isTouchDevice(win: { matchMedia?: (query: string) => { matches: boolean } } | undefined = typeof window === "undefined" ? undefined : window): boolean {
  return win?.matchMedia?.(TOUCH).matches === true;
}

function subscribe(onChange: () => void) {
  const query = typeof window === "undefined" ? undefined : window.matchMedia?.(TOUCH);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/**
 * Whether the primary pointer is coarse: a finger (a phone, a tablet). Re-evaluated when it changes. False on the server
 * and during hydration, so the server's HTML is the fine-pointer one and a touch device switches right after hydrating.
 * One definition for every product: never write your own `matchMedia("(pointer: coarse)")`, `ontouchstart` or
 * `navigator.maxTouchPoints` test for "is this a touch screen".
 */
export function useTouchDevice(): boolean {
  return useSyncExternalStore(subscribe, () => isTouchDevice(), () => false);
}
