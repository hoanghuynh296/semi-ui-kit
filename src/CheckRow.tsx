"use client";

import React from "react";
import { Icon, type IconName } from "./Icon";
import { MatchText } from "./matchText";
import { SHEET_ROW_PRESS, sheetRow } from "./sheetGroup";
import { cn } from "../styles/utils";

/**
 * One choice of a list in a sheet (iOS inset grouped style): a row of a rounded group, its separator inset to the text,
 * the label, its count and a check mark at the end while chosen. Put the rows of one group in one `rounded-card bg-panel`
 * box on a `bg-canvas` surface (`Drawer grouped`); give every row of a group an icon or none. A radio
 * (`mode="single"`, put in a `role="radiogroup"`) or a checkbox (`"multi"`, in a `role="group"`). `query` bolds the
 * matching part of the label. At least 44px high.
 */
export function CheckRow({
  label,
  checked,
  onChange,
  mode = "multi",
  count,
  query,
  disabled,
  tabIndex,
  rowKey,
  icon,
  leading,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  mode?: "single" | "multi";
  /** Rows with this choice. */
  count?: number;
  /** The search text: its match in the label is bold. */
  query?: string;
  disabled?: boolean;
  /** Roving tabindex of the list (OptionSheet): 0 for the one tab stop, -1 for the rest. */
  tabIndex?: number;
  /** Identifies the row for the list's arrow keys. */
  rowKey?: string;
  /** An icon before the label (a `FilterOption.icon`). */
  icon?: IconName;
  /** Anything else before the label (a `CustomSelect` option's icon node). */
  leading?: React.ReactNode;
  /** Tooltip. */
  title?: string;
}) {
  return (
    <button
      type="button"
      role={mode === "single" ? "radio" : "checkbox"}
      aria-checked={checked}
      disabled={disabled}
      tabIndex={tabIndex}
      data-row={rowKey}
      title={title}
      onClick={onChange}
      data-semi="CheckRow"
      className={cn(sheetRow(Boolean(icon || leading)), SHEET_ROW_PRESS, checked ? "text-strong font-medium" : "text-body")}
    >
      {icon && <Icon name={icon} size="md" className="icon-unset-5 text-muted shrink-0" />}
      {leading}
      <span className="flex-1 min-w-0 break-words semi-marks">
        <MatchText text={label} query={query} />
      </span>
      {count !== undefined && <span className="text-muted tabular-nums shrink-0">{count.toLocaleString("vi-VN")}</span>}
      <span className="w-5 shrink-0 flex justify-center" aria-hidden>
        {checked && <Icon name="check" size="sm" className="icon-unset-4 text-strong" />}
      </span>
    </button>
  );
}
