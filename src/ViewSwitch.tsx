"use client";

// Search and filters (#99, C-032 L11): list ↔ grid and the density toggle, at the end of the filter row.
import React from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";

export type ViewMode = "list" | "grid";
export type ViewDensity = "comfortable" | "compact";

/**
 * Two toggle buttons (list, grid; aria-pressed) and an optional density toggle. Put it in FilterChipRow's `trailing`;
 * keep the choice in the URL (`?view=grid`) or per person (localStorage) as the page needs.
 */
export function ViewSwitch({
  view,
  onViewChange,
  density,
  onDensityChange,
  className,
}: {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  /** Shows the density toggle when given with `onDensityChange`. */
  density?: ViewDensity;
  onDensityChange?: (density: ViewDensity) => void;
  className?: string;
}) {
  const t = useSemiLocale();
  const seg = (on: boolean) =>
    cn(
      "w-control h-control motion-safe:active:scale-(--motion-press-icon) transition-hover pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control flex items-center justify-center transition outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid cursor-pointer",
      on ? "bg-tint-hover text-strong" : "text-muted hover:text-strong hover:bg-tint",
    );
  const compact = density === "compact";
  return (
    <div data-semi="ViewSwitch" className={cn("flex items-center gap-0.5", className)} role="group" aria-label={t.viewMode}>
      <button type="button" aria-pressed={view === "list"} aria-label={t.viewList} title={t.viewList} className={seg(view === "list")} onClick={() => onViewChange("list")}>
        <Icon name="menu" size="lg" className="icon-unset-4" />
      </button>
      <button type="button" aria-pressed={view === "grid"} aria-label={t.viewGrid} title={t.viewGrid} className={seg(view === "grid")} onClick={() => onViewChange("grid")}>
        <Icon name="grid" size="lg" className="icon-unset-4" />
      </button>
      {density && onDensityChange && (
        <button
          type="button"
          aria-pressed={compact}
          aria-label={t.densityCompact}
          title={compact ? t.densityComfortable : t.densityCompact}
          className={seg(compact)}
          onClick={() => onDensityChange(compact ? "comfortable" : "compact")}
        >
          <Icon name={compact ? "expand" : "shrink"} size="lg" className="icon-unset-4" />
        </button>
      )}
    </div>
  );
}
