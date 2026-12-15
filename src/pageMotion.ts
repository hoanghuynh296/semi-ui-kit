"use client";

// Internal (not exported from the package): the person's choice of page change animation ("Hiệu ứng chuyển trang"). It
// also governs the sliding selected mark of the sidebar nav and the SubNav card (slideMark.tsx).
// Off unless the person turns it on (or the product made it on by default, `<PageEnter defaultOn>`); kept in the
// browser like the theme. No pre-paint script is needed: the animation never plays on a first load, only on a click
// after hydration, so the first paint is the same either way. `prefers-reduced-motion: reduce` forces it off.
import { useSyncExternalStore } from "react";

const KEY = "semi-page-motion";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** What the person chose when storage is blocked: it then lasts until the page is closed. */
let memory: boolean | null = null;
let defaultOn = false;
/** How many page enter wrappers and sliding nav marks are mounted (the shell shows the setting only while something uses it). */
let users = 0;

function readStored(): boolean | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "on" ? true : v === "off" ? false : null;
  } catch {
    return memory;
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => void ((e.key === KEY || e.key === null) && emit()));
}

/** The setting as the person left it (before reduced motion). */
export const pageMotionOn = () => readStored() ?? defaultOn;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The setting as it works: reduced motion turns it off whatever the setting says. */
export const pageMotionActive = () => pageMotionOn() && !reduced();

/** The setting in the browser (a `storage` event tells the other tabs). */
export function setPageMotion(on: boolean) {
  memory = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // storage may be disabled
  }
  emit();
}

/** What a person who never chose gets. A layout-level `PageEnter defaultOn` sets it. */
export function setPageMotionDefault(on: boolean) {
  if (defaultOn === on) return;
  defaultOn = on;
  emit();
}

/** A page enter wrapper or a sliding nav mark is mounted: the shell offers the setting. */
export function registerPageMotionUser() {
  users++;
  emit();
  return () => {
    users--;
    emit();
  };
}

/** The setting for a shell's menu: null while no page uses page enter (and on the server), else the choice and how to set it. */
export function usePageMotionSetting(): { on: boolean; set: (on: boolean) => void } | null {
  const v = useSyncExternalStore(subscribe, () => (users > 0 ? (pageMotionOn() ? "on" : "off") : "none"), () => "none");
  return v === "none" ? null : { on: v === "on", set: setPageMotion };
}

/** Whether the shell has a setting to show (see `usePageMotionSetting`). */
export function usePageMotionAvailable(): boolean {
  return useSyncExternalStore(subscribe, () => users > 0, () => false);
}
