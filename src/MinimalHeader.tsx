"use client";

// Minimal page header (#96, L18 of the #94 study): optionally a short title on the left, and at most one text link
// plus one primary action on the right. Under AppShell the route header already shows the trail (useRecordCrumb), so
// `left` is omitted or a short title there; a Breadcrumb in `left` is for a frame without AppShell (ds#344). It opens a detail or settings page inside AppShell, above
// the page's own heading (PageTitle / TextTabs). A list page has no MinimalHeader: its action sits on the title row
// (PageTitle `actions`) above a StickyContextBar, or in its SubpageToolbar. Under AppShell on a phone nothing stands
// above a title: written before one, this row moves under it (C-116).
import React from "react";
import { MovesBelowTitle } from "./shellPhone";
import { cn } from "../styles/utils";

export interface MinimalHeaderProps {
  /**
   * Left side, optional. Under `AppShell` leave it out (the route header shows the trail via `useRecordCrumb`) or pass a
   * short title when no `PageTitle` follows; a `Breadcrumb` here is for a frame without `AppShell`. Truncates, never
   * wraps the row. Without `left`, pass `primary` (a row with neither renders nothing below `sm`).
   */
  left?: React.ReactNode;
  /** One text link (a `Link` / `ExternalLink`: "Hướng dẫn", "Xem lịch sử"). Hidden below `sm`, so do not put the only way to something here. */
  link?: React.ReactNode;
  /** One primary action (`<Button variant="primary">`); a second action belongs in the page or a `Menu`. */
  primary?: React.ReactNode;
  className?: string;
}

export function MinimalHeader({ left, link, primary, className }: MinimalHeaderProps) {
  return (
    <MovesBelowTitle part="page-header">
    <header
      data-semi="MinimalHeader"
      data-minimal-header=""
      className={cn("flex items-center gap-3 min-h-12 mb-4 min-w-0", !left && !primary && "max-sm:hidden", className)}
    >
      <div className="flex-1 min-w-0 truncate">{left}</div>
      {link && <div className="hidden sm:flex items-center shrink-0 text-control font-medium">{link}</div>}
      {primary && <div className="flex items-center shrink-0">{primary}</div>}
    </header>
    </MovesBelowTitle>
  );
}
