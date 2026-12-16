"use client";

// A list row: a leading icon / avatar / image, a title with a description, meta on the right and actions. ItemGroup
// stacks rows in a card with dividers (settings lists, files, members, notifications).
// 1.0 (#149): supports non-nested selection (`selectable` / `checked` / `onCheckedChange`, bg-item-checked) and the
// open record state (`selected`, bg-item-selected) with keyboard-accessible sibling controls.
import React, { useId, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import type { SemiName } from "./a11y";
import { Checkbox } from "./Choice";
import { Icon, type IconName } from "./Icon";
import { useSemiLocale } from "./locale";
import { useOneLineRows } from "./readerContext";
import { useLongPress } from "./useLongPress";
import { CARD } from "../styles/surfaces";
import { FOCUS_RING, cn, TOUCH_ROW } from "../styles/utils";

export function Item({
  icon,
  media,
  title,
  badge,
  description,
  meta,
  actions,
  href,
  onClick,
  selectable: selectableProp,
  checked = false,
  onCheckedChange,
  selectLabel,
  selected = false,
  "aria-label": ariaLabel,
  "aria-disabled": ariaDisabled = false,
  disabledReason,
  truncate: truncateProp,
  className,
  "data-semi": semi = "Item",
}: SemiName & {
  /** A leading icon (or pass `media` for an Avatar, IconTile or image). */
  icon?: IconName;
  media?: React.ReactNode;
  title: React.ReactNode;
  /** One small mark right after the title's last word (`<NewTag />` for "Mới", `<CountBadge>` for a count): inline, so a
   *  wrapping title takes the row's full width and the mark follows its last line. Pass it here, never inside `title`. */
  badge?: React.ReactNode;
  /** The second line. A status here is a `<Badge size="sm">`, which keeps its filled icon, never bare text. */
  description?: React.ReactNode;
  /**
   * Right-aligned detail: one short thing, a value, a time or a Badge. Not two: on a phone a row with an amount and a
   * status keeps the amount here and says the status in `description`, or it grows to three lines.
   */
  meta?: React.ReactNode;
  /**
   * Buttons or a Menu at the end (stay clickable on a linked row). Where the text would get too narrow beside them they
   * move to a line of their own under it, at the end.
   */
  actions?: React.ReactNode;
  /** Make the whole row a link (next/link). */
  href?: string;
  /** Make the whole row a button. */
  onClick?: () => void;
  /**
   * Show a leading selection checkbox as a sibling control (never nested inside the row link / button). Default: shown
   * when `onCheckedChange` is given; `false` hides it. On a touch device (every phone and iPad, `useTouchDevice`) the boxes are hidden until a row is
   * long-pressed (that ticks it; then a tap ticks, and unticking the last one leaves); they stay in the tab order and show
   * when focused, the keyboard and screen-reader way in. The list is the rows' `ItemGroup`, or for rows outside one their
   * shared parent: keep selectable rows siblings (a wrapper per row, such as an `li`, needs `data-item-list` on the list).
   */
  selectable?: boolean;
  /** Checked state in selection mode (`bg-item-checked`). */
  checked?: boolean;
  /** Called when the selection checkbox changes. */
  onCheckedChange?: (checked: boolean) => void;
  /** Accessible name for the selection checkbox (defaults to `"Chọn <title>"` when `title` is text). */
  selectLabel?: string;
  /** Open / active record state (`bg-item-selected`, `aria-current="true"`). */
  selected?: boolean;
  /** One clear name for the row's link / button, instead of its title, description and meta read in one go. */
  "aria-label"?: string;
  /** A locked row (with `href` or `onClick`): it stays in the tab order and is announced as unavailable, but does not act,
   *  has no hover and no chevron, and its title is muted. `selectable` and `actions` keep working. @default false */
  "aria-disabled"?: boolean | "true" | "false";
  /** Why the row is locked; shows under the description (wraps) and is read with the row. Only with `aria-disabled`. */
  disabledReason?: React.ReactNode;
  /**
   * The title and the description are one line each, cut with an ellipsis: for rows of what people wrote (a subject, the
   * last message). Without it they wrap, long unbroken strings too. @default true in a `ListReaderLayout`'s list
   */
  truncate?: boolean;
  className?: string;
}) {
  const selectable = selectableProp ?? onCheckedChange !== undefined;
  const press = useLongPress();
  // the list a row belongs to: its ItemGroup (or a container marked data-item-list), else the rows' shared parent
  const inSelection = (row: HTMLElement) => Boolean((row.closest("[data-item-list]") ?? row.parentElement ?? row).querySelector("[data-item-check] input:checked"));
  const t = useSemiLocale();
  const oneLineRows = useOneLineRows();
  const oneLine = truncateProp ?? oneLineRows;
  const reasonId = useId();
  const rowActs = Boolean(href || onClick);
  const locked = rowActs && (ariaDisabled === true || ariaDisabled === "true");
  const reason = locked ? disabledReason : undefined;
  // Locking or unlocking a link swaps its element (Link / an anchor without a target): a focused row keeps the focus.
  const linkRef = useRef<HTMLAnchorElement>(null);
  const focused = useRef(false);
  useLayoutEffect(() => {
    if (focused.current && (!document.activeElement || document.activeElement === document.body)) linkRef.current?.focus({ preventScroll: true });
  }, [locked]);
  const track = { ref: linkRef, onFocus: () => void (focused.current = true), onBlur: () => void (focused.current = false) };
  const main = (
    <>
      {media ?? (icon && <Icon name={icon} size="md" className="text-muted shrink-0" />)}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
      {/* 112px before `meta` drops under: a time or a short value stays beside the title in a narrow list column */}
      <span className="min-w-0 flex-1 basis-28">
        {/* the badge is inline after the title's last word and wraps with it; the title keeps the row's full width */}
        <span className={cn("text-ui font-medium", oneLine ? "flex items-center min-w-0" : "block break-words", locked ? "text-muted" : "text-strong")}>
          {oneLine ? <span className="min-w-0 truncate semi-marks">{title}</span> : title}
          {badge && (
            <span data-item-badge="" className="inline-flex shrink-0 align-middle ms-2 -my-1 font-normal">
              {badge}
            </span>
          )}
        </span>
        {/* a Badge in the line takes the text's height, so a row with a status is as tall as one without */}
        {description && <span className={cn("block text-chrome text-muted [&_[data-badge]]:h-auto [&_[data-badge]]:align-bottom", oneLine ? "truncate semi-marks" : "break-words")}>{description}</span>}
        {reason && (
          <span id={reasonId} className="block text-chrome text-muted">
            {reason}
          </span>
        )}
      </span>
      {meta && <span className="shrink-0 text-chrome text-muted tabular-nums">{meta}</span>}
      </span>
      {rowActs && !locked && !actions && <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />}
    </>
  );
  const rowCls = "flex items-center gap-3 min-w-0 flex-1 basis-[min(var(--semi-item-main),calc(100%-2.5rem))] text-left";
  const checkboxName = selectLabel ?? (typeof title === "string" ? t.selectItem(title) : t.selectRow);
  const hover = rowActs && !locked;
  const bgCls = selected
    ? "bg-item-selected"
    : checked
      ? cn("bg-item-checked", hover && "hover:bg-item-selected")
      : hover && "hover:bg-item-hover active:bg-item-hover";
  const control = {
    "aria-label": ariaLabel,
    "aria-current": selected ? ("true" as const) : undefined,
    className: cn(rowCls, "after:absolute after:inset-0 rounded-control", locked && "cursor-not-allowed", FOCUS_RING),
  };
  // Without an aria-label the reason is already part of the name: describing the row with it would read it twice.
  const lock = { "aria-disabled": true, "aria-describedby": reason && ariaLabel ? reasonId : undefined } as const;
  return (
    <div
      data-semi={semi}
      data-item-row=""
      data-motion-item=""
      {...(selectable && onCheckedChange
        ? press({ onLongPress: () => onCheckedChange(true), onTap: (row) => inSelection(row) && (onCheckedChange(!checked), true), ignore: "[data-item-check],[data-item-actions]" })
        : undefined)}
      // the actions move under the text rather than squeeze it (an email broken mid-word): the main part keeps at least
      // 9rem beside one control, 13rem beside two or more (the row's width less a checkbox, when that is less)
      className={cn(
        "group/row relative flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-hover [--semi-item-main:9rem] [&:has(>[data-item-actions]>:nth-child(2))]:[--semi-item-main:13rem]",
        selectable && "touch:select-none touch:[-webkit-touch-callout:none]",
        bgCls,
        className,
      )}
    >
      {selectable && (
        <div
          data-item-check=""
          // touch device: hidden until a row of the list is ticked; the list is the ItemGroup, or for bare rows their parent
          className="relative z-10 flex shrink-0 items-center touch:[[data-item-list]:not(:has([data-item-check]_input:checked))_&:not(:focus-within)]:sr-only touch:[:not(:has([data-item-check]_input:checked))>[data-item-row]>&:not([data-item-list]_*):not(:focus-within)]:sr-only"
        >
          <Checkbox checked={checked} onChange={(on) => onCheckedChange?.(on)} aria-label={checkboxName} />
        </div>
      )}
      {href && locked ? (
        // a link without a target: focusable, but nothing to follow (also not by middle click or "open in a new tab")
        <a role="link" tabIndex={0} {...track} {...control} {...lock}>
          {main}
        </a>
      ) : href ? (
        <Link href={href} {...track} {...control}>
          {main}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={locked ? undefined : onClick} {...control} {...(locked && lock)}>
          {main}
        </button>
      ) : (
        <div className={rowCls}>{main}</div>
      )}
      {actions && <div data-item-actions="" className={cn("relative z-10 ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2", TOUCH_ROW)}>{actions}</div>}
    </div>
  );
}

/** Rows in a card with dividers; `label` names the list for screen readers (and shows above or inside it when visible). */
export function ItemGroup({
  label,
  showLabel = false,
  className,
  children,
}: {
  label: string;
  /**
   * `true`: a muted label above the card. `"inside"`: the card's own title (`h2`), for a list beside or under cards that
   * title themselves (charts, a dashboard), so one page has one heading style.
   */
  showLabel?: boolean | "inside";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section data-semi="ItemGroup" data-item-list="" aria-label={label} className={cn("space-y-2", className)}>
      {showLabel === true && <h3 className="px-4 text-ui font-medium text-muted">{label}</h3>}
      {showLabel === "inside" ? (
        <div className={cn(CARD, "overflow-hidden")}>
          <h2 className="px-4 pt-4 pb-1 text-lead font-medium text-strong">{label}</h2>
          <div className="divide-y divide-divider">{children}</div>
        </div>
      ) : (
        <div className={cn(CARD, "divide-y divide-divider overflow-hidden")}>{children}</div>
      )}
    </section>
  );
}
