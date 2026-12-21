"use client";

// #250: a pane people can hide (the list of ListReaderLayout) or collapse (the sub-nav of a two-column Page). Internal.
// The list: one toggle that never changes pane: it sits at the start of the pane that stays, hides the other one and brings it
// back. The sub-nav (round 114b, B5): it never hides, it collapses to a rail. Round 114c (E1): its card draws no icon; a tap
// on an empty area toggles it (Page.tsx), and one visually hidden button stays for the keyboard and screen readers (it shows
// when it holds the focus, as a skip link does). Either toggle only is there while both panes fit (the caller's container
// query), so the automatic narrow layout is untouched, and the shortcut follows it: no toggle, no shortcut.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { cn } from "../styles/utils";
import { useSemiLocale } from "./locale";
import { isApple, isEditableTarget, shortcutText } from "./navShortcuts";
import type { PaneHideOptions } from "./paneHideOptions";

/** The sub-nav's toggle: `sr-only`, and a keyboard user who lands on it sees it (top right of the card, over it). */
const HIDDEN_TOGGLE =
  "sr-only focus-within:z-10 focus-within:top-1! focus-within:left-auto! focus-within:right-1 focus-within:m-0 focus-within:size-auto focus-within:overflow-visible focus-within:[clip-path:none] focus-within:whitespace-normal focus-within:rounded-control focus-within:bg-card";

const KEYS = { list: { code: "Backslash", key: "\\" }, subnav: { code: "BracketLeft", key: "[" } } as const;
export type PaneKind = keyof typeof KEYS;

const LAYOUT = { list: "[data-list-reader]", subnav: '[data-page-layout="two-column"]' } as const;
/** The pane itself. */
const OWN = { list: "[data-reader-list]", subnav: "[data-page-subnav]" } as const;
const LAYER = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
/** Controls that stand in for a pane: its toggle, and what the narrow layout shows instead (Back, the dropdown trigger). */
const NARROW = { list: "[data-reader-header] > button", subnav: "[data-page-subnav-trigger]" } as const;

const layoutOf = (kind: PaneKind, pane: Element | null) => pane?.closest<HTMLElement>(LAYOUT[kind]) ?? null;
const shown = (el: HTMLElement) => el.getClientRects().length > 0;
/** The toggle of this pane, if it is on screen: inside its layout, never in the pane itself. */
export const visibleToggle = (kind: PaneKind, pane: HTMLElement | null) =>
  [...(layoutOf(kind, pane)?.querySelectorAll<HTMLElement>(`[data-pane-toggle="${kind}"] button`) ?? [])].find((el) => shown(el) && el.closest(LAYOUT[kind]) === layoutOf(kind, pane));
/** A modal dialog the pane is not in. */
const modalElsewhere = (pane: HTMLElement) => [...document.querySelectorAll<HTMLElement>('[aria-modal="true"], dialog[open]')].some((el) => !el.contains(pane) && shown(el));
/** A list drawn as a listbox in the layout (pane, main card, reader) is no layer; one that an expanded control points at is. */
const drawnList = (el: Element, layout: Element | null) =>
  el.getAttribute("role") === "listbox" && Boolean(layout?.contains(el)) && !(el.id && document.querySelector(`[aria-expanded="true"][aria-controls~="${CSS.escape(el.id)}"]`));
/** The trigger of an open popup (Select keeps the focus there); not a disclosure, a tree row or a button that unfolds a list drawn in place. */
const openTrigger = (t: Element) => {
  if (t.getAttribute("aria-expanded") !== "true") return false;
  const popup = t.getAttribute("aria-haspopup");
  if (popup) return popup !== "false";
  return (t.getAttribute("aria-controls") ?? "").split(" ").some((id) => document.getElementById(id)?.matches(`:is(${LAYER}):not(:is(${LAYOUT.list}, ${LAYOUT.subnav}) *)`));
};
/** A popover, a menu or a dialog that holds the focus, also on its trigger, keeps its keys, unless the pane itself is in it. */
const inLayer = (t: Element | null, pane: HTMLElement, layout: Element | null) => {
  if (t && openTrigger(t)) return true;
  for (let el = t?.closest(LAYER); el; el = el.parentElement?.closest(LAYER)) if (!el.contains(pane) && !drawnList(el, layout)) return true;
  return false;
};

/** The panes of the page whose shortcut is on. Every listener asks for the same one, so a key press changes one pane. */
const PANES: Record<PaneKind, Set<React.RefObject<HTMLElement | null>>> = { list: new Set(), subnav: new Set() };
/** The pane a key press means: of the layouts that hold the focus the innermost, else the first one on the page. */
function paneOf(kind: PaneKind, target: EventTarget | null) {
  const t = typeof (target as Element | null)?.closest === "function" ? (target as Element) : null;
  let panes = [...PANES[kind]].flatMap((r) => r.current ?? []).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  // focus in a layout (also one that cannot hide its pane): never another layout's pane
  if (t?.closest(LAYOUT[kind])) panes = panes.filter((p) => layoutOf(kind, p)?.contains(t)).reverse();
  return panes.find((p) => visibleToggle(kind, p) && !inLayer(t, p, layoutOf(kind, p)) && !modalElsewhere(p));
}

// The pane's id for aria-controls. Not useId: that would change the ids of everything below a layout that hides nothing.
let ids = 0;

export function usePaneHide(kind: PaneKind, option: boolean | PaneHideOptions | undefined, paneRef: React.RefObject<HTMLElement | null>) {
  const enabled = Boolean(option);
  const opts: PaneHideOptions = typeof option === "object" ? option : {};
  const { storageKey, shortcut = true } = opts;
  // undefined until the person or the storage decides: till then options that arrive late (a subNav that loads) apply
  const [choice, setChoice] = useState<boolean>();
  // the remembered choice is read: `hidden` is the person's (before it, the option's). The sub-nav's rail is set before
  // paint by a script / a layout effect from the same storage, so the page only takes over from here.
  const [ready, setReady] = useState(false);
  const hidden = enabled && (choice ?? Boolean(opts.defaultHidden));
  const [id, setId] = useState<string>();
  const onChange = useRef(opts.onHiddenChange);
  onChange.current = opts.onHiddenChange;

  // focus that sits in the pane that just got hidden goes to the toggle, which stays
  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (hidden && pane?.contains(document.activeElement) && !shown(pane)) visibleToggle(kind, pane)?.focus();
  }, [hidden, kind, paneRef]);

  // a resize, or a layout that mounts in the page, can hide the focused control (the toggle, Back, the dropdown trigger, a
  // row of the pane): focus goes to what took its place. A callback ref: `<Page enter>` draws new nodes per route.
  const ref = useCallback((pane: HTMLElement | null) => {
    paneRef.current = pane;
    const layout = enabled ? layoutOf(kind, pane) : null;
    if (!layout) return;
    let last: HTMLElement | null = null;
    const onIn = (e: FocusEvent) => {
      last = e.target as HTMLElement;
      // the focused control itself (it can be hidden without a resize), and only that one
      observer.disconnect();
      observer.observe(layout);
      observer.observe(last);
    };
    // a control that is still there lost the focus to something else; one that just got hidden is for the observer
    const onOut = (e: FocusEvent) => {
      if (e.relatedTarget || shown(e.target as HTMLElement)) last = null;
    };
    const observer = new ResizeObserver(() => {
      const el = last;
      if (!el || shown(el)) return;
      last = null;
      const active = document.activeElement;
      const box = el.closest<HTMLElement>(`${OWN[kind]}, [data-pane-toggle="${kind}"], ${NARROW[kind]}`);
      if (!el.isConnected || (active && active !== document.body && active !== el) || !box || shown(box) || layoutOf(kind, box) !== layout) return;
      const first = (sel: string) => [...layout.querySelectorAll<HTMLElement>(sel)].find(shown);
      // the sub-nav's trigger is in the route header when the page has one (Page.tsx, B6): React draws it a frame after the card hides
      const trigger = () => (kind === "list" ? first(NARROW.list) : first(`${NARROW.subnav} button`) ?? [...document.querySelectorAll<HTMLElement>("[data-route-subnav] button")].find(shown));
      const hand = () => {
        if (document.activeElement && document.activeElement !== document.body && document.activeElement !== el) return;
        (visibleToggle(kind, paneRef.current) ?? trigger() ?? first(`${OWN[kind]} :is(a[href], button:not([disabled]), [tabindex="0"])`))?.focus({ preventScroll: true });
      };
      const found = visibleToggle(kind, paneRef.current) ?? trigger();
      if (found || kind === "list") hand();
      else requestAnimationFrame(() => requestAnimationFrame(hand));
    });
    layout.addEventListener("focusin", onIn);
    layout.addEventListener("focusout", onOut);
    observer.observe(layout);
    return () => {
      layout.removeEventListener("focusin", onIn);
      layout.removeEventListener("focusout", onOut);
      observer.disconnect();
      paneRef.current = null;
    };
  }, [enabled, kind, paneRef]);

  useEffect(() => {
    if (enabled) setId(`semi-pane-${++ids}`);
  }, [enabled]);

  const readKey = useRef<string>(undefined);
  // before paint: the sub-nav's rail would otherwise shift the page once (the list pane has the same effect, one frame earlier)
  useLayoutEffect(() => {
    if (!enabled) {
      setReady(false);
      return;
    }
    if (!storageKey) {
      setReady(true);
      return;
    }
    setReady(true);
    if (readKey.current === storageKey) return;
    const first = readKey.current === undefined;
    readKey.current = storageKey;
    let v: string | null = null;
    try {
      v = localStorage.getItem(`semi:pane:${storageKey}`);
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
    const stored = v === "hidden" ? true : v === "shown" ? false : undefined;
    // another key is another choice; a first key that comes late leaves what the person chose before it
    setChoice((c) => (first && c !== undefined ? c : stored));
  }, [enabled, storageKey]);

  const toggle = useCallback(() => {
    const next = !hidden;
    setChoice(next);
    if (storageKey) {
      try {
        localStorage.setItem(`semi:pane:${storageKey}`, next ? "hidden" : "shown");
      } catch {
        /* storage blocked */
      }
    }
    onChange.current?.(next);
  }, [hidden, storageKey]);

  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    if (!enabled || !shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== KEYS[kind].code) return;
      // Option + \ types « on a Mac: a field keeps the key. An open dialog and the narrow layout keep it too.
      if (isEditableTarget(e.target) || !paneRef.current || paneOf(kind, e.target) !== paneRef.current) return;
      e.preventDefault();
      latest.current();
    };
    PANES[kind].add(paneRef);
    // bubble phase: a handler of the app that already took the key (preventDefault) wins
    window.addEventListener("keydown", onKey);
    return () => {
      PANES[kind].delete(paneRef);
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled, shortcut, kind, paneRef]);

  const focusToggle = useCallback(() => visibleToggle(kind, paneRef.current)?.focus({ preventScroll: true }), [kind, paneRef]);
  return { ref, enabled, ready, hidden, toggle, focusToggle, shortcut: enabled && shortcut, id: enabled ? id : undefined };
}

/**
 * The toggle. `className` carries the caller's container query (there only while both panes fit). The list's is a visible icon
 * button; the sub-nav's is visually hidden (`sr-only`) until it has the focus: the card collapses by a tap on its empty area.
 */
export function PaneToggle({ kind, pane, className }: { kind: PaneKind; pane: ReturnType<typeof usePaneHide>; className?: string }) {
  const t = useSemiLocale();
  const ref = useRef<HTMLSpanElement>(null);
  const { focusToggle } = pane;
  // the toggle changes its place (a title or a ReaderHeader goes or gets a new key): a focused one that is removed by
  // that hands the focus to the one that shows (one that only gets hidden: the observer of usePaneHide)
  useLayoutEffect(() => {
    const el = ref.current!;
    return () => {
      // after the commit; never when the focus went elsewhere in it
      if (el.contains(document.activeElement)) queueMicrotask(() => document.activeElement === document.body && focusToggle());
    };
  }, [focusToggle]);
  const [mod, setMod] = useState<string | null>(null);
  useEffect(() => setMod(isApple() ? "⌥" : "Alt"), []);
  const label = kind === "list" ? (pane.hidden ? t.showList : t.hideList) : pane.hidden ? t.showSubNav : t.hideSubNav;
  const key = KEYS[kind].key;
  return (
    <span ref={ref} data-pane-toggle={kind} className={cn(className, kind === "subnav" && HIDDEN_TOGGLE)}>
      {/* a native title, as on the shell's collapse button: the toggle moves when it is pressed, a Tooltip would stay behind */}
      <Button
        variant="ghost"
        size="md"
        iconOnly
        icon="sidebar"
        aria-label={label}
        aria-controls={pane.id}
        // the sub-nav's toggle states what it controls, like the main nav's
        aria-expanded={kind === "subnav" ? !pane.hidden : undefined}
        aria-keyshortcuts={pane.shortcut ? `Alt+${key}` : undefined}
        title={pane.shortcut && mod ? `${label} (${shortcutText([mod, key])})` : label}
        onClick={pane.toggle}
      />
    </span>
  );
}
