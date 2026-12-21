import type { Metadata, Viewport } from "next";
import { appMetadata, appViewport } from "../../../src/appInstall";
import { ToastHost } from "../../../src/Toast";
import { ThemeProvider } from "../../../src/ThemeProvider";
import { Palette } from "./Palette";

// An installable product (DESIGN_SYSTEM.md §2c): the Apple meta tags, viewport-fit=cover and app/manifest.ts, checked in tests/install.spec.ts.
export const metadata: Metadata = { title: "Semi regression app", ...appMetadata({ name: "Semi regression" }) };
export const viewport: Viewport = appViewport();

// ToastHost is bare on purpose: no <Suspense> around it, as the docs show. If it calls a router hook outside a
// boundary, `next build` of /prerender/[id] fails (#82). The CommandPalette is app-wide the same way (#102).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ThemeProvider defaultTheme="light">
          <ToastHost />
          <Palette />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
