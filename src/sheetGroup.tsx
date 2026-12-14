"use client";

// Internal: the inset grouped list of the phone sheets (FilterSheet, OptionSheet), iOS style. The sheet's surface is
// `bg-canvas` (`Drawer grouped`); rows sit in rounded `bg-panel` groups with space between them, and a row's separator is
// inset to where its text starts (after the icon when the group has icons), never edge to edge. A group's rows all carry
// an icon or none does (`groupIcons`).
import React from "react";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

/** One group: a rounded card of rows on the sheet's canvas. */
export const SHEET_GROUP = "rounded-card bg-panel overflow-hidden";
/** The small heading above a group (a section of options, "Gợi ý"). */
export const SHEET_GROUP_HEAD = "px-4 pb-1.5 text-chrome font-medium text-muted truncate semi-marks";
/** The muted line under the last group (the number of results). */
export const SHEET_FOOTNOTE = "px-4 pt-2 text-chrome text-muted";

/**
 * A row of a group: 44px or more, its separator on top (none on the first row), inset to the text: `icon` when the
 * group's rows have icons.
 */
export function sheetRow(icon: boolean): string {
  return cn(
    "relative w-full min-h-11 semi-touch:min-h-(--semi-touch-target) px-4 py-2 flex items-center gap-3 text-left text-ui outline-none transition-hover",
    "before:absolute before:top-0 before:end-0 before:border-t before:border-line first:before:hidden",
    icon ? "before:start-12" : "before:start-4",
    "focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid",
  );
}
/** A row you press (a link to options, a check row). */
export const SHEET_ROW_PRESS = "cursor-pointer hover:bg-item-hover active:bg-item-hover disabled:opacity-40 disabled:cursor-not-allowed";

/** Icons are shown in a group only when every row has one: one row without an icon drops them all. */
export function groupIcons<T>(rows: readonly T[], has: (row: T) => unknown): boolean {
  return rows.length > 0 && rows.every((r) => Boolean(has(r)));
}

/** "Xong" at the trailing side of a sheet's head. */
export function SheetDone({ onClick, onKeyDown }: { onClick: () => void; onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement> }) {
  const t = useSemiLocale();
  return (
    <Button variant="primary" shape="round" onClick={onClick} onKeyDown={onKeyDown}>
      {t.selectDone}
    </Button>
  );
}

/** A text action at the leading side of a sheet's head ("Đặt lại", "Bỏ chọn"); disabled while there is nothing to undo. */
export function SheetLead({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="subtle" shape="round" onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}
