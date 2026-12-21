"use client";
// The Fullscreen API as a setting: where a browser (not an installed app) can take the page fullscreen. Safari on iPad and
// older WebKit have the prefixed names.
import { useCallback, useSyncExternalStore } from "react";

interface FsDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}
interface FsElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const events = ["fullscreenchange", "webkitfullscreenchange"] as const;

// `display-mode: fullscreen` also matches a browser tab while the Fullscreen API holds it, so it is read once, while no element
// is fullscreen (the page just loaded), and kept: an installed app with `display: fullscreen` starts that way.
let startedFullscreen: boolean | null = null;

/** Installed as an app (home screen, desktop install): there is no browser bar to hide, and fullscreen is the app's own `display`. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const d = document as FsDocument;
  if (startedFullscreen === null && !(d.fullscreenElement || d.webkitFullscreenElement)) startedFullscreen = !!window.matchMedia?.("(display-mode: fullscreen)")?.matches;
  return !!window.matchMedia?.("(display-mode: standalone)")?.matches || startedFullscreen === true || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const supported = () => {
  const d = document as FsDocument;
  return (d.fullscreenEnabled || d.webkitFullscreenEnabled || false) && !isInstalledApp();
};
const active = () => {
  const d = document as FsDocument;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement);
};

function subscribe(onChange: () => void) {
  const mq = window.matchMedia?.("(display-mode: standalone)"); // not in jsdom
  for (const e of events) document.addEventListener(e, onChange);
  mq?.addEventListener("change", onChange);
  return () => {
    for (const e of events) document.removeEventListener(e, onChange);
    mq?.removeEventListener("change", onChange);
  };
}

/**
 * Fullscreen for a page that runs in a browser: `null` on the server, in an installed app (standalone / fullscreen display
 * mode, iOS `navigator.standalone`) and where the browser has no Fullscreen API (iPhone Safari); else whether it is on and a
 * `set`. `set(true)` must run inside a press or key handler: browsers refuse it otherwise.
 */
export function useFullscreen(): { on: boolean; set: (on: boolean) => void } | null {
  const v = useSyncExternalStore(subscribe, () => (supported() ? (active() ? "on" : "off") : "none"), () => "none");
  const set = useCallback((on: boolean) => {
    const d = document as FsDocument;
    if (on) {
      const el = document.documentElement as FsElement;
      void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => {});
    } else if (active()) void (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.())?.catch?.(() => {});
  }, []);
  return v === "none" ? null : { on: v === "on", set };
}
