"use client";

// Big text tabs as the page heading for 2–4 top-level views of a discovery or reading page (#96, #147):
// display face (`font-display text-tab-xl`, 24px below sm / 28px from sm, weight 700, lh 1.2, tracking -0.01em),
// every tab in `text-strong`, inactive at opacity 0.2 (raised on hover / keyboard focus in 150ms), active with a 2px
// brand underline at 6px offset under the word only, gaps 16 / 20 / 24, 28px to the intro below. WAI-ARIA tabs with
// overflow edge cues, manual activation and sync / async onBeforeChange guards on both button and link tabs (#121).
import React, { useId } from "react";
import Link from "next/link";
import {
  edgesAttr,
  stickyTabs,
  TabEdgeCue,
  type StickyTabsProp,
  useTabActivation,
  useTabRowLayout,
  type TabActivation,
  type TabBeforeChange,
} from "./tabUtils";
import { useLargeTitle } from "./largeTitle";
import type { TabChangeMeta } from "./useTabParam";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";
import { BelowTitle, ShellActionsSlot, ShellBack, useShellActions, useShellTitle } from "./shellPhone";

export interface TextTabItem<T extends string = string> {
  key: T;
  label: React.ReactNode;
  /** Makes the tab a link (URL-driven tabs, e.g. `?view=archived` or a sibling route). */
  href?: string;
  disabled?: boolean;
}

export type TextTabsProps<T extends string = string> = {
  items: TextTabItem<T>[];
  /** The current tab (read it from the URL for linked tabs, or via `useTabParam`). */
  value: T;
  /** Called with the tab chosen; tabs with `href` call it too, then navigate unless `onBeforeChange` refuses. */
  onChange?: (key: T, meta: TabChangeMeta) => void;
  /** Guard run before switching (button AND href tabs); return or resolve `false` to keep the current tab. */
  onBeforeChange?: TabBeforeChange<T>;
  /** `"automatic"` (default) switches button tabs as arrows move; `"manual"` moves focus with arrows and commits on Enter / Space. @default "automatic" */
  activation?: TabActivation;
  /** Accessible name of the tab list ("Khám phá"). */
  label: string;
  /** Wrap the tabs in the page's `h1` (default): they are the page heading. Set false when the page has its own h1. */
  heading?: boolean;
  /** The page's action buttons, at the right end of the tab row (they wrap under it on a narrow screen). The tabs are the page title: no PageTitle then. */
  actions?: React.ReactNode;
  /** The current tab's content, rendered in the tab panel (28px below the tab row by default). Omit to render content below. */
  children?: React.ReactNode;
  className?: string;
  panelClassName?: string;
} & StickyTabsProp;

export function TextTabs<T extends string = string>({
  items,
  value,
  onChange,
  onBeforeChange,
  activation = "automatic",
  label,
  heading = true,
  actions,
  children,
  className,
  panelClassName = "pt-7",
  sticky,
}: TextTabsProps<T>) {
  const base = useId();
  // the heading tabs are the page title: while they show, the route header drops the current page's crumb
  const titleRef = useLargeTitle(heading, undefined, undefined, false);
  // a phone under AppShell's tab bar (C-105): as in PageTitle, when these tabs are the title
  const shell = useShellTitle() && heading;
  // the home screen: what does not fit beside the tabs wraps under them (C-116)
  const home = useShellActions() && heading;
  const itemsKey = items.map((i) => `${i.key}:${Boolean(i.disabled)}`).join("|");
  const { scrollerRef, listRef, edges, onScroll } = useTabRowLayout({
    activeSelector: '[role="tab"][aria-selected="true"]',
    measurePill: false,
    deps: [value, itemsKey],
  });

  const { tabStopKey, onListKeyDown, onListBlur, onItemClick, onItemKeyDown } = useTabActivation({
    items,
    value,
    onChange,
    onBeforeChange,
    activation,
    listRef,
  });

  const current = Math.max(0, items.findIndex((i) => i.key === value));
  const hasPanel = children !== undefined;

  const list = (
    <div className="relative max-w-full min-w-0">
      <TabEdgeCue side="left" shown={edges.left} insetClass="inset-y-1" />
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        data-edges={edgesAttr(edges)}
        className="max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar"
      >
        <div
          ref={listRef}
          role="tablist"
          aria-label={label}
          onKeyDown={onListKeyDown}
          onBlur={onListBlur}
          className="flex flex-nowrap items-end gap-x-4 sm:gap-x-5 md:gap-x-6 pt-0.5 pb-2 px-0.5 w-max"
        >
          {items.map((it, n) => {
            const on = n === current;
            const props = {
              "data-idx": n,
              id: `${base}-tab-${n}`,
              role: "tab" as const,
              "data-nav-item": "tab",
              "aria-selected": on,
              "aria-controls": on && hasPanel ? `${base}-panel` : undefined,
              "aria-disabled": it.disabled || undefined,
              tabIndex: it.key === tabStopKey ? 0 : -1,
              onClick: (e: React.MouseEvent<HTMLElement>) => onItemClick(it, e),
              onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => onItemKeyDown(it, e),
              className: cn(
                "shrink-0 whitespace-nowrap font-display text-tab-xl font-bold text-strong rounded-control underline decoration-2 underline-offset-6 transition-hover",
                // touch phones: a 44px tall tap target; the word stays on the row's baseline, the extra height goes above it
                "pointer-coarse:max-sm:inline-flex pointer-coarse:max-sm:items-end pointer-coarse:max-sm:min-h-11 semi-touch:inline-flex semi-touch:items-end semi-touch:min-h-(--semi-touch-target)",
                it.disabled ? "opacity-20 cursor-not-allowed" : "cursor-pointer",
                FOCUS_RING,
                on ? "opacity-100 decoration-primary" : cn("opacity-20 decoration-transparent", !it.disabled && "hover:opacity-50 focus-visible:opacity-100"),
              ),
            };
            return it.href && !it.disabled ? (
              <Link key={it.key} href={it.href} {...props}>
                {it.label}
              </Link>
            ) : (
              <button key={it.key} type="button" disabled={it.disabled} {...props}>
                {it.label}
              </button>
            );
          })}
        </div>
      </div>
      <TabEdgeCue side="right" shown={edges.right} insetClass="inset-y-1" />
    </div>
  );

  // with a panel the row sticks over it; without, the whole bar sticks over what follows it
  return stickyTabs(sticky && !hasPanel, (
    <div data-semi="TextTabs" data-text-tabs="" className={cn("mb-7 min-w-0", className)}>
      {stickyTabs(sticky && hasPanel, (() => {
        const title = heading ? <h1 ref={titleRef} className={cn("m-0 min-w-0 max-w-full", shell && (home ? "max-md:flex-auto" : "max-md:flex-1"))}>{list}</h1> : list;
        const below = heading ? <BelowTitle /> : null;
        if (!actions && !shell) return heading ? <>{title}{below}</> : title;
        return (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 min-w-0">
            {shell && <ShellBack />}
            {title}
            {actions ? (
              <div className={cn("flex flex-wrap items-center justify-end gap-2 shrink-0 ml-auto", home && "max-md:max-w-full", TOUCH_ROW)}>
                {shell && <ShellActionsSlot />}
                {actions}
              </div>
            ) : (
              shell && <ShellActionsSlot />
            )}
            {below}
          </div>
        );
      })())}
      {hasPanel && (
        <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${current}`} tabIndex={0} className={cn("rounded-control", FOCUS_RING, panelClassName)}>
          {children}
        </div>
      )}
    </div>
  ));
}
