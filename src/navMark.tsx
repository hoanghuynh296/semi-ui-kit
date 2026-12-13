"use client";

// Internal (not exported): the attention mark of a navigation item, one drawing for the nav, the rail, the phone tab bar
// and the phone drawer (AppShell, MobileTabBar; docs/DESIGN_SYSTEM.md "Attention marks"). A count in CountBadge, or a
// dot that only says something is new; its words are part of the item's accessible name ("Hộp thư 3", "Đơn hàng Có mới").
import React from "react";
import { CountBadge } from "./CountBadge";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

export interface NavMarkData {
  count?: number;
  dot?: boolean;
}

/** What an item shows: its own count, else a dot when it asks for one or `below` (what is not on screen) has a mark. */
export function navMark(own: NavMarkData, below: NavMarkData[] = []): NavMarkData | null {
  if ((own.count ?? 0) > 0) return { count: own.count };
  return own.dot || below.some((b) => navMark(b)) ? { dot: true } : null;
}

export function NavMark({ mark, className }: { mark: NavMarkData | null; className?: string }) {
  const t = useSemiLocale();
  if (!mark) return null;
  return (
    <>
      {" "}
      {mark.count ? (
        <CountBadge count={mark.count} data-nav-mark="count" className={cn("shrink-0", className)} />
      ) : (
        // semi-lint-allow brand-colour-use: the attention dot, the count badge's fill
        <span data-nav-mark="dot" className={cn("shrink-0 w-2 h-2 rounded-full bg-primary", className)}>
          <span className="sr-only">{t.hasNew}</span>
        </span>
      )}
    </>
  );
}
