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
// Two moves are not leaving (the history model, urlState.ts): another `?sub=` item of a two-column Page, and Back from a
// phone's item screen to its list. The page stays mounted, so they do not ask. A record's Back does.
// A navigation the app starts in code (router.push after a button) is the app's: wrap it in `confirmLeave(() => …)`.
// Once the user agreed to leave, the guard drops its history entry first and stops warning, so the navigation that
// follows is the only one: Back is one press, and nothing asks twice. A `router.push` made while the form turns clean
// lands too (historyLayerCore.ts holds it until the entry is popped).
import { useCallback, useEffect, useRef } from "react";
import { confirmDialog } from "./confirmDialog";
import { GUARD_STATE_KEY, leavesPage } from "./formGuard";
import { historyLayers } from "./historyLayer";
import { useSemiLocale } from "./locale";
import { isStep, LIST_STEP, UNDER_GUARD } from "./urlState";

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
const guards = new Set<{ current: () => void }>();
/** Releases the entry while there is (or is about to be) one. */
let entry: (() => void) | null = null;
/** On the way back to a phone's list: nothing is added until it lands. */
let stepping = false;
/** The user agreed to leave: no more prompts (beforeunload, back) until a form turns dirty again. */
let leaving = false;
let unwatch: (() => void) | null = null;

/** Add the guard's entry. Not under an overlay (the form is in it): Back closes that, and the guard waits until it is gone. */
function arm() {
  if (entry || stepping || leaving || !guards.size || historyLayers().hasOverlay()) return;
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

function attach(onBack: { current: () => void }) {
  guards.add(onBack);
  unwatch ??= historyLayers().onChange(arm);
  arm();
}

function detach(onBack: { current: () => void }) {
  guards.delete(onBack);
  if (guards.size) return;
  unwatch?.();
  unwatch = null;
  disarm();
}

/**
 * `dirty` is true while the form holds changes that are not saved (compare with the loaded values; false right after a
 * successful save, before navigating on). Prompt texts come from the locale table (`unsavedTitle`, `unsavedChanges`,
 * `leave`, `stay`).
 */
export function useUnsavedGuard(dirty: boolean): UnsavedGuard {
  const t = useSemiLocale();
  const tRef = useRef(t);
  tRef.current = t;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const asking = useRef(false);
  /** The guard effect is attached (mounted and dirty). */
  const active = useRef(false);

  const ask = useCallback(async () => {
    if (asking.current) return false;
    asking.current = true;
    try {
      const s = tRef.current;
      return await confirmDialog({ title: s.unsavedTitle, message: s.unsavedChanges, confirmLabel: s.leave, cancelLabel: s.stay, tone: "danger" });
    } finally {
      asking.current = false;
    }
  }, []);

  /** The user's Back took the guard's entry: stay (it comes back by itself) or leave. */
  const onBack = () => {
    if (leaving) return;
    if (under() && isStep(LIST_STEP)) {
      // the next Back only shows the phone's list; the content stays mounted
      stepping = true;
      disarm();
      const onList = () => {
        window.removeEventListener("popstate", onList);
        // on the list: guard it, a Back from there leaves the page
        stepping = false;
        arm();
      };
      window.addEventListener("popstate", onList);
      history.back();
      return;
    }
    void ask().then((ok) => {
      if (!ok) return;
      leaving = true;
      disarm();
      historyLayers().whenSettled(() => history.back());
    });
  };
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  /** Agreed to leave: stop guarding, drop the history entry, then run the navigation. */
  const leaveThen = useCallback(async (go?: () => void) => {
    leaving = true;
    disarm();
    await settled();
    go?.();
    // The navigation had its time: if we are still here and dirty, `go` did not leave. Guard again, entry included.
    setTimeout(() => {
      if (!active.current || !dirtyRef.current) return;
      leaving = false;
      arm();
    }, GRACE_MS);
  }, []);

  const confirmLeave = useCallback(
    async (then?: () => void) => {
      if (!dirtyRef.current) {
        // after a save: the entry goes first, so Back is one press (unless another form on the page is still dirty)
        if (!guards.size || (guards.size === 1 && guards.has(onBackRef))) disarm();
        await settled();
        then?.();
        return true;
      }
      if (!(await ask())) return false;
      await leaveThen(then);
      return true;
    },
    [ask, leaveThen],
  );

  useEffect(() => {
    if (!dirty) return;
    active.current = true;
    leaving = false;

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
      if (!a || !leavesPage(e, { href: a.href, target: a.target, download: a.hasAttribute("download") }, location.href)) return;
      e.preventDefault();
      e.stopPropagation();
      void ask().then((ok) => {
        if (!ok) return;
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
    attach(onBackRef);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      active.current = false;
      // saved, cancelled, typed back, or the form is gone: the entry goes too (kept when the page was left)
      detach(onBackRef);
    };
  }, [dirty, ask, leaveThen]);

  return { confirmLeave };
}
