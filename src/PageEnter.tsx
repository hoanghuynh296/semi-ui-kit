"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PageEnterAuto } from "./pageEnterCore";

/**
 * The page change animation, off until the person turns it on ("Hiệu ứng chuyển trang" in the shell's account menu and
 * its phone "Giao diện" screen, added by the shell once a `Page` or `WorkspaceLayout` is on screen: a product writes
 * nothing). When on, a switch of a tab (tab bar, Workspace tabs), a nav item or a SubNav item fades the page content in
 * as one group (450ms, 6px rise) after the title words, which rise only when the title's text changed. Not the first open of
 * the app, Back / Forward, other links, a filter, search, sort or `?tab=` change. `Page` and `WorkspaceLayout` already
 * wrap themselves; put one in the layout around `{children}` only to make it on by default (`<PageEnter defaultOn>`:
 * the person's own choice still wins) or to turn it off for the whole app (`<PageEnter disabled>`, once: no setting
 * is shown either). A `PageEnter` inside another does nothing. `prefers-reduced-motion: reduce` always turns it off.
 */
export function PageEnter({
  routeKey,
  disabled = false,
  defaultOn = false,
  windowMs = 1000,
  children,
}: {
  /** What makes a page new when it changes. Defaults to `usePathname()` (ignores the query string). */
  routeKey?: string;
  /** No page animation for everything inside (also for the `Page`s in it), and no setting offered. @default false */
  disabled?: boolean;
  /** The animation is on for a person who never chose (the setting stays theirs). Off by default: set it once, in the layout, only when the product owner asks. @default false */
  defaultOn?: boolean;
  /** Milliseconds the window stays open after the page has no loading skeleton. @default 1000 */
  windowMs?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <PageEnterAuto data-semi="PageEnter" routeKey={routeKey} path={pathname ?? ""} disabled={disabled} defaultOn={defaultOn} windowMs={windowMs}>
      {children}
    </PageEnterAuto>
  );
}
