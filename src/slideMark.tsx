"use client";

// Internal (not exported from index.ts). The one sliding mark of a selection (docs/DESIGN_SYSTEM.md "Selected mark"): a
// `SegmentedControl`'s pill and the selected mark of a nav (the sidebar, the phone's tab bar, a `SubNav` card) are the
// same element, `SlideMark`: it moves with `transform` and its size with `width` / `height` in `--motion-slide` (300ms
// ease-out), nothing else (styles/base-global.css, `[data-slide-mark]`), and not at all under reduced motion.
//
// A nav uses `useSlideMark`: the selected item carries `data-nav-on`; the hook measures it in the host and renders the
// mark. It slides only when the selected item is another one than before, never on the first paint, on a resize or when
// a nav comes back from `display: none`, and only while the person has the page change animation on ("Hiệu ứng chuyển
// trang", pageMotion.ts: off by default, off under reduced motion): else the mark moves at once. A `SegmentedControl`'s
// pill is a control, not a nav: it always slides. The phone's bottom tab bar has no mark (the active tab paints its own fill). Before the first measure (server HTML, hydration) the selected item paints its
// own background; the host then gets `data-slide-host`, which takes it off (base-global.css), in the same frame as the
// mark appears: no flash and no shift.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../styles/utils";
import { pageMotionActive, registerPageMotionUser } from "./pageMotion";

export interface SlideBox {
  x: number;
  /** Omitted: the mark keeps its place (and height) by its classes: a row's pill. */
  y?: number;
  w: number;
  h?: number;
}

/** The mark: absolutely positioned at the host's top-left (a row's pill: by its `top-` / `bottom-` classes), moved by `box`. `animate`: this change slides. */
export function SlideMark({ box, animate = false, className, data }: { box: SlideBox; animate?: boolean; className?: string; /** Extra `data-*` attributes (a pill's `data-pill`). */ data?: Record<`data-${string}`, string> }) {
  return (
    <span
      aria-hidden
      data-slide-mark=""
      {...data}
      data-slide={animate ? "" : undefined}
      className={cn("pointer-events-none absolute left-0", className)}
      style={{ top: box.y === undefined ? undefined : 0, transform: `translate(${box.x}px, ${box.y ?? 0}px)`, width: box.w, height: box.h }}
    />
  );
}

type State = { box: SlideBox; animate: boolean } | null;

/** Where `el` is inside `host`, as the layout has it (a transform on the way, such as a page enter, is not in it). */
function placeIn(host: HTMLElement, el: HTMLElement): SlideBox | null {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== host) {
    x += n.offsetLeft;
    y += n.offsetTop;
    const p = n.offsetParent as HTMLElement | null;
    if (p && p !== host) {
      x += p.clientLeft;
      y += p.clientTop;
    }
    n = p;
  }
  return n === host ? { x, y, w: el.offsetWidth, h: el.offsetHeight } : null;
}

const same = (a: SlideBox, b: SlideBox) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/**
 * The host (`position: relative`, `isolate`) of a nav's one selected mark. `selector` finds the selected element in it
 * (default `[data-nav-on]`). Put `ref` on the host, spread `hostProps` on it and render `mark` as its first child.
 */
export function useSlideMark({ shape, selector = "[data-nav-on]" }: { shape: string; selector?: string }) {
  const hostRef = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<State>(null);
  // the element the mark is at, and whether that was a real measure (not a hidden nav)
  const last = useRef<{ el: Element | null; laidOut: boolean }>({ el: null, laidOut: false });

  const measure = useCallback(
    (moved: boolean) => {
      const host = hostRef.current;
      if (!host || !host.getClientRects().length) {
        // a nav that is not on screen (a phone's other screen, a hidden sidebar): measured again when it comes back
        last.current.laidOut = false;
        return;
      }
      const el = host.querySelector<HTMLElement>(selector);
      const box = el?.getClientRects().length ? placeIn(host, el) : null;
      if (!el || !box) {
        last.current = { el: null, laidOut: false };
        setState((s) => (s ? null : s));
        return;
      }
      // a slide: this is another selected item than the mark was at, and it was on screen there
      const animate = moved && pageMotionActive() && last.current.laidOut && last.current.el !== null && last.current.el !== el;
      last.current = { el, laidOut: true };
      setState((s) => (s && same(s.box, box) ? s : { box, animate }));
    },
    [selector],
  );

  // a nav with a sliding mark offers the setting that turns the slide on (the shell shows it while one is mounted)
  useEffect(() => registerPageMotionUser(), []);
  // after every render: a route change, a click or a key selects another item through the app's own state
  useLayoutEffect(() => measure(true));
  // a resize, a font, a section that opens: where the selected item is changes, the mark follows at once (no slide)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const again = () => measure(false);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(again);
    ro?.observe(host);
    for (const child of Array.from(host.children)) ro?.observe(child);
    window.addEventListener("resize", again);
    void document.fonts?.ready.then(again);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", again);
    };
  }, [measure]);

  return {
    ref: hostRef,
    /** On the host: the selected item's own background is off once the mark is there. */
    hostProps: { "data-slide-host": state ? "" : undefined } as const,
    mark: state ? <SlideMark box={state.box} animate={state.animate} className={cn("-z-10 bg-item-selected", shape)} /> : null,
  };
}
