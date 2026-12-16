"use client";

// Small single-choice filter sets shown in full (2–5 values, often with counts: Đang mở · Đã đóng · Tất cả, #147):
// a quiet round track (1px divider border, padding 2, gap 4, h34) with h28 round items (padding x 14, 400) and one soft
// round pill that slides in 300ms ease-out (motion-slide). WAI-ARIA radiogroup / radio with roving
// tabindex, ←/→, ↑/↓, Home / End, manual activation, onBeforeChange guard and sideways scroll with edge cues on phones.
import React from "react";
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
import { SlideMark } from "./slideMark";
import { cn } from "../styles/utils";
import { BTN_HIT } from "../styles/buttons";

export interface SegmentOption<T extends string = string> {
  key: T;
  label: React.ReactNode;
  /** Optional row count shown after the label in tabular numbers. */
  count?: number;
  disabled?: boolean;
}

export type SegmentedControlProps<T extends string = string> = StickyTabsProp & {
  options: SegmentOption<T>[];
  value: T;
  /** Called when the chosen option changes; receives `{ via }` so URL state hooks can replace on arrow keys. */
  onChange: (value: T, meta: TabChangeMeta) => void;
  /** Guard run before switching; return or resolve `false` to keep the current option. */
  onBeforeChange?: TabBeforeChange<T>;
  /** `"automatic"` (default) switches as arrows move; `"manual"` moves focus with arrows and commits on Enter / Space. @default "automatic" */
  activation?: TabActivation;
  /** Accessible name of the radio group ("Trạng thái"). */
  label: string;
  /** Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). */
  controlSize?: "small" | "regular" | "large";
  className?: string;
};

export function SegmentedControl<T extends string = string>({
  controlSize,
  options,
  value,
  onChange,
  onBeforeChange,
  activation = "automatic",
  label,
  className,
  sticky,
}: SegmentedControlProps<T>) {
  const optionsKey = options.map((o) => `${o.key}:${o.count ?? ""}:${Boolean(o.disabled)}`).join("|");
  const { scrollerRef, listRef, edges, pill, onScroll } = useTabRowLayout({
    activeSelector: '[role="radio"][aria-checked="true"]',
    measurePill: true,
    deps: [value, optionsKey],
  });

  const { tabStopKey, onListKeyDown, onListBlur, onItemClick } = useTabActivation({
    items: options,
    value,
    onChange,
    onBeforeChange,
    activation,
    allowVerticalArrows: true,
    listRef,
  });

  return stickyTabs(sticky, (
    <div data-semi="SegmentedControl" data-control-size={controlSize} className={cn("relative inline-block max-w-full min-w-0 align-middle", className)}>
      <TabEdgeCue side="left" shown={edges.left} insetClass="inset-y-1" />
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        data-edges={edgesAttr(edges)}
        className="max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar rounded-full"
      >
        <div
          ref={listRef}
          role="radiogroup"
          aria-label={label}
          onKeyDown={onListKeyDown}
          onBlur={onListBlur}
          className="relative inline-flex items-center gap-1 p-0.5 h-control pointer-coarse:max-sm:h-auto semi-touch:h-auto w-max rounded-full border border-divider bg-item-hover"
        >
          {pill && (
            <SlideMark box={{ x: pill.left, w: pill.width }} animate data={{ "data-pill": "" }} className="top-0.5 bottom-0.5 rounded-full bg-item-hover" />
          )}
          {options.map((o, n) => {
            const on = o.key === value;
            return (
              <button
                key={o.key}
                type="button"
                role="radio"
                aria-checked={on}
                data-idx={n}
                disabled={o.disabled}
                tabIndex={o.key === tabStopKey ? 0 : -1}
                onClick={(e) => onItemClick(o, e)}
                className={cn(
                  "relative z-10 inline-flex items-center justify-center shrink-0 motion-safe:active:scale-(--motion-press) whitespace-nowrap h-[calc(var(--semi-spacing-control)-6px)] px-3.5 py-1.5 rounded-full text-control font-normal leading-none transition-hover motion-reduce:transition-opacity outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid",
                  BTN_HIT,
                  o.disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
                  on ? "text-strong" : "text-muted hover:text-strong",
                )}
              >
                {o.label}
                {o.count !== undefined && (
                  <span className={cn("ml-1.5 tabular-nums font-normal", on ? "text-body" : "text-muted")}>{o.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <TabEdgeCue side="right" shown={edges.right} insetClass="inset-y-1" />
    </div>
  ));
}
