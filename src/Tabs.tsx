"use client";

// In-page tabs for sections of one record inside a card or dialog (WAI-ARIA tabs: ←/→/Home/End move, the active tab is
// the only tab stop). For 5+ page sections or sections with icons use PillTabs; for 2–4 sibling views use TextTabs; for
// 2–5 filter values use SegmentedControl. onChange gets { via } and is not called for the current tab, so
// useTabParam(..., { history: "push" }) can take it directly (#330).
import React, { useEffect, useId, useRef } from "react";
import { Icon, type IconName } from "./Icon";
import { cueInset, useScrollCue } from "./scrollCue";
import { stickyTabs, type StickyTabsProp } from "./tabUtils";
import type { TabChangeMeta } from "./useTabParam";
import { cn, FOCUS_RING } from "../styles/utils";
import { BTN_HIT } from "../styles/buttons";

export interface TabItem<T extends string> {
  key: T;
  label: React.ReactNode;
  icon?: IconName;
  /** Small count after the label (tabular-nums). */
  count?: number;
  disabled?: boolean;
  /** Panel content; omit to render the panel yourself. */
  content?: React.ReactNode;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
  panelClassName = "pt-4",
  sticky,
}: StickyTabsProp & {
  items: TabItem<T>[];
  value: T;
  /**
   * Called when another tab is chosen, never for the current one. `meta.via` is `"keyboard"` for ←/→/Home/End and
   * `"click"` for a click or Enter / Space, so `useTabParam`'s setter can be passed as is.
   */
  onChange: (key: T, meta: TabChangeMeta) => void;
  /** Accessible name of the tab list. */
  label?: string;
  className?: string;
  panelClassName?: string;
}) {
  const base = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const enabled = items.filter((i) => !i.disabled);
  const active = items.find((i) => i.key === value);
  const cue = useScrollCue(listRef, [items.map((i) => `${i.key}:${i.count ?? ""}`).join("|")]);
  // the selected tab stays clear of the fades; sideways only, so the page never moves
  useEffect(() => {
    const el = listRef.current;
    const on = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth + 1) return;
    const box = el.getBoundingClientRect();
    const tab = on.getBoundingClientRect();
    const inset = cueInset(el);
    if (tab.left < box.left + inset) el.scrollLeft -= box.left + inset - tab.left;
    else if (tab.right > box.right - inset) el.scrollLeft += tab.right - box.right + inset;
  }, [value]);

  // the tab in the tab order: the selected one, or the first enabled tab when the value matches none (or a disabled one)
  const focusKey = active && !active.disabled ? active.key : enabled[0]?.key;
  // ids and lookups use the position, so a key with spaces or quotes is fine
  const idx = (key: T) => items.findIndex((i) => i.key === key);
  const choose = (key: T, via: TabChangeMeta["via"]) => {
    if (key !== value) onChange(key, { via });
  };
  const move = (dir: 1 | -1 | "first" | "last") => {
    const at = enabled.findIndex((i) => i.key === (focusKey ?? value));
    const next = dir === "first" ? enabled[0] : dir === "last" ? enabled[enabled.length - 1] : enabled[(at + dir + enabled.length) % enabled.length];
    if (!next) return;
    choose(next.key, "keyboard");
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${idx(next.key)}"]`)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, 1 | -1 | "first" | "last"> = { ArrowRight: 1, ArrowLeft: -1, Home: "first", End: "last" };
    if (map[e.key] !== undefined) {
      e.preventDefault();
      move(map[e.key]);
    }
  };

  const hasPanel = active?.content !== undefined;
  // with a panel the row sticks over it; without, the whole bar sticks over what follows it
  return stickyTabs(sticky && !hasPanel, (
    <div data-semi="Tabs" className={className}>
      {/* the divider sits outside the scroller: the active underline covers it without overflowing the row by 1px */}
      {stickyTabs(sticky && hasPanel, <div className="relative border-b border-divider">
      {cue.prev}
      <div
        ref={listRef}
        style={cue.style}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex items-center gap-5 -mb-px no-scrollbar overflow-x-auto overflow-y-hidden overscroll-x-contain"
      >
        {items.map((it, n) => {
          const on = it.key === value;
          return (
            <button
              key={it.key}
              data-idx={n}
              id={`${base}-tab-${n}`}
              type="button"
              role="tab"
              data-nav-item="tab"
              aria-selected={on}
              aria-controls={on && it.content !== undefined ? `${base}-panel-${n}` : undefined}
              tabIndex={it.key === focusKey ? 0 : -1}
              disabled={it.disabled}
              onClick={() => choose(it.key, "click")}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap text-ui font-medium transition-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 h-control border-b-2",
                BTN_HIT,
                FOCUS_RING,
                on ? "border-strong text-strong" : "border-transparent text-muted hover:text-strong",
              )}
            >
              {it.icon && <Icon name={it.icon} size="md" className="icon-unset-3.5" />}
              {it.label}
              {it.count !== undefined && <span className="text-chrome tabular-nums text-muted">{it.count}</span>}
            </button>
          );
        })}
      </div>
      {cue.next}
      </div>)}
      {active?.content !== undefined && (
        <div
          role="tabpanel"
          id={`${base}-panel-${idx(active.key)}`}
          aria-labelledby={`${base}-tab-${idx(active.key)}`}
          tabIndex={0}
          className={cn("rounded-control", FOCUS_RING, panelClassName)}
        >
          {active.content}
        </div>
      )}
    </div>
  ));
}
