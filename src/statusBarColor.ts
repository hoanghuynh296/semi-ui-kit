// The system bar of an installed app (iOS status bar, Android title bar) takes the page's `theme-color`. A fixed colour cannot
// follow the person's choice of Light / Dark (it is not the OS's), so in an installed app the page sets it from the theme's
// panel colour whenever the theme is applied. A product's own `theme-color` meta (appViewport({ themeColor })) is never touched.
import { isInstalledApp } from "./useFullscreen";

const OWN = "data-semi-theme-color";

/** Set the installed app's bar colour to the current theme's panel (the screen's top edge on a phone). No-op in a browser tab. */
export function syncStatusBarColor() {
  if (typeof document === "undefined" || !isInstalledApp()) return;
  const other = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].some((m) => !m.hasAttribute(OWN));
  if (other) return;
  const color = getComputedStyle(document.documentElement).getPropertyValue("--semi-panel").trim();
  if (!color) return;
  let meta = document.querySelector<HTMLMetaElement>(`meta[${OWN}]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.setAttribute(OWN, "");
    document.head.appendChild(meta);
  }
  if (meta.content !== color) meta.content = color;
}
