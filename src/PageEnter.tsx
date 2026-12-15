"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PageEnterAuto } from "./pageEnterCore";

/**
 * Runs `motion-enter` + `motion-stagger` (title, blocks, first ~10 rows / cards) once for every new page, without a
 * layout box (`display: contents`). `Page` and `WorkspaceLayout` already wrap themselves, so a product writes nothing;
 * put one in the layout around `{children}` only to turn it off for the whole app (`<PageEnter disabled>`, once). A
 * `PageEnter` inside another does nothing: the outer one decides. New page = a first open, a route change (nav link,
 * tab bar tab), a Workspace tab or a SubNav item; never Back / Forward, a filter, search, sort or `?tab=` change. The
 * window closes about a second after the loading skeletons are gone, so rows that arrive later do not animate. Under
 * `prefers-reduced-motion: reduce` the entrance is opacity only.
 */
export function PageEnter({
  routeKey,
  disabled = false,
  windowMs = 1000,
  children,
}: {
  /** What makes a page new when it changes. Defaults to `usePathname()` (ignores the query string). */
  routeKey?: string;
  /** No enter animation for everything inside (also for the `Page`s in it). @default false */
  disabled?: boolean;
  /** Milliseconds the window stays open after the page has no loading skeleton. @default 1000 */
  windowMs?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <PageEnterAuto data-semi="PageEnter" routeKey={routeKey} path={pathname ?? ""} disabled={disabled} windowMs={windowMs}>
      {children}
    </PageEnterAuto>
  );
}
