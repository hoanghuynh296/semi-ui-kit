// The title row of the one content panel of a two-column page (round 114e, C-184): the sub view's name, its actions at
// the right end. Drawn by Page from the SubNav item and by AppearancePane, from md; below md the "‹ + name" row is that
// row (subTitle.tsx), so nothing here shows there.
import * as React from "react";
import { cn, TOUCH_ROW } from "../styles/utils";

export function PanelTitle({ label, children }: { label: React.ReactNode; children?: React.ReactNode }) {
  return (
    // a row as tall as a control, with or without actions, so the content under it does not move from one item to the next.
    // Actions that do not fit beside the name go under it: neither is cut.
    <div data-page-panel-title="" className="max-md:hidden shrink-0 mb-4 min-w-0 min-h-control semi-touch:min-h-(--semi-touch-target) flex flex-wrap items-center gap-x-3 gap-y-2">
      <h2 className="min-w-0 break-words text-section font-medium text-strong">{label}</h2>
      {children ? (
        <div data-page-panel-actions="" className={cn("ml-auto flex flex-wrap items-center justify-end gap-2", TOUCH_ROW)}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
