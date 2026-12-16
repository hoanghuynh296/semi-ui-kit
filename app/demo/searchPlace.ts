"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => undefined;

/** The test pages of the sticky bar: `?search=bar` keeps the page's `SearchPill` in its bar on a wide layout (`place="bar"`), the
 * way a frame without AppShell's header has it; without it the pill is in the route header (round 114c, E3). */
export function useSearchPlace(): "auto" | "bar" {
  return useSyncExternalStore(
    noop,
    () => (new URLSearchParams(window.location.search).get("search") === "bar" ? "bar" : "auto"),
    () => "auto",
  );
}
