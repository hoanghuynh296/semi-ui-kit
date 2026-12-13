"use client";

// Internal (not exported from index): the h1 of a work page, shared by PageTitle and SubpageToolbar (#242). A long title of
// plain text takes a second line; past two the toggle of Modal and Drawer titles shows it in full. Any other title is cut on
// one line as on 1.4 (two on touch under a text size, #262). Decided from the React children, so the server HTML is final. Not used by DetailOverlay,
// ReaderHeader or AppHeader: their titles have rows and rules of their own.
import React, { useCallback, useId } from "react";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { useLargeTitle } from "./largeTitle";
import { isPlainText } from "./buttonText";
import { LARGE_TITLE_TEXT, PAGE_TITLE_LINE, PAGE_TITLE_TEXT } from "./pageTitleText";
import { cn } from "../styles/utils";

/**
 * Whether the text has more than its two lines, as if the toggle were not there: the toggle takes 28px, so a title that
 * fits again only without it would keep it. Put back before the frame is drawn; nothing here changes what the answer
 * is read from, so the observers settle. The row keeps its height meanwhile: what is under it does not move, or scroll
 * anchoring would scroll a page that is further down.
 */
function measure(h1: HTMLElement): boolean {
  const row = h1.parentElement!;
  row.style.height = getComputedStyle(row).height;
  const toggle = h1.nextElementSibling as HTMLElement | null;
  if (toggle) toggle.style.position = "absolute"; // out of the row, still focused
  const shown = h1.clientHeight;
  h1.style.webkitLineClamp = "9999";
  const all = h1.clientHeight;
  h1.style.webkitLineClamp = "";
  if (toggle) toggle.style.position = "";
  row.style.height = "";
  if (!row.getAttribute("style")) row.removeAttribute("style");
  return all > shown + 1;
}

type WorkTitleProps = {
  title: React.ReactNode;
  /** In a sticky row: an expanded title scrolls past 40% of the screen instead of covering the page. */
  sticky?: boolean;
  /** Layout of the heading in its parent (with the toggle, when it is plain text). */
  className?: string;
  /** Large on touch, three lines at most, collapsing into the bar (#246). */
  large?: boolean;
  /** The bar's text when the heading's own is not it. */
  barTitle?: string;
  /** A page's title row: the line takes at least the control height, so actions beside it do not move it. */
  row?: boolean;
};

export function WorkTitle(props: WorkTitleProps) {
  return isPlainText(props.title) ? <TextTitle {...props} /> : <NodeTitle {...props} />;
}

function NodeTitle({ title, className, large = false, barTitle, row = false }: WorkTitleProps) {
  const ref = useLargeTitle(true, barTitle, undefined, large);
  return <h1 ref={ref} className={cn(className, PAGE_TITLE_LINE, row && "page-title-line", large && LARGE_TITLE_TEXT)}>{title}</h1>;
}

function TextTitle({ title, sticky = false, className, large = false, barTitle, row = false }: WorkTitleProps) {
  const id = useId();
  const clamp = useClampToggle<HTMLHeadingElement>(typeof title === "string" ? title : null, measure);
  const clampRef = clamp.ref;
  const largeRef = useLargeTitle(true, barTitle, undefined, large);
  const ref = useCallback(
    (el: HTMLHeadingElement | null) => {
      clampRef(el);
      return largeRef(el); // without its clean-up (not large) React calls this again with null
    },
    [clampRef, largeRef],
  );
  const scrolls = sticky && clamp.expanded;
  return (
    <div data-work-title="" className={cn("flex items-start gap-1 min-w-0", className)}>
      <h1
        ref={ref}
        id={id}
        tabIndex={scrolls ? 0 : undefined}
        className={cn(
          "min-w-0 flex-auto",
          PAGE_TITLE_TEXT,
          row && "page-title-line",
          clamp.expanded ? "semi-marks" : "line-clamp-2 text-ellipsis semi-marks",
          large && LARGE_TITLE_TEXT,
          large && !clamp.expanded && "semi-large:line-clamp-3",
          scrolls && "max-h-[40dvh] overflow-y-auto overscroll-contain outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid rounded-control",
        )}
      >
        {title}
      </h1>
      {clamp.cut && (
        // the 44px hit area grows over the heading, not over the row's buttons
        <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={id} className={cn("before:left-auto! before:right-0 before:translate-x-0!", row && "page-title-toggle")} />
      )}
    </div>
  );
}
