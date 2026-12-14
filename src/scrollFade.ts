// Internal (not exported from index.ts). The one gradient exception (an edge fade that says there is more): a vertical
// scroller with more below fades out at its bottom edge. The fade is an overlay, never a mask on the scrolled content (a
// mask moves with the content and is recomputed on each scroll event, so on a fast scroll it lagged and "jumped"): the
// scroller's own `::after` (styles/base-global.css, `[data-scroll-fade]`), a zero-net-height sticky box at the end of the
// scroll content, painted `--semi-fade-h` tall over the bottom of the view in the surface the scroller sits on.
// A pseudo-element, not a node: it adds nothing to a parent React owns (`:first-child`, `space-y`, `first:` rules and a
// flex or grid parent see no new child), it is in the scroller's own stacking context (a fixed, z-indexed popover, menu or
// sheet works as a page region does), it is clipped by the scroller's own radius, and it goes with the element. The scroll
// changes only where the fade ends and how tall it is; the position is the browser's sticky. It ends at what is over the
// content at the bottom (a pinned footer, the phone's tab bar), measured again on every scroll: a footer that sticks
// comes and goes with the scroll, so a place measured once goes stale.
// Nothing here outlives an element: its observers are disconnected when the element is not connected any more (seen by
// its next resize / mutation, or the next resize or theme callback), and the two document-wide listeners exist only while
// a scroller is bound.

/** The fade is this many spacing steps tall. */
const FADE_STEPS = 12;
const VARS = ["--semi-fade-h", "--semi-fade-bg", "--semi-fade-gap", "--semi-fade-inset", "--semi-fade-pad", "--semi-fade-x", "--semi-fade-w", "--semi-fade-end"];
/** Below `md`: the fade reaches the scroller's edges, past its side padding. */
const PHONE = "(width < 48rem)";

// keyed by the element, so what an element needs lives and dies with it
const bound = new WeakMap<HTMLElement, () => void>();

/** The alpha of a computed colour (rgb / rgba, and the slash forms of color(), oklab(), lab() ...): 1 when it has none. */
function alpha(c: string): number {
  if (c === "transparent") return 0;
  // the comma form carries an alpha only in rgba() / hsla(): an opaque rgb(r, g, b) ends in its blue channel
  const m = /^(?:rgba|hsla)\(.*,\s*([\d.]+%?)\s*\)$/.exec(c) ?? /\/\s*([\d.]+%?)\s*\)$/.exec(c);
  if (!m) return 1;
  return m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
}

/** The colour a scroller sits on: its own background, else the nearest ancestor's that is opaque (a translucent surface would show the content through the fade). */
function surface(el: HTMLElement): string {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && alpha(c) >= 0.99) return c;
  }
  return "var(--semi-panel)";
}

// document-wide: one resize listener and one theme observer for all scrollers, removed with the last one
const refresh = new Set<WeakRef<() => void>>();
let themeObserver: MutationObserver | null = null;
const refs = new WeakMap<() => void, WeakRef<() => void>>();
const sweep = () => {
  for (const r of Array.from(refresh)) {
    const f = r.deref();
    if (f) f();
    else refresh.delete(r); // the element was collected without a callback
  }
  if (!refresh.size) stop();
};
function retain(f: () => void) {
  const r = new WeakRef(f);
  refs.set(f, r);
  refresh.add(r);
  if (refresh.size !== 1) return;
  window.addEventListener("resize", sweep);
  // a theme change recolours the surface
  themeObserver = new MutationObserver(sweep);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-style"] });
}
function release(f: () => void) {
  const r = refs.get(f);
  if (r) refresh.delete(r);
  if (!refresh.size) stop();
}
function stop() {
  window.removeEventListener("resize", sweep);
  themeObserver?.disconnect();
  themeObserver = null;
}

/** Ref callback for a vertical scroll area: `ref={scrollFade}`. A `data-fade-inset` scroller ends the fade above its bottom padding (at the tab bar). */
export function scrollFade(target: HTMLElement | null): void {
  if (!target || bound.has(target) || typeof ResizeObserver === "undefined" || target instanceof HTMLTextAreaElement) return;
  const el: HTMLElement = target;
  let overlays: HTMLElement[] | null = null; // sticky / fixed descendants, looked up again when the content changes
  let pinned: { p: HTMLElement; offset: number }[] = []; // those of them that stick to the bottom
  let on = false;
  let fade = 0; // the fade's height in px, from the spacing token
  let pad = 0; // the bottom padding: the sticky box cannot leave the content box, so the fade is only as tall as the content left
  let color = "";

  const set = (name: string, value: string) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  };
  const off = () => {
    if (!on) return;
    on = false;
    el.removeAttribute("data-scroll-fade");
    el.style.removeProperty("--semi-fade-h");
  };
  /** Where the fade ends and how tall it is: all a scroll changes. */
  const place = () => {
    const bottom = el.getBoundingClientRect().top + el.clientTop + el.clientHeight;
    let edge = bottom;
    if (el.dataset.fadeInset !== undefined && pad) {
      edge -= pad;
      // the tab bar itself, not the room kept for it: a card with a margin under it ends above the bar's top + that room.
      // Not under a non-modal sheet, which covers the bar and sets the padding itself.
      const bar = document.documentElement.style.getPropertyValue("--semi-sheet-inset") ? undefined : document.querySelector("[data-tab-bar]")?.getBoundingClientRect();
      if (bar?.height && bar.top < bottom && bar.bottom >= bottom) edge = bar.top;
    }
    for (const { p, offset } of pinned) {
      const r = p.getBoundingClientRect();
      // never fade what is pinned over the content (a footer): the fade ends above it. Pinned = at its sticky place (a
      // footer lifted over the keyboard is far above the edge) or near the edge.
      if (r.height && r.bottom >= Math.min(edge - fade / 2, bottom - pad - offset - 1)) edge = Math.min(edge, r.top);
    }
    const inset = Math.max(0, bottom - edge);
    set("--semi-fade-inset", `${inset}px`);
    // the sticky box cannot leave the content box, so near the end it is only as tall as the content left
    const more = el.scrollHeight - el.clientHeight - el.scrollTop - Math.max(0, pad - inset);
    set("--semi-fade-h", `${Math.max(0, Math.min(fade, more))}px`);
  };

  function apply(full = true) {
    if (!el.isConnected) return destroy();
    // a composer stuck over the end: with scroll padding there the browser sees the caret under it and scrolls the
    // content a line on every key
    const composing = el.querySelector('[data-composer="sticky"]') !== null;
    if (composing) el.style.scrollPaddingBottom = "";
    const cs = getComputedStyle(el);
    const more = el.scrollHeight - el.clientHeight - el.scrollTop;
    if (more <= 1 || !/auto|scroll/.test(cs.overflowY)) return off();
    // a grid scroller with a row gap cannot take the box back (the gap before an extra row stays: it would grow the scroll
    // range by the gap), so it shows no fade; without a gap the box has no effect on the layout
    if (/grid/.test(cs.display) && (parseFloat(cs.rowGap) || 0) > 0) return off();
    if (!full && on) return place();
    pad = parseFloat(cs.paddingBottom) || 0;
    // the fade's height in px, from the spacing token, read through scroll padding. That padding stays, so a focused row
    // is clear of the fade, only where no style sets its own; never on the shell card, whose padding a sheet sets.
    el.style.scrollPaddingBottom = "";
    const own = getComputedStyle(el).scrollPaddingBottom;
    el.style.scrollPaddingBottom = `calc(var(--spacing) * ${FADE_STEPS})`;
    fade = parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0;
    if (composing || own !== "auto" || el.dataset.fadeInset !== undefined || el.hasAttribute("data-shell-card")) el.style.scrollPaddingBottom = "";

    overlays ??= Array.from(el.querySelectorAll<HTMLElement>('[class*="sticky"],[class*="fixed"]'));
    pinned = overlays.flatMap((p) => {
      const s = getComputedStyle(p);
      if (s.position !== "sticky" || s.bottom === "auto") return [];
      // a bar moved by its style (a form's actions lifted over the keyboard) is measured again
      mo.observe(p, { attributes: true, attributeFilter: ["style", "class"] });
      return [{ p, offset: parseFloat(s.bottom) || 0 }];
    });
    const box = el.getBoundingClientRect();
    // A panel inside that scrolls on its own and sticks beside the content (a reader beside a list) has its own fade: this
    // one covers only the rest of the width, so it follows the list, not the panel.
    const width = el.clientWidth;
    const x0 = box.left + el.clientLeft;
    let x = 0;
    let w = width;
    for (const p of el.querySelectorAll<HTMLElement>("[data-reader-pane]")) {
      if (getComputedStyle(p).position !== "sticky") continue;
      const r = p.getBoundingClientRect();
      if (r.left - x0 > x0 + width - r.right) {
        x = 0;
        w = Math.max(0, r.left - x0);
      } else {
        x = Math.max(0, r.right - x0);
        w = Math.max(0, width - x);
      }
    }
    const rtl = cs.direction === "rtl";
    if (rtl) x = width - x - w; // the box is placed from the inline start
    // on a phone the side padding is faded too: what scrolls can reach it (full-bleed rows, a card's shadow)
    const phone = window.matchMedia?.(PHONE).matches;
    const left = phone ? parseFloat(cs.paddingLeft) || 0 : 0;
    const right = phone ? parseFloat(cs.paddingRight) || 0 : 0;
    const c = surface(el);
    if (c !== color) {
      color = c;
      set("--semi-fade-bg", c);
    }
    set("--semi-fade-gap", `${parseFloat(cs.rowGap) || 0}px`);
    set("--semi-fade-pad", `${pad}px`);
    set("--semi-fade-x", `${x - (rtl ? right : left)}px`);
    set("--semi-fade-w", w !== width ? `${w}px` : left + right ? `calc(100% + ${left + right}px)` : "100%");
    set("--semi-fade-end", `${-(rtl ? left : right)}px`);
    place();
    if (!on) {
      on = true;
      el.setAttribute("data-scroll-fade", "");
    }
  }

  const ro = new ResizeObserver(() => apply());
  const observe = () => {
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
  };
  // not `style` (the custom properties are styles) and not `data-scroll-fade` (ours)
  const mo = new MutationObserver(() => {
    overlays = null;
    observe();
    apply();
  });
  const onScroll = () => apply(false);
  const onSettle = () => apply();
  const again = () => {
    color = "";
    apply();
  };
  function destroy() {
    ro.disconnect();
    mo.disconnect();
    el.removeEventListener("scroll", onScroll);
    el.removeEventListener("animationend", onSettle);
    el.removeEventListener("transitionend", onSettle);
    release(again);
    bound.delete(el);
    on = false;
    el.removeAttribute("data-scroll-fade");
    for (const v of VARS) el.style.removeProperty(v);
  }

  observe();
  mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  el.addEventListener("scroll", onScroll, { passive: true });
  el.addEventListener("animationend", onSettle); // a popover or sheet that scales or slides in is measured again
  el.addEventListener("transitionend", onSettle);
  bound.set(el, destroy);
  retain(again);
  apply();
}
