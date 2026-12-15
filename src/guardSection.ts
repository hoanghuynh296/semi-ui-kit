"use client";

// Which section of a two-column Page is on screen, and who guards it (docs/DESIGN_SYSTEM.md §9b, rule X1: unsaved values are
// asked about where they are). `Page` publishes the key; `useUnsavedGuard` reads it when its form turns dirty (that is the
// section its values belong to) and registers while the values are on screen; `Page` asks the registered guards before a
// choice in its SubNav leaves the section. No app code: the section is whatever the person typed in.

/** A page with no two-column SubNav: its guards always count. */
export const NO_SECTION = "";
/** A phone's list of items: no values are typed there. */
export const LIST_SECTION = "\u0000list";

let onScreen = NO_SECTION;
const listeners = new Set<() => void>();

export const sectionOnScreen = () => onScreen;
export function subscribeSection(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}
/** `Page` says which item (or the list, or none) is on screen. */
export function setSectionOnScreen(key: string) {
  if (key === onScreen) return;
  onScreen = key;
  for (const l of [...listeners]) l();
}

/** The item a link to the page with no `?sub=` lands on: the default item on a wide screen, `""` (the list) on a phone. */
let landing: () => string = () => NO_SECTION;
export const sectionLanding = () => landing();
export function setSectionLanding(fn: () => string) {
  landing = fn;
}

/** What a guard offers while its values are on screen. */
export interface SectionGuard {
  /** Ask the person; true when they agreed to lose the values. */
  ask: () => Promise<boolean>;
  /** After "Rời đi": stop guarding and drop the history entry, so the move that follows is the only one. */
  leave: () => Promise<void>;
}
const live = new Set<SectionGuard>();
export function registerSectionGuard(guard: SectionGuard) {
  live.add(guard);
  return () => void live.delete(guard);
}

/**
 * Runs `move` (a choice in the SubNav) straight away when no guard holds values on screen, else asks once and runs it only
 * when the person agrees. `Page` calls this; an app moving between items in code uses its form's `confirmLeave`.
 */
export function leaveSection(move: () => void) {
  const guards = [...live];
  if (!guards.length) return move();
  void guards[0].ask().then(async (ok) => {
    if (!ok) return;
    for (const g of guards) await g.leave();
    move();
  });
}
