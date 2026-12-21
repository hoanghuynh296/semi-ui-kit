// Internal (not exported from index): `inert` on everything behind a dialog (#247). ConfirmHost, TaskHost and
// ToastHost live inside the app's own tree, so the app root cannot be inert as a whole: the walk goes round every open
// dialog above this one (with its backdrop), every floating layer, the toasts and the screen-reader live regions.
import { dialogStack } from "./dialogStack";

// `data-semi-floating` is also an app's own opt-out (docs/DESIGN_SYSTEM.md §14)
const KEEP = "[data-semi-floating],[data-more-sheet],next-route-announcer";
// not any live region: content the app shows may be one (a chat's log), and it must not stay usable
const LIVE = '[aria-live="polite"],[aria-live="assertive"],:is([role="status"],[role="alert"]):not([aria-live="off"])';
const hidden = (el: HTMLElement) =>
  el.offsetWidth === 1 && el.offsetHeight === 1 && /absolute|fixed/.test(getComputedStyle(el).position) && getComputedStyle(el).overflow !== "visible";
const kept = new Set<Element>(); // ToastHost
/** `before`: what was on body when the dialog first rendered. Later nodes may be its own widgets: not behind it. */
const layers: { root: HTMLElement; before: WeakSet<Element>; keep: Element[] }[] = [];
/** What is marked, and whether the app itself wants it inert: the app's value is what stays afterwards. */
const marks = new Map<HTMLElement, boolean>();
let watch: MutationObserver | undefined;

const USABLE = "a,button,input,select,textarea,[tabindex]";
/** Nothing to use in it: a backdrop, a script. */
const bare = (el: Element) =>
  /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) || (!el.matches(USABLE) && !el.querySelector(USABLE) && (el.getAttribute("aria-hidden") === "true" || !el.textContent?.trim()));

/** The whole of a dialog: its panel and the backdrop beside or around it, not the page it may sit in. */
function whole(root: HTMLElement): HTMLElement {
  let at = root;
  for (let p = root; p !== document.body && p.parentElement; p = p.parentElement) {
    if (p.querySelector("main,[role='main']")) break;
    if (getComputedStyle(p).position === "fixed") {
      at = p;
      break;
    }
  }
  for (let p = at.parentElement; p && p !== document.body && [...p.children].every((c) => c === at || bare(c)); p = p.parentElement) at = p;
  return at;
}

function collect(node: Element, keep: Element[], skip: (el: Element) => boolean, out: Set<HTMLElement>) {
  for (const child of node.children) {
    if (!(child instanceof HTMLElement) || /^(SCRIPT|STYLE|LINK)$/.test(child.tagName) || keep.includes(child) || skip(child)) continue;
    if (!keep.some((k) => child.contains(k))) out.add(child);
    else if (!(marks.get(child) ?? child.inert)) collect(child, keep, skip, out);
  }
}

const place = (root: HTMLElement) => dialogStack.findIndex((d) => d.root === root);

/** What the app wrote to `inert` since the last walk (our own writes are taken out at its end). */
function read(records: MutationRecord[] = []) {
  for (const { target } of records) if (marks.has(target as HTMLElement)) marks.set(target as HTMLElement, (target as HTMLElement).inert);
}

/** Walk again. `opening`: a dialog about to take focus, before it is on the stack. */
export function refreshInert(opening?: HTMLElement) {
  if (!layers.length && !marks.size) return;
  read(watch?.takeRecords());
  const want = new Set<HTMLElement>();
  if (layers.length) {
    // the order the dialogs opened in: the effects run again in tree order (a rotation)
    const { root, before, keep } = layers.reduce((a, b) => (place(b.root) >= place(a.root) ? b : a));
    const at = place(root);
    const above = dialogStack.slice(at + 1).map((d) => d.root);
    if (opening) above.push(opening);
    const below = dialogStack.slice(0, Math.max(at, 0)).map((d) => d.root); // one that opened in the same commit
    const later = (el: Element) => el.parentElement === document.body && !before.has(el) && !below.some((r) => el.contains(r));
    const live = [...document.querySelectorAll<HTMLElement>(LIVE)].filter(hidden);
    collect(document.body, [root.parentElement ?? root, ...keep, ...above.map(whole), ...kept, ...live, ...document.querySelectorAll(KEEP)], later, want);
  }
  for (const [el, app] of marks)
    if (!want.has(el)) {
      marks.delete(el);
      if (!app) el.inert = false;
    }
  for (const el of want) {
    if (!marks.has(el)) marks.set(el, el.inert);
    if (!el.inert) el.inert = true;
  }
  if (!layers.length) {
    watch?.disconnect();
    watch = undefined;
  } else if (watch) watch.takeRecords();
  else {
    watch = new MutationObserver((records) => {
      read(records);
      refreshInert();
    });
    watch.observe(document.body, { subtree: true, attributeFilter: ["inert"] });
  }
}

/** Never inert (ToastHost). */
export function keepUsable(el: Element | null) {
  if (!el) return;
  kept.add(el);
  refreshInert();
  return () => void kept.delete(el);
}

/** `keep`: what stays usable beside it (a record screen leaves the bottom tab bar). */
export function inertBehind(root: HTMLElement, before: WeakSet<Element>, keep: Element[] = []): () => void {
  const layer = { root, before, keep };
  layers.push(layer);
  refreshInert();
  return () => {
    if (!layers.includes(layer)) return;
    layers.splice(layers.indexOf(layer), 1);
    refreshInert();
  };
}
