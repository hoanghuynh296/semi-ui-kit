"use client";

// Default tabs for pages with 5+ sections or sections with icons (settings-like pages, #147): a quiet round track
// (1px divider border, padding 2) with h28 round pills (16px icon + 4px gap + 400 label), inactive muted, active strong, with one item-hover pill that
// slides in 300ms ease-out (motion-slide). Scrolls sideways with edge cues when overflowing; WAI-ARIA tablist / tab /
// tabpanel with roving tabindex, ←/→, Home / End, manual activation and sync / async onBeforeChange guards (#121).
import React, { useId } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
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
import type { TabChangeMeta } from "./useTabParam";
import { cn, FOCUS_RING } from "../styles/utils";
import { BTN_HIT } from "../styles/buttons";

export type { TabActivation, TabBeforeChange };

export interface PillTabItem<T extends string = string> {
  key: T;
  label: React.ReactNode;
  icon?: IconName;
  /** Makes the tab a link (URL-driven routes); onBeforeChange can still refuse navigation. */
  href?: string;
  disabled?: boolean;
  /** Panel content for this tab; omit when passing `children` or rendering the panel yourself via `idPrefix`. */
  content?: React.ReactNode;
}

export type PillTab<T extends string = string> = PillTabItem<T>;

export type PillTabsProps<T extends string = string> = StickyTabsProp & {
  items: PillTabItem<T>[];
  value: T;
  /** Called when the active tab changes; receives `{ via }` so URL state hooks can replace on arrow keys. */
  onChange?: (key: T, meta: TabChangeMeta) => void;
  /** Guard run before switching (button AND href tabs); return or resolve `false` to stay on the current tab. */
  onBeforeChange?: TabBeforeChange<T>;
  /** `"automatic"` (default) switches as arrows move; `"manual"` moves focus with arrows and commits on Enter / Space. @default "automatic" */
  activation?: TabActivation;
  /** Accessible name of the tab list ("Cấu hình"). */
  label: string;
  /**
   * Optional id prefix when the page renders its own `role="tabpanel"` below: tab `${idPrefix}-tab-${key}` controls
   * panel `${idPrefix}-panel`. Omit when passing `children` or item `content` (ids are generated automatically).
   */
  idPrefix?: string;
  /** Active panel content; omit to use per-item `content` or render the panel yourself. */
  children?: React.ReactNode;
  /** Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). */
  controlSize?: "small" | "regular" | "large";
  className?: string;
  panelClassName?: string;
};

export function PillTabs<T extends string = string>({
  controlSize,
  items,
  value,
  onChange,
  onBeforeChange,
  activation = "automatic",
  label,
  idPrefix,
  children,
  className,
  panelClassName = "pt-7",
  sticky,
}: PillTabsProps<T>) {
  const base = useId();
  const itemsKey = items.map((i) => `${i.key}:${Boolean(i.disabled)}`).join("|");
  const { scrollerRef, listRef, edges, pill, onScroll } = useTabRowLayout({
    activeSelector: '[role="tab"][aria-selected="true"]',
    measurePill: true,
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

  const activeIdx = items.findIndex((i) => i.key === value);
  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined;
  const panelBody = activeItem ? (children !== undefined ? children : activeItem.content) : undefined;
  const hasOwnPanel = panelBody !== undefined;
  const tabId = (it: PillTabItem<T>, n: number) => (idPrefix ? `${idPrefix}-tab-${it.key}` : `${base}-tab-${n}`);
  const panelId = idPrefix ? `${idPrefix}-panel` : `${base}-panel`;

  const withPanel = Boolean(hasOwnPanel && activeItem);
  // with a panel the row sticks over it; without, the whole bar sticks over what follows it
  return stickyTabs(sticky && !withPanel, (
    <div data-semi="PillTabs" data-control-size={controlSize} className={cn("min-w-0 max-w-full", className)}>
      {stickyTabs(sticky && withPanel, <div className="relative max-w-full min-w-0">
        <TabEdgeCue side="left" shown={edges.left} insetClass="inset-y-1" />
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          data-edges={edgesAttr(edges)}
          className="max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar rounded-full"
        >
          <div
            ref={listRef}
            role="tablist"
            aria-label={label}
            onKeyDown={onListKeyDown}
            onBlur={onListBlur}
            className="relative inline-flex items-center gap-1 w-max p-0.5 rounded-full border border-divider bg-item-hover"
          >
            {pill && (
              <span
                aria-hidden
                data-pill=""
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-item-hover transition-slide motion-reduce:transition-none"
                style={{ transform: `translateX(${pill.left}px)`, width: pill.width }}
              />
            )}
            {items.map((it, n) => {
              const on = it.key === value;
              const sharedClass = cn(
                "relative z-10 inline-flex items-center gap-1 shrink-0 whitespace-nowrap h-[calc(var(--semi-spacing-control)-6px)] px-3.5 py-1.5 rounded-full text-control font-normal leading-none transition-hover motion-reduce:transition-opacity",
                BTN_HIT,
                it.disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
                FOCUS_RING,
                on ? "text-strong" : "text-muted hover:text-strong",
              );
              const commonProps = {
                "data-idx": n,
                id: tabId(it, n),
                role: "tab" as const,
                "data-nav-item": "tab",
                "aria-selected": on,
                "aria-controls": on && (hasOwnPanel || Boolean(idPrefix)) ? panelId : undefined,
                "aria-disabled": it.disabled || undefined,
                tabIndex: it.key === tabStopKey ? 0 : -1,
                onClick: (e: React.MouseEvent<HTMLElement>) => onItemClick(it, e),
                onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => onItemKeyDown(it, e),
                className: sharedClass,
              };
              const inner = (
                <>
                  {it.icon && <Icon name={it.icon} size="md-control" className="shrink-0" />}
                  {it.label}
                </>
              );
              return it.href && !it.disabled ? (
                <Link key={it.key} href={it.href} {...commonProps}>
                  {inner}
                </Link>
              ) : (
                <button key={it.key} type="button" disabled={it.disabled} {...commonProps}>
                  {inner}
                </button>
              );
            })}
          </div>
        </div>
        <TabEdgeCue side="right" shown={edges.right} insetClass="inset-y-1" />
      </div>)}
      {hasOwnPanel && activeItem && (
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={tabId(activeItem, activeIdx)}
          tabIndex={0}
          className={cn("rounded-control", FOCUS_RING, panelClassName)}
        >
          {panelBody}
        </div>
      )}
    </div>
  ));
}
