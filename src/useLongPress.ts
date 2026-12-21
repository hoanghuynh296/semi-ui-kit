"use client";

// Long press on a list row (a touch device, src/touch.ts: every phone and iPad): enters selection mode. Returns a binder, so one hook serves every row of a list.
import { useEffect, useRef } from "react";
import { isTouchDevice } from "./touch";

const HOLD = 500;
const SLOP = 10;

/** The release's click comes with the pointerup; after this long there is none to swallow (the finger moved away, say). */
const SWALLOW_MS = 400;
/** While the finger is still down the swallow waits for the release, however long the hold; this caps a release that never comes. */
const HELD_MAX_MS = 10000;

/**
 * The release of a long press must not act: not on the pressed row, nor on the one that moved under the finger when the
 * checkboxes appeared (a touch tap lands by position). So the next pointer click (`detail > 0`) is swallowed wherever it
 * lands, for a moment: a keyboard click or `.click()` (detail 0) passes. While a finger is down the swallow waits for its
 * release (up to HELD_MAX_MS); once released it ends at the first pointer click or after SWALLOW_MS.
 */
function swallowClick(): () => void {
  const done = () => {
    clearTimeout(timer);
    window.removeEventListener("click", swallow, true);
  };
  const swallow = (e: MouseEvent) => {
    if (e.detail === 0) return;
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  let timer = setTimeout(done, HELD_MAX_MS);
  window.addEventListener("click", swallow, true);
  // the release: its click follows at once, so the swallow ends shortly after
  return () => {
    clearTimeout(timer);
    timer = setTimeout(done, SWALLOW_MS);
  };
}

/** Keeps the pressed row under the finger when rows above it grow. */
function holdInPlace(row: HTMLElement) {
  const top = row.getBoundingClientRect().top;
  // two frames: the state change has rendered by then
  const after = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));
  after(() => {
    const moved = row.getBoundingClientRect().top - top;
    if (!moved) return;
    let box = row.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    (box ?? window).scrollBy(0, moved);
  });
}

export function useLongPress() {
  const state = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; release?: () => void }>({ x: 0, y: 0 });
  const cancel = () => {
    clearTimeout(state.current.timer);
    window.removeEventListener("scroll", cancel, true);
  };
  // ends the pending swallow: its click listener is on window, so it must not outlive the row or be overwritten
  const release = () => {
    state.current.release?.();
    state.current.release = undefined;
  };
  useEffect(
    () => () => {
      cancel();
      release();
    },
    [],
  );
  return ({
    onLongPress,
    onTap,
    ignore,
  }: {
    onLongPress: () => void;
    /** A tap on a touch device: return true when it was used (ticked the row), so the row does not also open. */
    onTap: (row: HTMLElement) => boolean;
    /** Parts of the row with their own behaviour (the checkbox, the actions). */
    ignore: string;
  }) => {
    const own = (e: React.SyntheticEvent) => {
      const at = e.target as HTMLElement;
      return e.currentTarget.contains(at) && !at.closest(ignore);
    };
    return {
      onPointerDown: (e: React.PointerEvent) => {
        cancel();
        if (e.button !== 0 || !own(e) || !isTouchDevice()) return;
        state.current.x = e.clientX;
        state.current.y = e.clientY;
        const row = e.currentTarget as HTMLElement;
        window.addEventListener("scroll", cancel, true);
        state.current.timer = setTimeout(() => {
          cancel();
          release();
          state.current.release = swallowClick();
          holdInPlace(row);
          onLongPress();
        }, HOLD);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (Math.hypot(e.clientX - state.current.x, e.clientY - state.current.y) > SLOP) cancel();
      },
      onPointerUp: () => {
        cancel();
        release();
      },
      onPointerLeave: cancel,
      onPointerCancel: () => {
        cancel();
        release();
      },
      // Android's long press would also open the link's menu
      onContextMenu: (e: React.MouseEvent) => {
        if (own(e) && isTouchDevice()) e.preventDefault();
      },
      onClickCapture: (e: React.MouseEvent<HTMLElement>) => {
        // detail 0: from the keyboard, which opens the row as ever
        if (!own(e) || e.detail === 0 || !isTouchDevice() || !onTap(e.currentTarget)) return;
        e.preventDefault();
        e.stopPropagation();
      },
    };
  };
}
