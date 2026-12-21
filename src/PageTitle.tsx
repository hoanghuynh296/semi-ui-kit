"use client";

// Page title of the Semi Design System (#149, docs/DESIGN_SYSTEM.md §1, §4a).
// Titles are text-only (no subtitles). On a work page the title is 22 / 500 in the UI sans on the same row as the
// page's main action (`actions`: an inverse or primary Button, optionally a ••• Menu or RefreshButton before it).
// The title's line takes at least the control height (`page-title-line`, base-layers.css), so a page with actions and one
// without put it at the same place.
// One-column reading pages can opt into `variant="reading"` (display face 44 / 500, text-title-xl).
import React, { useContext, useEffect } from "react";
import { createPortal } from "react-dom";
import { FormHeaderSlot } from "./formHeader";
import { useLargeTitle } from "./largeTitle";
import type { RecordState } from "./Badge";
import { StateMark } from "./recordState";
import { NavLabelContext } from "./navLabel";
import { PAGE_TITLE_READING_TEXT } from "./pageTitleText";
import { BelowTitle, MovesBelowTitle, ShellActionsSlot, ShellBack, useShellActions, useShellDeeper, useShellTitle } from "./shellPhone";
import { PAGE_HEADING_GIVES_WAY, SubHeading, SubTitleContext, useNavFit } from "./subTitle";
import { WorkTitle } from "./workTitle";
import { ShellTitleContext, useWideShell } from "./shellTitle";
import { TitleWords } from "./titleWords";
import { cn, TOUCH_ROW } from "../styles/utils";

/**
 * The page's heading (`h1`). By default (`variant="work"`) it is 18 / 400 in the UI sans on the same row as `actions`
 * (wrapping only when the row runs out of room). Under `AppShell` on a phone nothing stands above it: the home screen's
 * header actions share its row, before `actions`, and go under the title when they do not fit; the header banner, a
 * `PageActions` slot and a `MinimalHeader` written above it move under it. On a phone's screen with a back button (deeper
 * than a nav item) ‹ and `actions` are on top and the title is large under them; once it has scrolled away the header
 * holds ‹, one line of the title and the actions. A long title of plain text takes up to two lines; a longer one is
 * clamped, with a toggle beside it that shows it in full. Pass `variant="reading"` on a one-column reading page for the 44 / 500
 * display title (`text-title-xl`). Inside `<Page title={…}>`, `<Page>` owns the spacing below this row.
 */
export function PageTitle({
  title,
  state,
  actions,
  variant = "work",
  largeTitle = false,
  barTitle,
  inHeader = false,
  className = "",
}: {
  /**
   * A work title that is plain text takes two lines at most: a string, a number, fragments of them, and `b`, `strong`,
   * `em`, `i`, `mark`, `span`, `time` without a class or style around them. Any other title (a component such as `Badge`,
   * an element with a class or style, a block, a picture, `br`) is cut on one line (two on touch under a text size).
   */
  title: React.ReactNode;
  /**
   * On a record's detail page: the record's state, its icon beside the title and in the header once scrolled away. Give
   * the state row in the body (a `Badge`) the same tone, icon and word.
   */
  state?: RecordState;
  /**
   * The page's own action at the right end of the title row: one `<Button variant="inverse">` (or `primary` when it is
   * the page's one commit action) with an icon and text, optionally a `RefreshButton` or `•••` `Menu` before it. Leave
   * it out on a page whose `SubpageToolbar` carries the actions.
   */
  actions?: React.ReactNode;
  /**
   * `"work"` (default): 22 / 500 UI sans (`text-page-title`), for lists, workspaces and two-column pages.
   * `"reading"`: 44 / 500 display face (`text-title-xl`, lh 1.2, −0.01em), for one-column reading pages only.
   * @default "work"
   */
  variant?: "work" | "reading";
  /**
   * Below 640px the title is large (`text-hero`) at rest, and the route
   * header shows the same text on one line once it has scrolled away (1.5.0+). A large title is never cut or clamped: it
   * wraps whole, however long (C-182). The header's copy is hidden from assistive technology: this `h1` stays the one
   * heading. `variant="reading"` keeps its size and only collapses. Elsewhere nothing changes. Needs a `RouteHeader` in
   * the same `AppShell` or `LargeTitleScope`.
   * @default false
   */
  largeTitle?: boolean;
  /** The text in the route header when the title's own text is not it: a title with a `Badge`, or a short form (1.5.0+). */
  barTitle?: string;
  /**
   * @internal `Page` sets it: under `AppShell`'s route header from md up the title and the `actions` are drawn in the header's
   * row (the page's actions before the app-wide tools) and this row is not in the card; a page with a parent keeps its title in
   * this row, large, and the header draws the parents and a copy of the title once it has scrolled away (E9). A `PageTitle` of your
   * own keeps its row.
   */
  inHeader?: boolean;
  className?: string;
}) {
  // the route header holds the title and the actions on a wide layout (shellTitle.tsx); the row below is the phone's and the server's
  const bridge = useContext(ShellTitleContext);
  const wide = useWideShell();
  const up = Boolean(inHeader && bridge && wide && bridge.titleEl);
  const hasHeading = title !== "" && title !== null && title !== undefined && title !== false;
  // a page with a parent keeps its title in the content, large; the header has the parents and, once it has scrolled away, a copy (E9)
  const content = Boolean(up && bridge?.parent && hasHeading);
  const reading = useLargeTitle(variant === "reading", barTitle, undefined, largeTitle || content, state, content);
  // a phone under AppShell's tab bar (C-105): the way back and, on the home screen, the header's actions join this row.
  // There the heading's basis is its text: what does not fit beside it wraps under it, never above, and the title is not
  // cut to make room (C-116). The same child positions in both rows, so the heading is not mounted anew.
  const shell = useShellTitle();
  const home = useShellActions();
  // a two-column Page's item screen on a phone: ‹ + the item's name take this heading's place (subTitle.tsx)
  const sub = useContext(SubTitleContext);
  // a page with a back button (styles/base-global.css)
  const deeper = useShellDeeper() && variant === "work" && !sub ? (largeTitle ? "hero" : "large") : undefined;
  const navRow = useNavFit(Boolean(sub));
  const claim = bridge?.claim;
  const hasActions = Boolean(actions);
  const text = typeof title === "string" ? title : typeof barTitle === "string" ? barTitle : undefined;
  useEffect(() => (up && claim ? claim({ title: hasHeading, actions: hasActions, content, text }) : undefined), [up, claim, hasHeading, hasActions, content, text]);
  if (up && bridge && !content) {
    return (
      <>
        {hasHeading && bridge.titleEl && createPortal(<HeaderTitle title={title} state={state} />, bridge.titleEl)}
        {hasActions && bridge.actionsEl && createPortal(<NavLabelContext.Provider value={false}>{actions}</NavLabelContext.Provider>, bridge.actionsEl)}
      </>
    );
  }
  // the server's row and a narrow screen's: it moves up to the header on a wide layout (base-global.css hides it before then)
  const upMark = inHeader && bridge ? { "data-title-up": "" } : undefined;
  const item = sub && <SubHeading label={sub.label} back={sub.back} largeTitle={largeTitle} />;
  const heading = (layout?: string) =>
    variant !== "reading" ? (
      <WorkTitle title={title} className={layout} large={largeTitle} barTitle={barTitle} state={state} row parented={content} parentedFromMd={Boolean(inHeader && bridge?.parent && hasHeading)} />
    ) : state ? (
      <div data-work-title="" className={cn("flex items-start gap-2 min-w-0", layout)}>
        <h1 ref={reading} className={cn("min-w-0", PAGE_TITLE_READING_TEXT)}><TitleWords title={title} /></h1>
        <StateMark state={state} size="lg" className="text-title-xl" />
      </div>
    ) : (
      <h1 ref={reading} className={cn(layout, PAGE_TITLE_READING_TEXT)}><TitleWords title={title} /></h1>
    );
  // the page's actions of a content title are in the route header (portaled), not beside the title
  const actionsUp = content && hasActions && bridge?.actionsEl ? createPortal(<NavLabelContext.Provider value={false}>{actions}</NavLabelContext.Provider>, bridge.actionsEl) : null;
  if (!actions || content) {
    return (
      <>
      <div data-semi="PageTitle" data-page-title-row="" {...upMark} data-title-deeper={deeper} className={cn("mb-7 min-w-0 flow-root", shell && "max-md:flex max-md:flex-wrap max-md:items-start max-md:gap-2", className)}>
        {null}
        <FormHeaderSlot place="lead" />
        {shell && <ShellBack line={variant === "work"} />}
        {heading(sub ? cn(shell && "min-w-0 max-md:flex-1", PAGE_HEADING_GIVES_WAY) : shell ? cn("min-w-0", home ? "max-md:flex-auto" : "max-md:flex-1") : undefined)}
        {/* after the page's heading: the first h1 of the document stays the page's */}
        {item}
        {shell && <ShellActionsSlot />}
        <FormHeaderSlot place="actions" />
        <BelowTitle />
      </div>
      {actionsUp}
      </>
    );
  }
  return (
    <div ref={navRow} data-semi="PageTitle" data-page-title-row="" {...upMark} data-title-deeper={deeper} className={cn("mb-7 min-w-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2", className)}>
      {null}
      <FormHeaderSlot place="lead" />
      {shell && <ShellBack />}
      {/* large: a title that does not fit beside the actions takes the row, they go under it */}
      {heading(cn("min-w-0 flex-1", home ? "max-md:flex-auto md:semi-touch:min-w-40" : "semi-touch:min-w-40", largeTitle && variant === "work" && "semi-large:basis-auto", sub && PAGE_HEADING_GIVES_WAY))}
      {item}
      <div data-page-actions="" className={cn("flex flex-wrap items-center gap-2 shrink-0 justify-end", sub && "max-md:ml-auto", home && "max-md:ml-auto max-md:max-w-full", TOUCH_ROW)}>
        {shell && <ShellActionsSlot />}
        <MovesBelowTitle part="record-actions">
          <NavLabelContext.Provider value={sub !== null}>{actions}</NavLabelContext.Provider>
        </MovesBelowTitle>
      </div>
      <FormHeaderSlot place="actions" />
      <BelowTitle />
    </div>
  );
}

/** The title in the route header: one line, cut with an ellipsis (the full text is its tooltip), the large work size of the card's row. */
function HeaderTitle({ title, state }: { title: React.ReactNode; state?: RecordState }) {
  const plain = typeof title === "string" ? title : undefined;
  const h1 = (
    <h1 data-header-title="" title={plain} className={cn("min-w-0 font-sans text-page-title font-medium text-strong truncate semi-marks pb-(--semi-marks) -mb-(--semi-marks)", !state && "flex-1")}>
      {title}
    </h1>
  );
  return state ? (
    <div className="flex flex-1 items-center gap-1 min-w-0">
      {h1}
      <StateMark state={state} className="text-page-title shrink-0" />
    </div>
  ) : (
    h1
  );
}
