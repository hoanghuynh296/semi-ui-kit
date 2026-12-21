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
