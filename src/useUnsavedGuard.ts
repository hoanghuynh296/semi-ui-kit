"use client";

// Warns before unsaved form changes are lost (docs/DESIGN_SYSTEM.md §9b). Works with the Next.js app router, which has no
// "about to navigate" event: it watches the three ways a page is left.
//   reload / tab close / address bar  → the browser's own `beforeunload` prompt (its text cannot be changed)
//   a link click inside the app       → one capture-phase click listener asks with `confirmDialog` (mount <ConfirmHost />),
//                                       then repeats the click, so next/link, basePath and prefetch work as usual
//   back / forward                    → one history entry is added while dirty; leaving it asks the same question. It is a
//                                       layer of historyLayer.ts: popped when the form is clean again (save, Huỷ, typed
//                                       back), so it is never a Back that shows nothing. A form inside an overlay adds
//                                       none: Back there is the overlay's close (its ×), which keeps the draft or asks
// Unsaved values are asked about where they are (rule X1): on a two-column Page the guard belongs to the item the values
// were typed in (the one on screen when the form turned dirty). Another `?sub=` item (a choice in the SubNav, a link),
// and Back from a phone's item screen to its list, leave that item and ask, the same on phone and desktop. While another
// item or the list is on screen the guard is asleep: one section's values never make another ask (guardSection.ts).
// A navigation the app starts in code (router.push after a button) is the app's: wrap it in `confirmLeave(() => …)`.
// Once the user agreed to leave, the guard drops its history entry first and stops warning, so the navigation that
// follows is the only one: Back is one press, and nothing asks twice. A `router.push` made while the form turns clean
// lands too (historyLayerCore.ts holds it until the entry is popped).
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { confirmDialog } from "./confirmDialog";
import { GUARD_STATE_KEY, leavesPage } from "./formGuard";
import { historyLayers } from "./historyLayer";
import { NO_SECTION, registerSectionGuard, sectionLanding, sectionOnScreen, subscribeSection } from "./guardSection";
import { useSemiLocale } from "./locale";
import { isStep, LIST_STEP, popEntry, UNDER_GUARD } from "./urlState";

export interface UnsavedGuardOptions {
  /**
   * Called once when the person confirms "Rời đi", before the page leaves (another `SubNav` item, a phone's way back to its
   * list, a tab, a link, Back, `confirmLeave`). Reset the typed draft here (`setDraft(saved)`), so "Rời đi" always drops it, on
   * a phone too, where the section stays mounted (hidden) under the list. Without it nothing changes: the app's state is kept.
   */
  onDiscard?: () => void;
}

export interface UnsavedGuard {
  /**
   * Runs `then` straight away when the form is clean; otherwise asks first and runs it only on "Rời đi" (after the
   * guard stepped out of the way, so `then` can be `router.back()` or `router.push(…)`). Resolves true when it may proceed.
   * Use it for Huỷ and any navigation the form starts in code.
   */
  confirmLeave: (then?: () => void) => Promise<boolean>;
}

const under = () => (history.state as Record<string, unknown> | null)?.[UNDER_GUARD] === true;
/** Once no traversal of ours is on its way. */
const settled = () => new Promise<void>((resolve) => historyLayers().whenSettled(resolve));

/** After "Rời đi" a navigation that does not happen (a declined delete, say) must not leave the form unguarded for good. */
const GRACE_MS = 1000;

// One history entry for the page, however many guards are dirty (two forms on a settings page ask once).
/** The attached (mounted and dirty) guards: what each does when Back takes the entry. */
type Handle = { current: () => void; live: () => boolean; discard: () => void };
const guards = new Set<Handle>();
/** Releases the entry while there is (or is about to be) one. */
let entry: (() => void) | null = null;
/** On the way back to a phone's list: nothing is added until it lands. */
let stepping = false;
/** One question at a time, whichever guard asks (two dirty forms on a page ask once per click or Back). */
let asking = false;
/** The user agreed to leave: no more prompts (beforeunload, back) until a form turns dirty again. */
let leaving = false;
let unwatch: (() => void) | null = null;

/** Add the guard's entry. Not under an overlay (the form is in it): Back closes that, and the guard waits until it is gone. */
function arm() {
  if (entry || stepping || leaving || ![...guards].some((g) => g.live()) || historyLayers().hasOverlay()) return;
  let cancelled = false;
  entry = () => void (cancelled = true);
  historyLayers().whenSettled(() => {
    if (cancelled) return;
    // over a phone's item screen, that entry is noted: landing on it again means Back left the guard's
    if (isStep(LIST_STEP)) history.replaceState({ ...(history.state as object), [UNDER_GUARD]: true }, "");
    entry = historyLayers().open(() => [...guards].pop()?.current(), { [GUARD_STATE_KEY]: true });
  });
}

/** Pops the entry (nothing when there is none, or Back already took it). */
function disarm() {
  const release = entry;
  entry = null;
  release?.();
}

/** The navigation had its time: if a form is still mounted and dirty, it did not leave. Guard again, entry included. */
function rearmAfterGrace() {
  setTimeout(() => {
    if (!leaving || ![...guards].some((g) => g.live())) return;
    leaving = false;
    arm();
  }, GRACE_MS);
}

function attach(onBack: Handle) {
  guards.add(onBack);
  unwatch ??= historyLayers().onChange(arm);
  arm();
}

function detach(onBack: Handle) {
  guards.delete(onBack);
  if (guards.size) return;
  unwatch?.();
  unwatch = null;
  disarm();
}

/**
 * Warns before unsaved values are lost, where they are typed (rule X1): leaving the section that holds them asks, the same on
 * a phone and a desktop: another `SubNav` item, a phone's way back to its list, a link, browser Back, reload. Each section
 * guards its own values: while another item or the list shows, the guard is asleep.
 *
 * Use it only where losing the values costs real work (X2): a form that edits or creates a stored record, or text the person
 * wrote. Search, filters, view options and a one-field quick input (invite by email) are not guarded: they are discarded
 * silently, so leave the hook off them.
 *
 * `dirty` is true while the form holds changes that are not saved (compare with the loaded values; false right after a
 * successful save, before navigating on). Prompt texts come from the locale table (`unsavedTitle`, `unsavedChanges`,
 * `leave`, `stay`). "Rời đi" resets nothing by itself: pass `onDiscard` and reset the typed draft there, so leaving always drops
 * it, on every device and every way out (a phone keeps the section mounted, hidden, under its list). Without `onDiscard`
 * the app's state is kept and the guard asks again when the person is back on that item.
 */
export function useUnsavedGuard(dirty: boolean, options?: UnsavedGuardOptions): UnsavedGuard {
  const t = useSemiLocale();
  const tRef = useRef(t);
  tRef.current = t;
  const discardRef = useRef(options?.onDiscard);
  discardRef.current = options?.onDiscard;
  /** The person confirmed "Rời đi": the app drops its draft (once per confirmation). */
  const discard = useCallback(() => discardRef.current?.(), []);
  // the section the values were typed in: what Page showed when the form turned dirty (NO_SECTION: not a two-column page)
  const shown = useSyncExternalStore(subscribeSection, sectionOnScreen, () => NO_SECTION);
  const home = useRef<string | null>(null);
  if (!dirty) home.current = null;
  else home.current ??= shown;
  /** Dirty, and its values are on screen: only then it guards anything. */
  const live = dirty && (home.current === NO_SECTION || home.current === shown);
  const liveRef = useRef(live);
  liveRef.current = live;
  const dirtyRef = useRef(live);
  dirtyRef.current = live;

  const ask = useCallback(async () => {
    if (asking) return false;
    asking = true;
    try {
      const s = tRef.current;
      return await confirmDialog({ title: s.unsavedTitle, message: s.unsavedChanges, confirmLabel: s.leave, cancelLabel: s.stay, tone: "danger" });
    } finally {
      asking = false;
    }
  }, []);

  /** The user's Back took the guard's entry: stay (it comes back by itself) or leave. */
  const onBack = () => {
    if (leaving) return;
    void ask().then((ok) => {
      if (!ok) return;
      // one entry serves every dirty guard of the page: all of them drop their draft
      for (const g of [...guards]) g.discard();
      if (under() && isStep(LIST_STEP)) {
        // agreed: the next Back only shows the phone's list; the content stays mounted, the guard asleep there
        stepping = true;
        disarm();
        // popEntry gives up waiting for the popstate after a second, so `stepping` never sticks
        popEntry(() => {
          stepping = false;
          arm();
        });
        return;
      }
      leaving = true;
      disarm();
      // the grace runs from the back itself: a layer may hold it for longer than GRACE_MS
      historyLayers().whenSettled(() => {
        history.back();
        rearmAfterGrace();
      });
    });
  };
  const handle = useRef<Handle>({ current: () => {}, live: () => false, discard: () => {} }).current;
  handle.current = onBack;
  handle.live = () => liveRef.current;
  handle.discard = discard;

  /** Agreed to leave: stop guarding, drop the history entry, then run the navigation. */
  const leaveThen = useCallback(async (go?: () => void) => {
    leaving = true;
    disarm();
    await settled();
    go?.();
    rearmAfterGrace();
  }, []);

  const confirmLeave = useCallback(
    async (then?: () => void) => {
      if (!dirtyRef.current) {
        // after a save: the entry goes first, so Back is one press (unless another form on the page is still dirty)
        if (!guards.size || (guards.size === 1 && guards.has(handle))) disarm();
        await settled();
        then?.();
        return true;
      }
      if (!(await ask())) return false;
      discard();
      await leaveThen(then);
      return true;
    },
    [ask, leaveThen, discard],
  );

  useEffect(() => {
    if (!live) return;
    leaving = false;
    // a choice in the Page's SubNav that leaves this item asks through us
    const unregister = registerSectionGuard({
      ask,
      leave: () => {
        discard();
        return leaveThen();
      },
    });

    // reload, close the tab, type another address
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (leaving) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);

    // a link inside the app: stop it, ask, then click it again once the user agrees
    let repeating = false;
    const onClick = (e: MouseEvent) => {
      if (repeating || leaving) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || !leavesPage(e, { href: a.href, target: a.target, download: a.hasAttribute("download") }, location.href, home.current || undefined, sectionLanding())) return;
      e.preventDefault();
      e.stopPropagation();
      // another dirty guard's listener must not ask the same click again
      e.stopImmediatePropagation();
      void ask().then((ok) => {
        if (!ok) return;
        // one answer serves every dirty guard of the page, like Back
        for (const g of [...guards]) g.discard();
        void leaveThen(() => {
          repeating = true;
          try {
            a.click();
          } finally {
            repeating = false;
          }
        });
      });
    };
    document.addEventListener("click", onClick, true);

    // back / forward: one extra entry on top of the page, so the first "back" lands on the page itself and can be asked about
    attach(handle);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      unregister();
      // saved, cancelled, typed back, or the form is gone: the entry goes too (kept when the page was left)
      detach(handle);
    };
  }, [live, ask, leaveThen, discard]);

  return { confirmLeave };
}
