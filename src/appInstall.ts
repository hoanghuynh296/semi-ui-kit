// The set-up that makes a product open as its own app when it is added to a home screen: the web app manifest, the
// Apple meta tags and the viewport. Server-safe (no "use client"); shapes match Next's App Router `MetadataRoute.Manifest`,
// `Metadata` and `Viewport`, so they type-check without this package depending on Next's types. Rules: docs/DESIGN_SYSTEM.md
// "Install as an app".

import tokens from "../tokens/tokens.json";

/** Semi's page background (`color-canvas`, tokens.json) in dark and light: the manifest's splash colour follows the product's default theme. */
const CANVAS = tokens.semantic["color-canvas"];

/** One icon of the manifest. Android and desktop install need a 192 and a 512 px PNG; iOS reads the `apple-touch-icon` (180 px, app/apple-icon.png) first. */
export interface AppIcon {
  src: string;
  /** "192x192", "512x512", or "any" for an SVG. */
  sizes: string;
  type?: string;
  /** `maskable` icons have their own safe zone (the logo inside the middle 80%): give one as a separate file, never reuse the `any` one. */
  purpose?: "any" | "maskable" | "monochrome";
}

/** The slice of a brand kit's `dist/brand.json` the manifest reads (import the whole file: `import brand from "@acme/brand/dist/brand.json"`). */
export interface AppBrand {
  name: string;
  primary?: { fill: string };
}

export interface AppManifestOptions {
  /** The product's name as people read it under the icon and on the splash: "3D Noobs Manager". */
  name: string;
  /** What fits under an icon (about 12 characters). Default: `name`. */
  shortName?: string;
  description?: string;
  /** The brand kit's `dist/brand.json`: its primary colour becomes `theme_color` when `themeColor` is not given. */
  brand?: AppBrand;
  /** The colour of the system bar around the app (Android, desktop). Default: the brand's primary, else Semi's canvas. */
  themeColor?: string;
  /** The splash colour while the app starts. Default: Semi's canvas of `theme` (what the app paints first). */
  backgroundColor?: string;
  /** The product's default theme, for the splash colour. Default `dark`; `system` is not known on the server, so pass the one people see most. */
  theme?: "dark" | "light";
  /** Where the app lives, with the base path, ending in `/`. It is the scope: every route of the product sits under it. Default `/`. */
  root?: string;
  /** The page the app opens on, under `root`: "" (default, the root) or "inbox/". */
  startPath?: string;
  /** Default: the three files `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`. */
  icons?: AppIcon[];
  /** `standalone` (default): no browser bar. `fullscreen` also hides the status bar, `minimal-ui` keeps a back / reload bar. */
  display?: "standalone" | "fullscreen" | "minimal-ui";
  lang?: string;
}

/** What `app/manifest.ts` returns (Next's `MetadataRoute.Manifest` takes it as is). */
export interface AppManifest {
  id: string;
  name: string;
  short_name: string;
  description?: string;
  start_url: string;
  scope: string;
  display: "standalone" | "fullscreen" | "minimal-ui";
  theme_color: string;
  background_color: string;
  lang?: string;
  icons: AppIcon[];
}

const DEFAULT_ICONS: AppIcon[] = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);

/**
 * The web app manifest of a product, for Next's `app/manifest.ts`. `scope` is the app root, so every route stays inside the
 * app: a link that leaves the scope opens iOS's browser bar. Name, colours and icons come from the product's brand kit.
 *
 *     export default function manifest(): MetadataRoute.Manifest {
 *       return appManifest({ name: "3D Noobs Manager", brand, root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/` });
 *     }
 */
export function appManifest(o: AppManifestOptions): AppManifest {
  const root = withSlash(o.root ?? "/");
  const prefix = root === "/" ? "" : root.slice(0, -1); // a base path puts the default icons under it too
  return {
    id: root,
    name: o.name,
    short_name: o.shortName ?? o.name,
    ...(o.description ? { description: o.description } : {}),
    start_url: `${root}${o.startPath ?? ""}`,
    scope: root,
    display: o.display ?? "standalone",
    theme_color: o.themeColor ?? o.brand?.primary?.fill ?? CANVAS[o.theme ?? "dark"],
    background_color: o.backgroundColor ?? CANVAS[o.theme ?? "dark"],
    ...(o.lang ? { lang: o.lang } : {}),
    icons: o.icons ?? DEFAULT_ICONS.map((i) => ({ ...i, src: `${prefix}${i.src}` })),
  };
}

export interface AppMetadataOptions {
  /** The name under the home-screen icon (`apple-mobile-web-app-title`). */
  name: string;
  /**
   * The iOS status bar of the installed app. `default` (the default): the page starts below the bar, text follows the system appearance.
   * `black-translucent`: the page draws under the bar (white text always; use it only on an always-dark product).
   */
  statusBarStyle?: "default" | "black" | "black-translucent";
  /** The manifest's URL when it is not Next's own `app/manifest.ts` (that one is linked by Next). */
  manifest?: string;
}

/**
 * The Apple meta tags and the application name, for the root layout's `metadata`:
 * `export const metadata: Metadata = { title, ...appMetadata({ name }) }`. Next's `appleWebApp.capable` writes
 * `mobile-web-app-capable`; `apple-mobile-web-app-capable` is added through `other`, because iOS Safari older than 16.4 reads only that one.
 */
export function appMetadata(o: AppMetadataOptions) {
  return {
    applicationName: o.name,
    ...(o.manifest ? { manifest: o.manifest } : {}),
    appleWebApp: { capable: true, title: o.name, statusBarStyle: o.statusBarStyle ?? "default" },
    other: { "apple-mobile-web-app-capable": "yes" },
  };
}

export interface AppViewportOptions {
  /** The browser bar colour on Android and in the installed app. Default: none (the brand's primary is usually too loud for a bar: pass `appManifest(...).theme_color` to match the manifest). */
  themeColor?: string;
}

/**
 * The viewport of a product, for the root layout's `export const viewport`: device width, `viewport-fit=cover` (the page may
 * reach the screen's edges; `AppShell` pads the notch, the status bar and the home indicator itself, from `env(safe-area-inset-*)`)
 * and no zoom lock.
 */
export function appViewport(o: AppViewportOptions = {}) {
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover" as const,
    ...(o.themeColor ? { themeColor: o.themeColor } : {}),
  };
}
