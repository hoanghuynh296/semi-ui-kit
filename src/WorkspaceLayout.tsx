"use client";

// Page type "workspace" (#94 L12, docs/DESIGN_SYSTEM.md §4): a control panel on the left (segmented tabs, back + tool
// name, sections with a text-overline label and a counter, drop zones, steppers) with the main action pinned at its
// bottom, and the result on the right. Where the layout itself is narrower than 832px (a container query, #250: a phone,
// a tablet, or a narrow pane of a wide window) the panel stacks above the result; the action then stays at the bottom of
// the screen while the panel is in view.
//   <WorkspaceLayout header={<WorkspaceHeader backHref="/requests" title="YC-014" />} panel={…} action={…} result={…} />
import React, { useId } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { BelowTitle, ShellActionsSlot, ShellBack, useShellTitle } from "./shellPhone";
import { useSemiLocale } from "./locale";
import { cn, FOCUS_RING } from "../styles/utils";
import { WORKSPACE_BOX, WORKSPACE_ROOM } from "./workspaceBox";
import { scrollFade } from "./scrollFade";
import { PageEnterAuto, useSelectionTurn } from "./pageEnterCore";

// Side by side from 52rem (832px at a 16px root) of the layout's own width: the 380px panel + a 16px gap + the result.
// The threshold follows the root font size and the panel does not, so the result keeps its 436px at a root of 16px or
// more. The regions take `gap` and `align-items` from the outer box, so those classes in `className` keep working.
// PageSkeleton shape="workspace" switches at the same width.
export function WorkspaceLayout({
  header,
  panel,
  action,
  result,
  panelLabel,
  resultLabel,
  enter = true,
  className,
}: {
  /** Top of the panel: a `WorkspaceHeader` (back + tool name), segmented tabs on its `tabs` when the tool has parts; nothing else above the title. */
  header?: React.ReactNode;
  /** The controls: `WorkspaceSection`s. Scrolls inside the panel side by side (from 832px of layout width, 1.5.0+; before: `lg`). */
  panel: React.ReactNode;
  /** Optional main action (one primary `Button` or `SplitButton` with `fullWidth`, a secondary beside it at most). Pinned to the panel's bottom; omit for a read-only viewer so no pinned bar is rendered. */
  action?: React.ReactNode;
  /** What the controls produce: a preview, a comparison, a list. Its headings start at h2 (the tool name is the h1). */
  result: React.ReactNode;
  /** Name of the panel region (default "Bảng điều khiển"). */
  panelLabel?: string;
  /** Name of the result region (default "Kết quả"). */
  resultLabel?: string;
  /** The page change animation (`PageEnter`, off until the person turns it on): the panel and the result fade in as one group when a tab of the header's `tabs` or a nav item is chosen. `false` is never, here, also under a layout-level `PageEnter` (an app that wants none anywhere: `<PageEnter disabled>` once in the layout). @default true */
  enter?: boolean;
  /** Classes of the outer box, whose width inside its padding decides side by side or stacked: size, placement, gap. In a parent that shrinks to fit it takes the room there is, beside a neighbour too: limit it with `max-w-*`. Not a grid or flex of yours: the two regions are two boxes further in. */
  className?: string;
}) {
  const t = useSemiLocale();
  const layout = (
    <div
      data-semi="WorkspaceLayout"
      data-page-type="workspace"
      data-motion-off={enter ? undefined : ""}
      className={cn(WORKSPACE_ROOM, "min-w-0 gap-group", className)}
    >
      <div className={cn(WORKSPACE_BOX, "gap-[inherit] [align-items:inherit]")}>
        <div
          data-workspace-panes=""
          className="w-full flex-1 min-w-0 flex flex-col gap-[inherit] [align-items:inherit] @min-[52rem]/workspace:flex-row @min-[52rem]/workspace:items-start"
        >
          <section
            aria-label={panelLabel ?? t.workspacePanel}
            className="@min-[52rem]/workspace:w-[380px] shrink-0 flex flex-col bg-panel-3 rounded-panel @min-[52rem]/workspace:sticky @min-[52rem]/workspace:top-4 @min-[52rem]/workspace:max-h-[calc(100dvh-3rem)] min-h-0"
          >
            {header && <div className="px-4 pt-4 pb-2 shrink-0">{header}</div>}
            <div
              ref={scrollFade}
              className={cn(
                "@min-[52rem]/workspace:flex-1 min-h-0 @min-[52rem]/workspace:overflow-y-auto @min-[52rem]/workspace:overscroll-contain px-4 pb-4 flex flex-col gap-section",
                !header && "pt-4",
              )}
            >
              {panel}
            </div>
            {action !== undefined && action !== null && action !== false && (
              <div
                data-workspace-action=""
                className="sticky bottom-[var(--semi-bottom-bar,0px)] z-sticky shrink-0 p-4 pb-[var(--semi-bottom-pad,max(1rem,calc(env(safe-area-inset-bottom)-var(--semi-shell-inset,0px))))] @min-[52rem]/workspace:pb-4 border-t border-divider bg-panel-3 rounded-b-panel"
              >
                {action}
              </div>
            )}
          </section>
          <section aria-label={resultLabel ?? t.workspaceResult} className="flex-1 min-w-0 flex flex-col gap-section">
            {result}
          </section>
        </div>
      </div>
    </div>
  );
  return enter ? <PageEnterAuto>{layout}</PageEnterAuto> : layout;
}

/** Back + tool name (+ one meta line) at the top of the workspace panel; `tabs` (a `ToggleGroup`) sit above it. */
export function WorkspaceHeader({
  title,
  description,
  backHref,
  backLabel,
  onBack,
  tabs,
  headingLevel = 1,
}: {
  /** The tool or record name ("YC-014 Tiêu đen cho Seoul Spice"). The page's h1 by default. */
  title: React.ReactNode;
  /** One muted line under the title, only for data the screen shows nowhere else (due date, owner). */
  description?: React.ReactNode;
  /** Where the round back button goes (a `next/link`). */
  backHref?: string;
  /** Back without a URL (closes the tool); ignored when `backHref` is set. */
  onBack?: () => void;
  /** Accessible name of the back button: where it goes ("Về Mua hàng"). Default "Quay lại". */
  backLabel?: string;
  /** Segmented tabs of the tool's parts, full width above the title (`<ToggleGroup className="w-full" …/>`); below `md` under it. */
  tabs?: React.ReactNode;
  /** 1 (default): the tool name is the page title. 2 when the page already has an h1. */
  headingLevel?: 1 | 2;
}) {
  const t = useSemiLocale();
  const H = `h${headingLevel}` as const;
  // under AppShell's tab bar the page's title row has the way back (unless the header has its own) and the home actions
  const shell = useShellTitle() && headingLevel === 1;
  const tabsRef = useSelectionTurn();
  const ownBack = Boolean(backHref || onBack);
  const label = backLabel ?? t.back;
  const round = cn("w-control h-control semi-touch:size-(--semi-touch-target) shrink-0 rounded-full bg-tint text-strong hover:bg-tint-hover active:bg-tint-hover flex items-center justify-center", FOCUS_RING);
  return (
    <div data-semi="WorkspaceHeader" className="flex flex-col gap-3">
      {/* below md nothing is above the title (C-116) */}
      {tabs ? <div ref={tabsRef} data-page-turn="" className="min-w-0 max-md:order-1">{tabs}</div> : null}
      <div data-shell-mark={shell ? "" : undefined} className="flex items-center gap-2 min-w-0">
        {shell && !ownBack && <ShellBack />}
        {backHref ? (
          <Link href={backHref} aria-label={label} title={label} className={round}>
            <Icon name="back" size="sm" className="icon-unset-4" />
          </Link>
        ) : onBack ? (
          <button type="button" onClick={onBack} aria-label={label} title={label} className={round}>
            <Icon name="back" size="sm" className="icon-unset-4" />
          </button>
        ) : null}
        <div className={cn("min-w-0", shell && "max-md:flex-1")}>
          <H className={"text-lead font-semibold text-strong break-words"}>{title}</H>
          {description && <p className={"text-ui text-muted break-words"}>{description}</p>}
        </div>
        {shell && <ShellActionsSlot />}
      </div>
      {headingLevel === 1 ? <BelowTitle /> : null}
    </div>
  );
}

/** A section of the workspace panel: a `text-overline` label, a counter ("3/8") and an optional action on its right. */
export function WorkspaceSection({
  label,
  count,
  max,
  action,
  children,
  className,
}: {
  /** Section name in sentence case ("Mặt hàng"); shown in `text-overline`. */
  label: string;
  /** How many items the section holds. */
  count?: number;
  /** The limit, shown as "count/max". */
  max?: number;
  /** A small text button on the right ("Thêm"). */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div data-semi="WorkspaceSection" role="group" aria-labelledby={id} className={cn("flex flex-col gap-2 min-w-0", className)}>
      <div className="flex items-center gap-2 min-h-6">
        <span id={id} className="text-overline text-muted">
          {label}
        </span>
        {count !== undefined && (
          <span className="text-chrome text-muted tabular-nums">
            {count}
            {max !== undefined ? `/${max}` : ""}
          </span>
        )}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * − value + for small counts (quantities, copies, seats). The value is a `spinbutton`: ↑ / → add `step`, ↓ / ← take
 * it away, Page Up / Page Down move ten steps, Home / End go to `min` / `max`. The − + buttons are for pointer and
 * touch (out of the Tab order: the keys do the same). Free typing of large numbers is `NumberInput`.
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  unit,
  disabled = false,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** What is counted, lower case ("số tấn tiêu đen"): names the value and the buttons ("Giảm số tấn tiêu đen"). */
  label: string;
  /** Shown after the value and read with it ("12 tấn"). */
  unit?: string;
  disabled?: boolean;
  className?: string;
}) {
  const t = useSemiLocale();
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const set = (v: number) => {
    const next = clamp(v);
    if (!disabled && next !== value) onChange(next);
  };
  const text = `${t.number(value)}${unit ? ` ${unit}` : ""}`;
  const onKey = (e: React.KeyboardEvent) => {
    const to = {
      ArrowUp: value + step,
      ArrowRight: value + step,
      ArrowDown: value - step,
      ArrowLeft: value - step,
      PageUp: value + step * 10,
      PageDown: value - step * 10,
      Home: min,
      End: max,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    set(to);
  };
  const btn = "w-control h-control pointer-coarse:max-sm:size-11 semi-touch:size-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-strong hover:bg-tint-hover active:bg-tint-hover disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid";
  return (
    <div data-semi="Stepper" className={cn("flex items-center gap-1 h-11 px-1 pointer-coarse:max-sm:px-0 semi-touch:px-0 rounded-control bg-tint", disabled && "opacity-60", className)}>
      <button type="button" tabIndex={-1} className={btn} onClick={() => set(value - step)} disabled={disabled || value <= min} aria-label={t.decrease(label)} title={t.decrease(label)}>
        <Icon name="minus" size="lg" className="icon-unset-4" />
      </button>
      <span
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        onKeyDown={onKey}
        className={cn("flex-1 min-w-0 h-control rounded-control flex items-center justify-center text-ui font-semibold text-strong tabular-nums truncate", FOCUS_RING)}
      >
        {text}
      </span>
      <button type="button" tabIndex={-1} className={btn} onClick={() => set(value + step)} disabled={disabled || value >= max} aria-label={t.increase(label)} title={t.increase(label)}>
        <Icon name="plus" size="lg" className="icon-unset-4" />
      </button>
    </div>
  );
}
