// Internal (not exported from index.ts). The one gradient exception (an edge fade that says there is more): a vertical
// scroller with more below fades out at its bottom edge. The fade is an overlay beside the scroller (a sibling placed
// before it, out of flow), painted in the surface the scroller sits on; never a mask on the scrolled content: a mask moves
// with the content and is recomputed on each scroll event, so on a fast scroll (the browser scrolls on the compositor
// first) it lagged and "jumped". The overlay does not scroll; only its height (the content left below) changes.
/** The fade is this many spacing steps tall. */
const FADE_STEPS = 12;
const bound = new WeakSet<HTMLElement>();

/** The colour a scroller sits on: its own background, else the nearest ancestor's that is not transparent. */
function surface(el: HTMLElement): string {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && c !== "transparent" && !/^rgba\(\s*[\d.]+,\s*[\d.]+,\s*[\d.]+,\s*0\s*\)$/.test(c)) return c;
  }
  return "var(--semi-panel)";
}

/** Ref callback for a vertical scroll area: `ref={scrollFade}`. A `data-fade-inset` scroller ends the fade above its bottom padding (tab bar). */
export function scrollFade(el: HTMLElement | null): void {
  if (!el || bound.has(el) || typeof ResizeObserver === "undefined") return;
  bound.add(el);
  const o = document.createElement("div");
  o.setAttribute("aria-hidden", "true");
  o.setAttribute("data-scroll-fade", "");
  Object.assign(o.style, {
    position: "absolute",
    pointerEvents: "none",
    zIndex: "1",
    opacity: "0",
    margin: "0",
    border: "0",
    padding: "0",
    height: "0px",
  });
  let overlays: HTMLElement[] | null = null; // sticky / fixed descendants, looked up again when the content changes
  let color = "";

  // Beside the scroller (out of flow). A scroller that is itself sticky moves on the compositor too, and an overlay beside it
  // would lag behind it: there the overlay is the last child, sticky to the bottom of the scroller (zero net height).
  const place = (inside: boolean) => {
    if (inside) {
      if (el.lastElementChild !== o) el.appendChild(o);
      return;
    }
    const parent = el.parentElement;
    if (parent && (o.parentElement !== parent || o.nextSibling !== el)) parent.insertBefore(o, el);
  };
  const apply = () => {
    if (!el.isConnected) {
      o.remove();
      return;
    }
    const cs = getComputedStyle(el);
    const inside = cs.position === "sticky";
    place(inside);
    const more = el.scrollHeight - el.clientHeight - el.scrollTop;
    if (more <= 1 || !/auto|scroll/.test(cs.overflowY)) {
      if (o.style.opacity !== "0") o.style.opacity = "0";
      o.style.height = "0px";
      o.style.marginTop = "0";
      return;
    }
    // the fade's height in px, from the spacing token, read through scroll padding. That padding stays, so a focused row
    // is clear of the fade, only where no style sets its own; never on the shell card, whose padding a sheet sets.
    el.style.scrollPaddingBottom = "";
    const own = getComputedStyle(el).scrollPaddingBottom;
    el.style.scrollPaddingBottom = `calc(var(--spacing) * ${FADE_STEPS})`;
    const fade = parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0;
    if (own !== "auto" || el.dataset.fadeInset !== undefined || el.hasAttribute("data-shell-card")) el.style.scrollPaddingBottom = "";

    const box = el.getBoundingClientRect();
    let edge = box.top + el.clientTop + el.clientHeight;
    if (el.dataset.fadeInset !== undefined) edge -= parseFloat(cs.paddingBottom) || 0;
    overlays ??= Array.from(el.querySelectorAll<HTMLElement>('[class*="sticky"],[class*="fixed"]'));
    for (const p of overlays) {
      const s = getComputedStyle(p);
      if (s.position !== "sticky" || s.bottom === "auto") continue;
      const r = p.getBoundingClientRect();
      // never fade what is pinned over the content (a footer): the fade ends above it
      if (r.height && r.bottom >= edge - fade / 2) edge = Math.min(edge, r.top);
    }
    // A panel inside that scrolls on its own and sticks beside the content (a reader beside a list) has its own fade: this
    // one covers only the rest of the width, so it follows the list, not the panel.
    const span = { left: 0, width: el.clientWidth };
    for (const p of el.querySelectorAll<HTMLElement>("[data-reader-pane]")) {
      if (getComputedStyle(p).position !== "sticky") continue;
      const r = p.getBoundingClientRect();
      const x0 = box.left + el.clientLeft;
      if (r.left - x0 > x0 + el.clientWidth - r.right) span.width = Math.max(0, r.left - x0);
      else {
        span.left = Math.max(0, r.right - x0);
        span.width = Math.max(0, el.clientWidth - span.left);
      }
    }
    const height = Math.max(0, Math.min(fade, more));
    const inset = box.top + el.clientTop + el.clientHeight - edge;
    const c = surface(el);
    if (c !== color) {
      color = c;
      o.style.background = `linear-gradient(to bottom, transparent, ${c})`;
    }
    o.style.height = `${height}px`;
    if (inside) {
      const gap = parseFloat(cs.rowGap) || 0;
      Object.assign(o.style, {
        position: "sticky",
        left: "auto",
        top: "auto",
        width: "auto",
        bottom: `${inset}px`,
        marginTop: `${-(height + gap)}px`,
        flexShrink: "0",
      });
    } else {
      Object.assign(o.style, {
        position: "absolute",
        bottom: "auto",
        marginTop: "0",
        left: `${el.offsetLeft + el.clientLeft + span.left}px`,
        width: `${span.width}px`,
        top: `${el.offsetTop + el.clientTop + el.clientHeight - inset - height}px`,
      });
    }
    o.style.borderRadius = inset > 0.5 ? "0" : `0 0 ${cs.borderBottomRightRadius} ${cs.borderBottomLeftRadius}`;
    if (o.style.opacity !== "1") o.style.opacity = "1";
  };

  const ro = new ResizeObserver(apply);
  const observe = () => {
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
  };
  observe();
  new MutationObserver(() => {
    overlays = null;
    observe();
    apply();
  }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  // a theme change recolours the surface
  new MutationObserver(() => {
    color = "";
    apply();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-style"] });
  el.addEventListener("scroll", apply, { passive: true });
  el.addEventListener("animationend", apply); // a popover or sheet that scales or slides in is measured again
  el.addEventListener("transitionend", apply);
  window.addEventListener("resize", apply);
  apply();
}
