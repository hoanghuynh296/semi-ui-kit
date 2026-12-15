// Internal (not exported from index.ts). The selection reaction of a nav (round 113z, Z3; docs/DESIGN_SYSTEM.md §4g): when
// an item of a nav (`[data-nav-item]`: the sidebar, a SubNav, the phone's tab bar, the tabs) BECOMES the selected one
// (`data-nav-on`, `aria-selected="true"` or `aria-current`), its content settles from `--motion-select-scale` to 1 and the
// host's selected mark pops once (styles/base-global.css). One document-wide observer, so no nav needs its own code: an
// item that is mounted already selected (first paint, a new page, a drawer opening) plays nothing, only a change does.
// Always on; none under reduced motion (the CSS sits in `prefers-reduced-motion: no-preference`); never for a disabled item.

let bound = false;

const SELECTED = (el: Element) => el.hasAttribute("data-nav-on") || el.getAttribute("aria-selected") === "true" || (el.hasAttribute("aria-current") && el.getAttribute("aria-current") !== "false");

function play(el: Element, attr: string) {
  el.removeAttribute(attr);
  void (el as HTMLElement).offsetWidth; // restart the animation when it is chosen again before the last one ended
  el.setAttribute(attr, "");
  const done = () => el.removeAttribute(attr);
  el.addEventListener("animationend", done, { once: true });
  setTimeout(done, 400);
}

/** Starts the observer once per document in the browser (never during SSR). Safe to call many times. */
export function ensureNavSelect() {
  if (bound || typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  bound = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  new MutationObserver((records) => {
    if (reduced.matches) return;
    for (const r of records) {
      const el = r.target as Element;
      if (!(el instanceof HTMLElement) || r.oldValue === el.getAttribute(r.attributeName!) || !SELECTED(el)) continue;
      // a `data-nav-on` may sit on a part of the item (the tab bar's icon pill): the item is the nearest `[data-nav-item]`
      const item = el.closest<HTMLElement>("[data-nav-item]");
      if (!item || item.matches(":disabled, [aria-disabled=true]")) continue;
      // went from selected to selected (`aria-current` "page" → "location"): nothing chose it
      if (r.oldValue !== null && r.oldValue !== "false") continue;
      play(item, "data-nav-pop");
      const mark = item.closest("[data-slide-host]")?.querySelector("[data-slide-mark]");
      if (mark) play(mark, "data-mark-pop");
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["data-nav-on", "aria-selected", "aria-current"] });
}
