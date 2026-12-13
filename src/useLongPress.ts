"use client";

// Long press on a list row (phones): enters selection mode. Returns a binder, so one hook serves every row of a list.
import { useEffect, useRef } from "react";

const HOLD = 500;
const SLOP = 10;
const phone = () => window.matchMedia("(width < 40rem)").matches;

export function useLongPress() {
  const state = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; fired: boolean }>({ x: 0, y: 0, fired: false });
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
    /** A tap on a phone: return true when it was used (ticked the row), so the row does not also open. */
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
        state.current.fired = false;
        cancel();
        if (e.button !== 0 || !own(e) || !phone()) return;
        state.current.x = e.clientX;
        state.current.y = e.clientY;
        window.addEventListener("scroll", cancel, true);
        state.current.timer = setTimeout(() => {
          cancel();
          state.current.fired = true;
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
        if (own(e) && phone()) e.preventDefault();
      },
      onClickCapture: (e: React.MouseEvent<HTMLElement>) => {
        const held = state.current.fired;
        state.current.fired = false;
        // detail 0: from the keyboard, which opens the row as ever
        if (!own(e) || (!held && (e.detail === 0 || !phone() || !onTap(e.currentTarget)))) return;
        e.preventDefault();
        e.stopPropagation();
      },
    };
  };
}
