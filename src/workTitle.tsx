"use client";

// Internal (not exported from index): the h1 of a work page, shared by PageTitle and SubpageToolbar (#242). A large title is
// whole (C-182). Any other long title of plain text takes a second line; past two the toggle of Modal and Drawer titles shows it in full. Any other title is cut on
// one line as on 1.4 (two on touch under a text size, #262). Decided from the React children, so the server HTML is final. Not used by DetailOverlay,
// ReaderHeader or AppHeader: their titles have rows and rules of their own.
import React, { useCallback, useId } from "react";
import { ClampToggle, useClampToggle } from "./clampedTitle";
import { useLargeTitle } from "./largeTitle";
import { isPlainText } from "./buttonText";
import { LARGE_TITLE_TEXT, PAGE_TITLE_LINE, PAGE_TITLE_TEXT, PARENTED_TITLE_TEXT } from "./pageTitleText";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { TitleWords } from "./titleWords";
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
  const toggle = row.querySelector<HTMLElement>(":scope > button");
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
  /** Large on touch, whole however long, collapsing into the bar (#246). */
  large?: boolean;
  /** The bar's text when the heading's own is not it. */
  barTitle?: string;
  /** A page's title row: the line takes at least the control height, so actions beside it do not move it. */
  row?: boolean;
  /** The record's state, marked right after the title. */
  state?: RecordState;
  /** A page with a parent, from md up (E9): the title is large in the content, and the route header takes a copy of it once it has scrolled away. */
  parented?: boolean;
  /** The server's row of a page that will be `parented` from md up (it has a parent, a wide layout is only known after mount): the clamp is below md only, so hydration changes no box. */
  parentedFromMd?: boolean;
};

/** The mark beside a page's work title: a box of the title's own line, so it sits on the first one. */
function TitleState({ state, large, row, parented }: { state: RecordState; large: boolean; row: boolean; parented: boolean }) {
  return <StateMark state={state} className={cn(parented ? "text-hero leading-[1.2] ml-1" : "text-page-title ml-1", !parented && large && "semi-large:text-hero semi-large:leading-[calc(41/34)]", row && !parented && "page-title-line")} />;
}

export function WorkTitle(props: WorkTitleProps) {
  return isPlainText(props.title) ? <TextTitle {...props} /> : <NodeTitle {...props} />;
}

function NodeTitle({ title, className, large = false, barTitle, row = false, state, parented = false }: WorkTitleProps) {
  const ref = useLargeTitle(true, barTitle, undefined, large || parented, state, parented);
  const h1 = <h1 ref={ref} className={cn(state ? "min-w-0" : className, parented ? cn(PARENTED_TITLE_TEXT, "semi-marks") : PAGE_TITLE_LINE, row && !parented && "page-title-line", large && !parented && LARGE_TITLE_TEXT)}><TitleWords title={title} /></h1>;
  if (!state) return h1;
  return (
    <div data-work-title="" className={cn("flex items-start gap-1 min-w-0", className)}>
      {h1}
      <TitleState state={state} large={large} row={row} parented={parented} />
    </div>
  );
}

function TextTitle({ title, sticky = false, className, large = false, barTitle, row = false, state, parented = false, parentedFromMd = false }: WorkTitleProps) {
  const id = useId();
  const clamp = useClampToggle<HTMLHeadingElement>(typeof title === "string" ? title : null, measure);
  const clampRef = clamp.ref;
  const largeRef = useLargeTitle(true, barTitle, undefined, large || parented, state, parented);
  const ref = useCallback(
    (el: HTMLHeadingElement | null) => {
      clampRef(el);
      return largeRef(el); // without its clean-up (not large) React calls this again with null
    },
    [clampRef, largeRef],
  );
  const scrolls = sticky && clamp.expanded;
  const clamped = !clamp.expanded && !parented;
  return (
    <div data-work-title="" className={cn("flex items-start gap-1 min-w-0", className)}>
      <h1
        ref={ref}
        id={id}
        tabIndex={scrolls ? 0 : undefined}
        data-title-clamp={clamped ? "" : undefined}
        className={cn(
          state ? "min-w-0" : "min-w-0 flex-auto",
          parented ? PARENTED_TITLE_TEXT : PAGE_TITLE_TEXT,
          row && !parented && "page-title-line",
          clamped ? (parentedFromMd ? "max-md:line-clamp-2 max-md:text-ellipsis semi-marks" : "line-clamp-2 text-ellipsis semi-marks") : "semi-marks",
          large && !parented && LARGE_TITLE_TEXT,
          scrolls && "max-h-[40dvh] overflow-y-auto overscroll-contain outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid rounded-control",
        )}
      >
        <TitleWords title={title} />
      </h1>
      {state && <TitleState state={state} large={large} row={row} parented={parented} />}
      {clamp.cut && (
        // the 44px hit area grows over the heading, not over the row's buttons
        <ClampToggle expanded={clamp.expanded} onToggle={clamp.toggle} controls={id} className={cn("before:left-auto! before:right-0 before:translate-x-0!", row && "page-title-toggle")} />
      )}
    </div>
  );
}
