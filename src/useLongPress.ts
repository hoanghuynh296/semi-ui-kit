"use client";

// Long press on a list row (a touch device, src/touch.ts: every phone and iPad): enters selection mode. Returns a binder, so one hook serves every row of a list.
import { useEffect, useRef } from "react";
import { isTouchDevice } from "./touch";

const HOLD = 500;
const SLOP = 10;

/**
 * The release of a long press must not act: not on the pressed row, nor on the one that moved under the finger when the
 * checkboxes appeared (a touch tap lands by position). So the next click is swallowed wherever it lands, until a new press.
 */
function swallowClick() {
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  const done = () => {
    window.removeEventListener("click", swallow, true);
    window.removeEventListener("pointerdown", done, true);
  };
  window.addEventListener("click", swallow, true);
  window.addEventListener("pointerdown", done, true);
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
  const state = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number }>({ x: 0, y: 0 });
  const cancel = () => {
    clearTimeout(state.current.timer);
    window.removeEventListener("scroll", cancel, true);
  };
  useEffect(() => cancel, []);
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
          swallowClick();
          holdInPlace(row);
          onLongPress();
        }, HOLD);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (Math.hypot(e.clientX - state.current.x, e.clientY - state.current.y) > SLOP) cancel();
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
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
