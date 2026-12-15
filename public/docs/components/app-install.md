# Install as an app

What a product adds so that it opens as its own app from a home screen, with no browser bar on any route: appManifest (app/manifest.ts: name, colours, icons, scope = the app root), appMetadata (the Apple meta tags) and appViewport (viewport-fit=cover) in the root layout; useFullscreen is the Fullscreen API as a setting, and FullscreenRow is the "Toàn màn hình" switch of "Giao diện" (browser tabs only).

## When to use

- Every product that renders AppShell: people add it to their phone or tablet home screen (semi-lint warns no-manifest without a manifest).
- A control of your own that takes a viewer or a kiosk screen fullscreen in a browser tab (useFullscreen).

## Use something else when

| Need | Use |
|---|---|
| A theme or language choice | AccountMenu preferences (the "Giao diện" screen) |
| A link that opens another site | ExternalLink |

## Import

```tsx
import { appManifest, appMetadata, appViewport, useFullscreen, FullscreenRow } from "@semi/ui";
```

## Examples

### app/manifest.ts

The web app manifest of a product: name, colours and the scope. The preview prints what it returns.

```tsx
import { appManifest } from "@semi/ui";
// import brand from "@acme/brand/dist/brand.json";  // the brand kit's file: its name is the default `name`

// app/manifest.ts: Next serves it as /manifest.webmanifest and links it from every page. In your app write
//   export default function manifest() { return manifestOf(); }
// `root` is the scope and the start URL: the whole app, with its base path, so every route stays inside it.
function manifestOf() {
  return appManifest({
    // brand,
    name: "Acme Manager",
    shortName: "Acme",
    theme: "dark", // the product's default theme: its splash colour and the bar before the page loads
    root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`,
    // icons: PNG files in public/ (defaults: icon-192.png, icon-512.png, icon-maskable-512.png), from the brand's mark
  });
}

// The preview shows what the manifest holds.
export default function ManifestExample() {
  return <pre className="text-ui text-body overflow-x-auto">{JSON.stringify(manifestOf(), null, 2)}</pre>;
}
```

### Root layout: Apple meta tags and viewport

metadata with appMetadata, viewport with appViewport, ThemeScript and ThemeProvider.

```tsx
import { appMetadata, appViewport, ThemeProvider, ThemeScript } from "@semi/ui";

// app/layout.tsx of an installable product: the Apple meta tags in `metadata`, `viewport-fit=cover` in `viewport`.
export const metadata = { title: "Acme Manager", ...appMetadata({ name: "Acme Manager" }) };
export const viewport = appViewport();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <ThemeScript defaultTheme="dark" />
      </head>
      <body className="bg-app text-body">
        {/* ThemeProvider keeps the installed app's status bar on the theme */}
        <ThemeProvider defaultTheme="dark">{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

### A fullscreen switch of your own

```tsx
"use client";

import { Switch, useFullscreen } from "@semi/ui";

// "Giao diện" already has this switch; use the hook only for a control of your own (a viewer's toolbar).
// null: nothing to offer (an installed app, a browser without the Fullscreen API such as iPhone Safari).
export default function FullscreenSwitch() {
  const fs = useFullscreen();
  if (!fs) return <p className="text-ui text-muted">Full screen is not available here.</p>;
  return <Switch label="Toàn màn hình" checked={fs.on} onChange={fs.set} />;
}
```

## API

### appManifest

The web app manifest of a product, for Next's `app/manifest.ts`. `scope` is the app root, so every route stays inside the
app: a link that leaves the scope opens iOS's browser bar. Name, colours and icons come from the product's brand kit.

    export default function manifest(): MetadataRoute.Manifest {
      return appManifest({ name: "3D Noobs Manager", brand, root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/` });
    }

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` | `string` |  | The product's name as people read it under the icon and on the splash: "3D Noobs Manager". Default: the brand kit's name. |
| `shortName` | `string` |  | What fits under an icon (about 12 characters). Default: `name`. |
| `description` | `string` |  |  |
| `brand` | `AppBrand` |  | The brand kit's `dist/brand.json`: its name is the default `name`, its primary colour is `themeColor: "brand"`. |
| `themeColor` | `string` |  | The colour of the system bar around the app before the page has loaded (Android title bar, desktop window, the iOS bar until the page sets its own: see `ThemeProvider`). Default: Semi's panel of `theme`, which is what the app's first screen paints at its top. `"brand"`: the brand's primary (a coloured bar; give a brand whose bar colour is part of its look). Or any colour. |
| `backgroundColor` | `string` |  | The splash colour while the app starts. Default: Semi's canvas of `theme` (what the app paints first). |
| `theme` | `'light' \| 'dark'` |  | The product's default theme, for the splash colour. Default `dark`; `system` is not known on the server, so pass the one people see most. |
| `root` | `string` |  | Where the app lives, with the base path, ending in `/`. It is the scope: every route of the product sits under it. Default `/`. |
| `startPath` | `string` |  | The page the app opens on, under `root`: "" (default, the root) or "inbox/". |
| `icons` | `AppIcon[]` |  | Default: the three files `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`. |
| `display` | `'standalone' \| 'fullscreen' \| 'minimal-ui'` |  | `standalone` (default): no browser bar. `fullscreen` also hides the status bar, `minimal-ui` keeps a back / reload bar. |
| `lang` | `string` |  |  |

### appMetadata

The Apple meta tags and the application name, for the root layout's `metadata`:
`export const metadata: Metadata = { title, ...appMetadata({ name }) }`. Next's `appleWebApp.capable` writes
`mobile-web-app-capable`; `apple-mobile-web-app-capable` is added through `other`, because iOS Safari older than 16.4 reads only that one.

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` * | `string` |  | The name under the home-screen icon (`apple-mobile-web-app-title`), the same as the manifest's `name` / `shortName`. |
| `statusBarStyle` | `'default' \| 'black' \| 'black-translucent'` |  | The iOS status bar of the installed app. `default` (the default; measured on iOS 26): the page starts below the bar, the bar is tinted with the page's `theme-color` and its text turns light or dark to read on it. `black-translucent`: the page draws under the bar (the shell pads it by `env(safe-area-inset-top)`); its text is always white, so only for an always-dark product. |
| `manifest` | `string` |  | The manifest's URL when it is not Next's own `app/manifest.ts` (that one is linked by Next). |

### appViewport

The viewport of a product, for the root layout's `export const viewport`: device width, `viewport-fit=cover` (the page may
reach the screen's edges; `AppShell` pads the notch, the status bar and the home indicator itself, from `env(safe-area-inset-*)`)
and no zoom lock.

| Prop | Type | Default | Description |
|---|---|---|---|
| `themeColor` | `string` |  | A fixed `theme-color` (the browser bar on Android and iOS Safari, the system bar of the installed app). Default: none: an installed app takes the theme's panel colour from `ThemeProvider` and follows the person's Light / Dark, which a fixed colour cannot. A fixed one stops that. |

### useFullscreen

Fullscreen for a page that runs in a browser: `null` on the server, in an installed app (standalone / fullscreen display
mode, iOS `navigator.standalone`) and where the browser has no Fullscreen API (iPhone Safari); else whether it is on and a
`set`. `set(true)` must run inside a press or key handler: browsers refuse it otherwise.

No props of its own.

### FullscreenRow

A row that takes the page fullscreen and back, for a browser tab (desktop browsers, Safari on iPad). It renders nothing in an
installed app (the app is already without a browser bar, see "Install as an app") and where the browser has no Fullscreen API.

| Prop | Type | Default | Description |
|---|---|---|---|
| `className` | `string` |  |  |

## Accessibility

- The fullscreen switch is a native switch button named "Toàn màn hình": Space and Enter toggle it, and Escape leaves fullscreen, as the browser does.

## Notes

- Scope: `root` is the manifest's `scope`, `start_url` and `id`; every route of the product must sit under it. A link that leaves the scope opens iOS's browser bar (a Safari sheet over the app); with no manifest iOS takes the scope from the page that was added, so a shortcut added on one screen shows the bar on every other. Use the base path with `root` when the app is served under one.
- Files a product adds: app/manifest.ts, the metadata and viewport of app/layout.tsx, PNG icons in public/ (icon-192.png, icon-512.png, icon-maskable-512.png) and app/apple-icon.png (180 x 180), all from the brand kit's mark. /semi-new-app writes them; /semi-check adds them to an app without.
- Status bar (iOS 26, measured): `default` style starts the page below the bar and tints the bar with the page's theme-color, with light or dark text to read on it. ThemeProvider keeps that meta on the theme's panel colour in an installed app, following the person's Light / Dark; give `appViewport({ themeColor })` only to pin one colour. iOS ignores `background_color` (the splash is white).
- Safe areas: viewport-fit=cover lets the page reach the screen's edges. AppShell pads them itself (from md its frame, below md the route header, the column and the tab bar); a full-screen layer of your own pads with env(safe-area-inset-*).
- FullscreenRow is drawn by the "Giao diện" screen: a product adds nothing. It renders nothing in an installed app (display-mode standalone / fullscreen, navigator.standalone) and where there is no Fullscreen API (iPhone Safari).

<!-- GENERATED by scripts/build-docs.mjs from examples/app-install/ and the types in src/ -->
