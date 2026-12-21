"use client";

// Left settings panel of the stand-alone tool apps: bg-panel, collapses to a thin rail
// with the same sidebar toggle as the home menu. While the width animates the content keeps its full width (clipped)
// so it does not re-wrap every frame.
import React from "react";
import { useSemiLocale } from "./locale";
import { Icon } from "./Icon";
import { cn, FOCUS_RING, HIT_AREA } from "../styles/utils";
import { scrollFade } from "./scrollFade";

export const SIDE_PANEL_WIDTH = 320;
export const SIDE_PANEL_COLLAPSED = 48;

/** The collapse toggle placed at the top of the panel content (next to the first label). */
export function SidePanelToggle({ onClick }: { onClick: () => void }) {
  const t = useSemiLocale();
  return (
    <button data-semi="SidePanelToggle"
      type="button"
      onClick={onClick}
      aria-label={t.collapsePanel}
      title={t.collapsePanel}
      // a 44px square on a touch phone as real size (its row grows): a pseudo-element would cover the content under it
      className="w-7 h-7 -my-1 pointer-coarse:max-sm:size-11 pointer-coarse:max-sm:my-0 semi-touch:size-(--semi-touch-target) motion-safe:active:scale-(--motion-press-icon) semi-touch:my-0 rounded-control flex items-center justify-center text-muted hover:text-strong hover:bg-raised transition shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid"
    >
      <Icon name="sidebar" size="lg" className="icon-unset-3.5" />
    </button>
  );
}

export function SidePanel({
  id,
  collapsed,
  onToggleCollapse,
  width = SIDE_PANEL_WIDTH,
  children,
}: {
  id?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  width?: number;
  children: React.ReactNode;
}) {
  const t = useSemiLocale();
  const [prevCollapsed, setPrevCollapsed] = React.useState(collapsed);
  const [settling, setSettling] = React.useState(false);
  if (prevCollapsed !== collapsed) {
    setPrevCollapsed(collapsed);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) setSettling(true);
  }
  return (
    <div data-semi="SidePanel"
      id={id}
      className="flex-shrink-0 bg-panel border-r border-divider z-10 h-full relative overflow-hidden [transition:width_var(--motion-disclosure)] motion-reduce:transition-none"
      style={{ width: `${collapsed ? SIDE_PANEL_COLLAPSED : width}px` }}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "width") setSettling(false);
      }}
    >
      {/* Collapsed: a thin rail with the expand button (same toggle as the home menu) */}
      <div
        inert={!collapsed}
        className={`select-none absolute inset-y-0 left-0 w-12 semi-touch:w-[3rem] flex flex-col items-center pt-3 semi-touch:pt-1 transition-hover ${
          collapsed ? "opacity-100 delay-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={t.expandPanel}
          title={t.expandPanel}
          className={cn("relative w-7 h-7 semi-touch:size-(--semi-touch-target) rounded-control flex items-center justify-center text-muted hover:text-strong hover:bg-raised transition-hover", HIT_AREA, FOCUS_RING)}
        >
          <Icon name="sidebar" size="lg" className="icon-unset-3.5" />
        </button>
      </div>

      <div
        ref={scrollFade}
        inert={collapsed}
        className={`h-full flex flex-col overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar relative transition-hover ${
          collapsed ? "opacity-0 pointer-events-none" : "opacity-100 delay-75"
        }`}
        style={collapsed || settling ? { width: `${width}px` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
