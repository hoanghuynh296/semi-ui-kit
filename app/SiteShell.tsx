"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { type ShellNavSection } from "../src/AppShell";
import { ICONS } from "../src/Icon";
import { ThemeSwitcher } from "../src/ThemeProvider";
import { DocsShell } from "../site/DocsShell";
import pkg from "../package.json";
import { Badge } from "../src/Badge";
import { ComponentInspector } from "./inspector/Inspector";
import { InspectorToggle } from "./inspector/InspectorToggle";

const ICON_COUNT = Object.keys(ICONS).length;

/** Semi's own docs: the shared DocsShell (site/) plus the Semi pages. */
const START: ShellNavSection[] = [
  {
    label: "Bắt đầu",
    items: [
      { id: "home", label: "Giới thiệu", shortLabel: "Home", icon: "sparkles", href: "/" },
      { id: "components", label: "Tất cả component", shortLabel: "UI", icon: "grid", href: "/components/" },
      { id: "foundations", label: "Foundations", shortLabel: "Tokens", icon: "palette", href: "/foundations/" },
      { id: "icons", label: "Icons", shortLabel: "Icons", icon: "shapes", href: "/icons/" },
      { id: "logos", label: "Logos", shortLabel: "Logos", icon: "tag", href: "/logos/" },
      { id: "showcase", label: "Showcase", shortLabel: "Demo", icon: "package", href: "/demo/showcase/" },
    ],
  },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  // /demo/*: an example that is a whole app shell itself (examples/app-shell/full.tsx) renders without the docs shell
  const pathname = usePathname();
  if (pathname?.startsWith("/demo/"))
    return (
      <>
        {children}
        <ComponentInspector />
      </>
    );
  return (
    <>
      <DocsShell
        productName="Semi Design"
        logoIcon="sparkles"
        sections={START}
        mainAction={{ label: "GitHub Repository", icon: "external", href: "https://github.com/hoanghuynh296/semi-ui-kit", external: true }}
        // the theme menu (Light / Dark / System, keeps "system") is a 32px icon button of the nav strip
        actions={<ThemeSwitcher variant="menu" />}
        // the version and the inspector switch sit at the bottom of the nav: the strip has room for 32px icon buttons only
        navNote={
          <>
            <span className="inline-flex items-center gap-2">
              @semi/ui v{pkg.version}
              <Badge size="sm">{ICON_COUNT} icon</Badge>
            </span>
            <InspectorToggle />
          </>
        }
      >
        {children}
      </DocsShell>
      {/* Hover a piece of an example: its component name, description and page (#194). Outside main: its live region
          and card are not part of the page column. */}
      <ComponentInspector />
    </>
  );
}
