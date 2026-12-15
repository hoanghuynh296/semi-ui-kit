# Theme

Light / dark / system: ThemeScript applies the stored theme before paint, ThemeProvider keeps it, ThemeSwitcher (three-way: segmented, or variant="menu" as one icon button) and ThemeToggle switch it, useThemeUtility() is an AppShell `tools` item for an app without an account menu (which already holds the theme). data-theme on any element re-scopes every token inside it.

## When to use

- Once in every app's root layout. In an app the theme is chosen in "Giao diện", an item of Settings that AppShell draws from header.account (an app with no Settings item keeps one "Giao diện" item in the avatar menu, which opens a dialog); only an app with no avatar menu puts the segmented ThemeSwitcher in its settings page. useThemeUtility() in AppShell's `tools` only when the app has neither an avatar menu nor a settings page; variant="menu" and ThemeToggle are for screens outside an app (a docs or marketing header).

## Import

```tsx
import { ThemeProvider, ThemeScript, ThemeSwitcher, ThemeToggle, useTheme, useThemeUtility, themeScript } from "@semi/ui";
```

## Examples

### Switchers

```tsx
"use client";

import { ThemeSwitcher, ThemeToggle, useTheme } from "@semi/ui";

export default function ThemeSwitchers() {
  const { theme, resolvedTheme } = useTheme();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ThemeSwitcher showLabels />
      <ThemeSwitcher />
      <ThemeSwitcher variant="menu" />
      <ThemeToggle />
      <span className="text-ui text-muted tabular-nums">
        theme = {theme} · resolved = {resolvedTheme}
      </span>
    </div>
  );
}
```

### Scoped theme

data-theme on a wrapper fixes the theme of everything inside it.

```tsx
import { Badge, Button, Card } from "@semi/ui";

export default function ThemeScope() {
  return (
    <div className="grid gap-3 @2xl:grid-cols-2">
      {(["light", "dark"] as const).map((t) => (
        <div key={t} data-theme={t} className="rounded-card border border-line bg-canvas p-3">
          <Card className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-ui font-medium text-strong">data-theme="{t}"</span>
              <Badge tone="emerald">
                Online
              </Badge>
            </div>
            <Button variant="primary" icon="check">
              Lưu
            </Button>
          </Card>
        </div>
      ))}
    </div>
  );
}
```

### Root layout

```tsx
import { ConfirmHost, TaskHost, ThemeProvider, ThemeScript, ToastHost } from "@semi/ui";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="bg-canvas text-body">
        <ThemeProvider>
          {children}
          <ToastHost />
          <ConfirmHost />
          <TaskHost />
        </ThemeProvider>
      </body>
    </html>
  );
}
```

## API

### ThemeProvider

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` * | `React.ReactNode` |  |  |
| `defaultTheme` | `'light' \| 'dark' \| 'system'` | `"dark"` |  |
| `storageKey` | `string` | `"semi-theme"` |  |
| `attribute` | `string` | `"data-theme"` |  |

### ThemeScript

Render inside <head> of the root layout, with the same options as ThemeProvider:
  <html lang="vi" suppressHydrationWarning><head><ThemeScript /></head><body><ThemeProvider>…

| Prop | Type | Default | Description |
|---|---|---|---|
| `defaultTheme` | `'light' \| 'dark' \| 'system'` |  |  |
| `storageKey` | `string` |  |  |
| `attribute` | `string` |  |  |

### ThemeSwitcher

Three-way theme picker (Sáng · Tối · Hệ thống): segmented for settings pages and sidebar footers, `variant="menu"` as one icon button. ThemeToggle is the one-tap dark/light flip.

| Prop | Type | Default | Description |
|---|---|---|---|
| `variant` | `'menu' \| 'segmented'` | `"segmented"` | `segmented` (default): the three choices side by side, for the settings page of an app with no avatar menu. `menu`: one icon button (the chosen mode's icon) whose Menu lists the three with the current one checked, for the header of a screen outside an app (docs, marketing). In an app the route header's account avatar menu holds the theme. |
| `showLabels` | `boolean` |  | Show the text label next to each icon (default: icons only, label in the tooltip). `segmented` only. |
| `fullWidth` | `boolean` |  | Stretch to the container width (sidebar footers, settings rows). `segmented` only. |
| `labels` | `Record<Theme, string>` |  | Override the labels (default: the SemiLocaleProvider strings). |
| `className` | `string` |  |  |

### ThemeToggle

Theme toggle button: seamlessly switches between Dark and Light mode.

| Prop | Type | Default | Description |
|---|---|---|---|
| `className` | `string` | `""` |  |
| `size` | `'sm' \| 'md'` | `"md"` |  |

## Accessibility

- ThemeSwitcher is a radio group; nothing is marked selected until the stored theme is known (no flash).
- variant="menu" is an icon button named after the theme (aria-haspopup="menu"); its Menu lists the three choices as radio items (menuitemradio), opening on the current one: ↑/↓ move, Enter / Space pick, Escape closes and returns focus.
- Every theme follows the system's increase-contrast setting (prefers-contrast: more, 1.5.0+): stronger lines, field borders and secondary text, brand fills unchanged. Nothing to set; scoped themes follow too.

<!-- GENERATED by scripts/build-docs.mjs from examples/theme/ and the types in src/ -->
