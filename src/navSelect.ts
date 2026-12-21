// Internal (not exported from index.ts). The selection reaction of a nav (round 113z, Z3; one reaction per tap since round 114c,
// E4; docs/DESIGN_SYSTEM.md §4g): when an item of a nav (`[data-nav-item]`: the sidebar, a SubNav, the phone's tab bar, the
// tabs) BECOMES the selected one (`data-nav-on`, `aria-selected="true"` or `aria-current`) WITHOUT the person having pressed
// it (a shortcut, a keyboard Enter, Back, a link elsewhere), the item settles once from its press scale to 1
// (styles/base-global.css, `data-nav-pop`). The item the person just pressed already answered with its press dip: it never
// replays (the route commits some tens of ms after the release, or 600ms later under load, and a replay was a second dip).
// The selected mark only moves. One document-wide observer, so no nav needs its own code: an item that is mounted already
// selected (first paint, a new page, a drawer opening) plays nothing, only a change does. Always on; none under reduced
// motion (the CSS sits in `prefers-reduced-motion: no-preference`); never for a disabled item.

let bound = false;

/** A press on an item answers a route change for this long (the commit can wait behind a busy main thread). */
const PRESS_WINDOW = 4000;
/** One item settles once per navigation: the attribute flips of one change (`data-nav-on` + `aria-current`) are one change. */
const ONCE = 450;

const SELECTED = (el: Element) => el.hasAttribute("data-nav-on") || el.getAttribute("aria-selected") === "true" || (el.hasAttribute("aria-current") && el.getAttribute("aria-current") !== "false");

const played = new WeakMap<Element, number>();

function play(el: Element) {
  played.set(el, performance.now());
  el.removeAttribute("data-nav-pop");
  void (el as HTMLElement).offsetWidth; // restart the animation when it is chosen again before the last one ended
  el.setAttribute("data-nav-pop", "");
  const done = () => el.removeAttribute("data-nav-pop");
  el.addEventListener("animationend", done, { once: true });
  setTimeout(done, 400);
}

/** Starts the observer once per document in the browser (never during SSR). Safe to call many times. */
export function ensureNavSelect() {
  if (bound || typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  bound = true;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)"); // not in jsdom: missing = not reduced
  // the item under the last pointer press, and its link (an item that is re-rendered as a new node is still the pressed one)
  let pressed: { el: Element; href: string | null; at: number } | null = null;
  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("[data-nav-item]") : null;
      pressed = el ? { el, href: el.getAttribute("href"), at: performance.now() } : null;
    },
    true,
  );
  const wasPressed = (item: Element) => {
    if (!pressed || performance.now() - pressed.at > PRESS_WINDOW) return false;
    return pressed.el === item || (pressed.href !== null && pressed.href === item.getAttribute("href"));
  };
  new MutationObserver((records) => {
    if (reduced?.matches) return;
    for (const r of records) {
      const el = r.target as Element;
      if (!(el instanceof HTMLElement) || r.oldValue === el.getAttribute(r.attributeName!) || !SELECTED(el)) continue;
      // a `data-nav-on` may sit on a part of the item (the tab bar's icon pill): the item is the nearest `[data-nav-item]`
      const item = el.closest<HTMLElement>("[data-nav-item]");
      if (!item || item.matches(":disabled, [aria-disabled=true]")) continue;
      // went from selected to selected (`aria-current` "page" → "location"): nothing chose it
      if (r.oldValue !== null && r.oldValue !== "false") continue;
      if (wasPressed(item)) continue;
      if (performance.now() - (played.get(item) ?? -ONCE) < ONCE) continue;
      play(item);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["data-nav-on", "aria-selected", "aria-current"] });
}
