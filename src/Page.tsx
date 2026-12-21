"use client";

// 1.0 page layouts, sub-nav card and vertical rhythm (#149, docs/DESIGN_SYSTEM.md §4a):
// - every layout sits in the shell container (`SHELL_CONTAINER`: centred, max 1440px, sides 16 / 24 / 64px, top 16 / 24px),
//   its content left aligned: a page title is at the same place on every page. A page never narrows itself.
// - `layout="work"` (default): the container, card padding and nothing else.
// - `layout="reading"`: the same, for article pages: opts into the display title (`titleVariant`).
// - `layout="two-column"`: the same container and header; under them a 240px (`md:w-60`) sub-nav card beside the content
//   (16px gap), so the title is where every page's is. Below `md` the SubNav is the page's list screen (C-102). From `md` the
//   card collapses to a rail (B5, round 114b); where the page has no room for it, a trigger opening it as a dropdown list is in the route header (B6, E7).
// - Vertical rhythm owned by the layout: 16 / 24px from the card top to the header block, 28px from the title or tabs to
//   the intro (or to the toolbar), 32px between blocks, 16px from a section heading to its content (`PageSection`),
//   8px inside grids and cards (`PageGrid`).
import { useLiveMark } from "./liveMark";
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { TextTabs } from "./TextTabs";
import Link from "next/link";
import { Icon, type IconName, type TileTone } from "./Icon";
import { CountBadge } from "./CountBadge";
import { abbreviate } from "./navAbbr";
import { isEmptyAreaTap } from "./emptyTap";
import { Menu, Tooltip } from "./Overlay";
import type { MenuItem } from "./Overlay";
import { PageEnterAuto, PageEnterTurn } from "./pageEnterCore";
import { beginScreenPush, pushPlays } from "./pushScreen";
import { PageTitle } from "./PageTitle";
import { CoveredContext, ShellTitleContext, useWideShell } from "./shellTitle";
import type { RecordState } from "./Badge";
import { AppearanceContext, AppearanceOpenContext, AppearancePane, AppearanceRow, ShellAccountRow, ShellPhoneContext, useHostAppearance } from "./shellPhone";
import { SubHeading, SubTitleContext } from "./subTitle";
import { InlineScript } from "./inlineScript";
import { useSemiLocale } from "./locale";
import { PaneToggle, usePaneHide } from "./paneHide";
import type { PaneHideOptions } from "./paneHideOptions";
import { cn, FOCUS_RING, HIT_AREA } from "../styles/utils";
import { BADGE_SURFACE, PANEL_COLUMN, SHELL_CONTAINER } from "../styles/surfaces";
import { scrollFade } from "./scrollFade";
import { useSlideMark } from "./slideMark";
import { StickyBackContext, StickyStrip } from "./stickyRow";
import { PanelSearchContext, PanelTitle, usePanelSearch } from "./panelTitle";
import { LIST_SECTION, NO_SECTION, leaveSection, setSectionLanding, setSectionOnScreen } from "./guardSection";
import { entryId, hasStep, isPopping, isStep, APPEARANCE_SUB, LIST_STEP, patchSearch, popEntry, recordParams, RECORD_STEP, SUB_PARAM, subscribeUrl, viewParams, writeSearch } from "./urlState";

/** One destination or filter item inside a `SubNavSection`. */
export interface SubNavItem {
  id: string;
  label: string;
  /** Optional 16px icon before the label: one colour, like the other nav icons. */
  icon?: IconName;
  /**
   * Opt-in only: draws the icon on a coloured rounded tile on a phone's list screen. Leave it unset unless the product's
   * owner asks for coloured icons. Values: `green`, `emerald`, `orange`, `rose`, `pink`, `sky`, `blue`, `indigo`,
   * `violet`, `purple`, `cyan`, `teal`, `amber`, `gray`.
   */
  tone?: TileTone;
  /**
   * A mark before the label in place of `icon`: a brand or source logo, e.g. `<Logo name="facebook" size="sm" />`
   * from `@semi/ui/logos` (24px) for a source inbox. Decorative: the label names the item. In a `SubNav` with a mark,
   * every item's icon sits in the same 24px column, so the labels stay aligned.
   */
  leading?: React.ReactNode;
  /** Route link (`next/link`); omit for an in-page filter or view handled by `onClick` / `onSelect`. */
  href?: string;
  onClick?: () => void;
  /** Quiet trailing count or short meta (`text-chrome tabular-nums`). */
  meta?: React.ReactNode;
  /**
   * The actions of this item's own ("Mời người" of a team), for `Page layout="two-column"`, while this item is the active
   * one. From `md` at the right end of the content panel's title row (the item's name, drawn by the Page); over a split
   * content (`ListReaderLayout`, `Page split`) after the page's `actions`; on a phone on the item screen's title row,
   * never on its list screen. No `section ===` test in the page's `actions` and no `useSubScreen()` for them. The Page
   * draws them, `SubNav` does not.
   */
  actions?: React.ReactNode;
  /**
   * The content of this item is wide (a data table, a grid of cards): from `md` it takes the whole width beside the
   * sub-nav. Without it the content is one column as wide as a page form (672px), the same for every item.
   * @default false
   */
  wide?: boolean;
}

/** A 16px icon action on the right of a `SubNavSection` group label (e.g. `+` to create a mail group). */
export interface SubNavAction {
  label: string;
  icon: IconName;
  onClick: () => void;
}

/** One section of a `SubNav`: an optional faint 10/500 uppercase label row (h32) + items (h32, 2px apart). */
export interface SubNavSection {
  label?: string;
  /** Optional 16px icon actions at the right end of the group label row: 4px apart, 24px where their hit area is 44px (touch). */
  actions?: SubNavAction[] | React.ReactNode;
  items: SubNavItem[];
}

const isActionArray = (a: unknown): a is SubNavAction[] => Array.isArray(a);

/** The page's say over its SubNav card (round 114b, B5; 114c, E1): whether it is a rail, the function a tap on an empty area calls, and the card's one visually hidden toggle button. `null` in a menu and in a SubNav of your own. */
const SubNavRailContext = createContext<{ collapsed: boolean; toggle: React.ReactNode; flip: () => void } | null>(null);

// The rail of the card from md up is `md:in-data-[subnav-rail]:` (literal, for Tailwind): `data-subnav-rail` is set on the page column
// before paint (an inline script, a layout effect) from the remembered choice.
const countOf = (meta: React.ReactNode) => (typeof meta === "number" ? meta : typeof meta === "string" && /^\d+$/.test(meta.trim()) ? Number(meta) : undefined);
const hasMeta = (meta: React.ReactNode) => meta !== undefined && meta !== null && meta !== false && meta !== "" && meta !== 0 && meta !== "0";

/**
 * The 240px sub-navigation card of a `two-column` page (`Page layout="two-column" subNav={<SubNav … />}`):
 * a `bg-card` card, padding 16 / 8, sections separated by a 1px `bg-raised` line, group labels in `text-nav-label` (10 / 500 uppercase
 * faint, row h32, optional 16px icon actions on the right), and items (h32, `rounded-control`, padding 4 / 16,
 * `text-control` 12 / 500, 16px icon, 2px apart; inactive `text-muted`, hover `bg-item-hover`, active
 * `bg-item-selected text-strong`).
 *
 * From `md`, inside a `Page layout="two-column"`, the card collapses to a rail like the main nav (round 114b): icons only (an item
 * without an icon shows the initials of its label, like the main nav), the label as a tooltip on the right, `meta` as a quiet count
 * or dot, the group labels and `header` hidden. The card has no collapse icon (round 114c, E1): a tap or click on any empty area of it
 * toggles it, Alt / ⌥ + `[` too, and one visually hidden button (`aria-expanded`, `aria-controls`) is there for the keyboard and
 * screen readers. The choice is remembered per page and set before paint. Below `md` the card is the phone's list screen and is never a rail.
 */
export function SubNav({
  sections,
  activeId,
  onSelect,
  label,
  header,
  className,
}: {
  sections: SubNavSection[];
  activeId: string;
  onSelect?: (id: string) => void;
  /** Accessible name of the sub-nav landmark (default locale `subNav`). */
  label?: string;
  /** Pinned at the top of the card, above the sections: the page's main action (e.g. a full-width compose `Button`). */
  header?: React.ReactNode;
  className?: string;
}) {
  const t = useSemiLocale();
  // a phone's list of screens (two-column Page): nothing is chosen there, so nothing is current
  const listScreen = useSubScreen() === "list";
  const appearance = useContext(AppearanceContext);
  const appearanceOpen = useContext(AppearanceOpenContext);
  const rail = useContext(SubNavRailContext);
  // the selected item's one mark slides from the old item to the new one (slideMark.tsx); the card is its host
  const selMark = useSlideMark({ shape: "rounded-control" });
  const asideRef = useCallback((el: HTMLElement | null) => {
    selMark.ref.current = el;
    scrollFade(el);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // one column for icons and marks: 24px for every item once one has a mark
  const marks = sections.some((s) => s.items.some((i) => i.leading));
  // a tap on an empty area (not a link, button, label, menu or a layer of a child in a portal), the first of a double tap
  const tapCard = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as Node;
    if (!rail || e.detail !== 1 || !isEmptyAreaTap(e.currentTarget, target)) return;
    if (!window.getSelection()?.isCollapsed) return;
    // only while the card is beside the content (from md): the hidden toggle is drawn then. It is the function that runs, not a click on that button.
    const toggle = e.currentTarget.querySelector<HTMLElement>("[data-pane-toggle] button");
    if (toggle && toggle.getClientRects().length) rail.flip();
  };
  const itemBase = cn(
    "relative w-full h-control semi-touch:min-h-(--semi-touch-target) py-1 px-4 rounded-control flex items-center gap-2 text-control font-medium whitespace-nowrap transition-nav cursor-pointer",
    "md:in-data-[subnav-rail]:px-0 md:in-data-[subnav-rail]:justify-center md:in-data-[subnav-rail]:gap-0",
    FOCUS_RING,
  );
  return (
    <aside ref={asideRef} data-semi="SubNav"
      aria-label={label ?? t.subNav}
      data-subnav=""
      {...selMark.hostProps}
      // any empty area of the card collapses or expands it (pointer only, once for a double tap); the hidden toggle is for the keyboard
      onClick={rail ? (e) => tapCard(e) : undefined}
      className={cn("relative isolate w-full bg-card border-card rounded-card shadow-card py-card px-2 flex flex-col", rail && "md:cursor-pointer", className)}
    >
      {selMark.mark}
      {rail?.toggle}
      {header && <div data-subnav-header="" className={cn("shrink-0 mb-4 cursor-auto", "md:in-data-[subnav-rail]:hidden")}>{header}</div>}
      {sections.map((section, idx) => {
        if (!section.items.length && !section.label) return null;
        return (
          <React.Fragment key={section.label ?? idx}>
            {idx > 0 && <div aria-hidden data-subnav-divider="" className="my-3 mx-1.5 h-px bg-raised shrink-0" />}
            {section.label && (
              <div data-subnav-label="" className={cn("h-control px-4 py-1.5 flex items-center justify-between gap-2 select-none shrink-0 cursor-default", "md:in-data-[subnav-rail]:hidden")}>
                <span className="text-nav-label truncate semi-marks">{section.label}</span>
                {section.actions && (
                  <span className="semi-touch-actions relative z-10 flex items-center gap-1 shrink-0 text-muted">
                    {isActionArray(section.actions)
                      ? section.actions.map((act) => (
                          <Tooltip key={act.label} content={act.label}>
                            <button
                              type="button"
                              aria-label={act.label}
                              onClick={act.onClick}
                              className={cn(
                                "relative w-5 h-5 rounded-chip flex items-center justify-center text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer",
                                HIT_AREA,
                                FOCUS_RING,
                              )}
                            >
                              <Icon name={act.icon} size="sm" className="icon-unset-4" />
                            </button>
                          </Tooltip>
                        ))
                      : section.actions}
                  </span>
                )}
              </div>
            )}
            <nav aria-label={section.label ?? `${label ?? t.subNav} ${idx + 1}`} className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const active = item.id === activeId;
                // before the screen is known here (server HTML), base-global.css takes the list screen's fill off
                const stateCls = active && !listScreen && !appearanceOpen
                  ? "bg-item-selected text-strong"
                  : "text-muted hover:bg-item-hover active:bg-item-hover hover:text-strong";
                const current = active && !listScreen && !appearanceOpen;
                // `tone` (opt-in) draws the icon on a tile on a phone's list screen (base-global.css shows one of the two)
                const icon = item.icon && (
                  <>
                    <span data-subnav-icon="" className="contents">
                      <Icon name={item.icon} size="md-control" className="shrink-0" />
                    </span>
                    {item.tone && (
                      <span aria-hidden data-subnav-tile="" className={cn("hidden size-7.5 shrink-0 items-center justify-center rounded-control", BADGE_SURFACE[item.tone])}>
                        <Icon name={item.icon} size="md" className="icon-unset-4.5 text-current" />
                      </span>
                    )}
                  </>
                );
                // a rail shows an item with no icon and no mark by its initials, as the main nav's rail does
                const initials = !item.leading && !item.icon && (
                  <span aria-hidden data-subnav-initials="" className="hidden md:in-data-[subnav-rail]:block w-full text-center text-control font-semibold leading-none truncate semi-marks">
                    {abbreviate(item.label)}
                  </span>
                );
                const metaCount = countOf(item.meta);
                const inner = (
                  <>
                    {marks ? (
                      <span data-subnav-leading="" className="w-6 md:in-data-[subnav-rail]:w-auto shrink-0 flex items-center justify-center">
                        {item.leading ?? icon ?? initials}
                      </span>
                    ) : (
                      (icon || initials)
                    )}
                    <span className="flex-1 min-w-0 truncate semi-marks text-left md:in-data-[subnav-rail]:sr-only">{item.label}</span>
                    {item.meta !== undefined && <span className="shrink-0 text-chrome tabular-nums text-muted md:in-data-[subnav-rail]:sr-only">{item.meta}</span>}
                    {/* the rail's mark of `meta`: a quiet count on the icon's corner, or a dot when it is not a number */}
                    {rail && hasMeta(item.meta) && (
                      <span aria-hidden data-subnav-mark={metaCount ? "count" : "dot"} className="hidden md:in-data-[subnav-rail]:contents">
                        {metaCount ? (
                          <CountBadge count={metaCount} tone="neutral" corner />
                        ) : (
                          <span className="absolute top-1 right-1 size-2 rounded-full bg-current text-muted" />
                        )}
                      </span>
                    )}
                    {/* a row that opens a screen: only on a phone's list screen (Page two-column) */}
                    <Icon name="chevron" size="sm" className="icon-unset-4 shrink-0 text-muted hidden max-md:in-data-[sub-screen=list]:block" />
                  </>
                );
                // the rail's tooltip, on the right, as the main nav's (`content` empty: the same element, no remount)
                const tip = rail?.collapsed ? item.label : undefined;
                if (item.href) {
                  return (
                    <Tooltip key={item.id} content={tip} side="right">
                      <Link
                        href={item.href}
                        onClick={() => onSelect?.(item.id)}
                        aria-current={current ? "page" : undefined}
                        data-subnav-active={active ? "" : undefined}
                        data-nav-on={current ? "" : undefined}
                        data-nav-item=""
                        className={cn(itemBase, stateCls)}
                      >
                        {inner}
                      </Link>
                    </Tooltip>
                  );
                }
                return (
                  <Tooltip key={item.id} content={tip} side="right">
                    <button
                      type="button"
                      onClick={() => (item.onClick ? item.onClick() : onSelect?.(item.id))}
                      aria-current={current ? "true" : undefined}
                      data-subnav-active={active ? "" : undefined}
                      data-nav-on={current ? "" : undefined}
                      data-nav-item=""
                      className={cn(itemBase, stateCls)}
                    >
                      {inner}
                    </button>
                  </Tooltip>
                );
              })}
            </nav>
          </React.Fragment>
        );
      })}
      {/* Settings: "Giao diện" is the last item (shellPhone.tsx) on every device; its screen is `?sub=appearance` */}
      {appearance && (
        <Tooltip content={rail?.collapsed ? t.appearance : undefined} side="right">
          <div
            data-subnav-appearance=""
            // the rail: the icon alone, the label stays the button's name
            className="md:in-data-[subnav-rail]:[&_button]:px-0 md:in-data-[subnav-rail]:[&_button]:justify-center md:in-data-[subnav-rail]:[&_button]:gap-0 md:in-data-[subnav-rail]:[&_button_.flex-1]:sr-only"
          >
            <div aria-hidden data-subnav-divider="" className="my-3 mx-1.5 h-px bg-raised" />
            <AppearanceRow />
          </div>
        </Tooltip>
      )}
    </aside>
  );
}

/**
 * One content section inside `<Page>`: a 20 / 500 heading (`text-section`) spaced 16px (`gap-4`) above its content,
 * with optional actions on the heading row. Multiple `PageSection`s inside `<Page>` sit 32px apart automatically.
 */
export function PageSection({
  title,
  editorial = false,
  actions,
  description,
  headingLevel = 2,
  children,
  className,
}: {
  title?: React.ReactNode;
  /** Use `font-display` on the 20px section heading (discovery / editorial reading pages only). */
  editorial?: boolean;
  /** Optional quiet control or link on the right of the heading row. */
  actions?: React.ReactNode;
  /** Optional short muted line under the heading. */
  description?: React.ReactNode;
  headingLevel?: 2 | 3;
  children: React.ReactNode;
  className?: string;
}) {
  const H = `h${headingLevel}` as const;
  return (
    <section data-semi="PageSection" data-page-section="" className={cn("flex flex-col gap-4 min-w-0", className)}>
      {(title || actions || description) && (
        <div className="flex flex-col gap-1 min-w-0">
          {(title || actions) && (
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              {title && <H className={cn("text-section text-strong min-w-0 flex-1", editorial && "font-display font-medium")}>{title}</H>}
              {actions && <div className="shrink-0 flex items-center gap-2">{actions}</div>}
            </div>
          )}
          {description && <p className="text-ui text-muted max-w-prose leading-relaxed">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

const GRID_COLS = {
  2: "@md:grid-cols-2",
  3: "@md:grid-cols-2 @2xl:grid-cols-3",
  4: "@sm:grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4",
} as const;

/** Compact 8px (`gap-2`) grid inside a `<PageSection>` or `<Card>`, sized by `@container` width (§4a rhythm). */
export function PageGrid({
  columns = 3,
  children,
  className,
}: {
  columns?: 2 | 3 | 4;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div data-semi="PageGrid" data-page-grid="" className={cn("grid grid-cols-1 gap-2 min-w-0", GRID_COLS[columns], className)}>
      {children}
    </div>
  );
}

export type PageLayout = "work" | "reading" | "two-column";

// #196: a two-column page that holds a ListReaderLayout gives the list and the reader the room first. While the page's
// content box is narrower than the SubNav (240px) + 16px gap + the layout's side-by-side width (664 / 728 / 776px for
// listWidth sm / md / lg, ListReader.tsx), the SubNav card hides and a trigger opens its items as a dropdown. Container query on the page + :has() on the layout's data-list-width: pure CSS, so
// the server HTML is exact; the page's observer (useSubNavNoRoom) reads that result and draws the trigger in the route header, after the title (B6). Literal classes for Tailwind.
// From md only: below md (phones) the SubNav is the page's list screen instead (SUB_SCREEN below).
const SUBNAV_COLLAPSE = {
  hide: "md:@max-[57.5rem]/page:group-has-[[data-list-width=sm]]/page:hidden md:@max-[61.5rem]/page:group-has-[[data-list-width=md]]/page:hidden md:@max-[64.5rem]/page:group-has-[[data-list-width=lg]]/page:hidden",
  show: "md:@max-[57.5rem]/page:group-has-[[data-list-width=sm]]/page:flex md:@max-[61.5rem]/page:group-has-[[data-list-width=md]]/page:flex md:@max-[64.5rem]/page:group-has-[[data-list-width=lg]]/page:flex",
} as const;

// Below md a two-column page with a <SubNav> is two screens (owner decision, C-102): the list of the SubNav's items
// (the page's main screen) and the screen of one item, with a way back to the list. Which one shows is in the URL:
// - `?sub=<id>`: the item's screen (a tap on an item without `href` pushes it, so Back returns to the list);
// - `?sub=` (empty): the list (the way back from an item reached by a link);
// - no `sub`: the screen of an `href` item the URL matches (a deep link, a tap on a route item), else the list.
// The Page alone writes `?sub=`, on every width, and the URL follows `activeId`, so an app keeps it in plain state, never
// in a param. The history model is urlState.ts's; useSubScreens' reconcile is where the Page applies it:
// - a `?sub=` it has not seen (a reload, a link, Back / Forward) leads: the item is selected;
// - a new or revisited entry that lost `?sub=` (the app nav's link to the page) leads too: the default item;
// - an `activeId` that changed leads: `?sub=` is rewritten; a phone's tap on the list pushes it instead; a choice in the
//   SubNav also closes the record of the item left behind, taking its history entry off;
// - a rewrite of the entry that lost `?sub=` does not lead: it is written back.
// The page column carries the screen as `data-sub-screen="list" | "item"`, set before the first paint by an inline script
// (server HTML) and in a layout effect after (client navigation), so the wrong screen never shows. CSS does the rest.
export { SUB_PARAM };
viewParams.add(SUB_PARAM);

const SubScreenContext = createContext<"list" | "item" | null>(null);

/**
 * Which of a two-column page's two phone screens shows: `"list"` (the SubNav's items; the page's content is mounted but
 * hidden) or `"item"` (one item's content). `null` on a wide screen (both show), outside such a page, and before mount.
 * Read it inside the `Page`, e.g. to hold a hotkey or a "mark as read" back while the content is not on screen.
 */
export function useSubScreen() {
  return useContext(SubScreenContext);
}

// Next inlines it (next/link puts it before a route's href); elsewhere there may be no `process`.
let basePath = "";
try {
  basePath = process.env.__NEXT_ROUTER_BASEPATH || "";
} catch {}

/** The hrefs of the SubNav's route items as the browser shows them (with the base path). */
const routeHrefs = (items: SubNavItem[]) =>
  items.flatMap((i) => (i.href ? [i.href.startsWith("/") && !i.href.startsWith("//") ? basePath + i.href : i.href] : []));

/** The phone screen the URL asks for: the rules above. Keep in step with subScreenScript. */
function subScreenOf(hrefs: string[], views = contentViews()): "list" | "item" {
  const here = new URL(window.location.href);
  const q = here.searchParams.get(SUB_PARAM);
  if (q !== null) return q ? "item" : "list";
  if (views.some((k) => here.searchParams.has(k))) return "item";
  const path = (p: string) => p.replace(/\/$/, "");
  const matched = hrefs.some((h) => {
    const link = new URL(h, here);
    let all = path(link.pathname) === path(here.pathname);
    link.searchParams.forEach((v, k) => {
      if (here.searchParams.get(k) !== v) all = false;
    });
    return all;
  });
  return matched ? "item" : "list";
}

/** The view params of the content (`?open=` a record, `?tab=`): a URL with one is a link into the item's screen. */
const contentViews = () => [...viewParams].filter((k) => k !== SUB_PARAM);

/** subScreenOf as the first child of the page column: marks it before anything of the page is painted (server HTML). */
const subScreenScript = (hrefs: string[], appearance: boolean) =>
  `(function(p,h,w,a){var u=new URL(location.href),q=u.searchParams.get(${JSON.stringify(SUB_PARAM)}),r=function(x){return x.replace(/\\/$/,"")},m=q!==null&&q!=="";if(q===null)for(var j=0;j<w.length;j++)if(u.searchParams.has(w[j]))m=true;if(q===null)for(var i=0;i<h.length&&!m;i++){var l=new URL(h[i],u),ok=r(l.pathname)===r(u.pathname);l.searchParams.forEach(function(v,k){if(u.searchParams.get(k)!==v)ok=false});m=ok}p.setAttribute("data-sub-screen",m?"item":"list");if(a&&q===${JSON.stringify(APPEARANCE_SUB)})p.setAttribute("data-sub-appearance","")})(document.currentScript.parentNode,${JSON.stringify(hrefs).replace(/</g, "\\u003c")},["open","tab"],${appearance})`;

const PHONE = "(width < 48rem)";
const isPhone = () => window.matchMedia?.(PHONE).matches ?? false;
const hiddenEl = (el: Element | null) => !el || !el.isConnected || el.getClientRects().length === 0;

/** The list entry a phone tap on a route item left from and the entry it opened, so the way back is the browser's Back. */
let tap: { from: string; to: string | null } | null = null;

const currentHref = () => window.location.href;
const urlParams = () => new URLSearchParams(window.location.search);
const recordOpen = () => [...recordParams].some((k) => urlParams().has(k));

/**
 * The phone screens of a two-column page (see SUB_PARAM): sets `data-sub-screen` on the page column, wraps the SubNav's
 * handlers (to know a choice from the app's own change), keeps `?sub=` and `activeId` in step (reconcile), moves the
 * focus when one screen replaces the other, and gives the back button its action.
 */
function useSubScreens(columnRef: React.RefObject<HTMLDivElement | null>, subNav: React.ReactElement<React.ComponentProps<typeof SubNav>> | null, appearanceOn: boolean) {
  const href = useSyncExternalStore(subscribeUrl, currentHref, () => null);
  const pathname = usePathname();
  const shown = useRef<"list" | "item" | null>(null);
  const heldByView = useRef<string | null>(null); // the entry whose view params alone show the item's screen
  const [screen, setScreen] = useState<"list" | "item" | null>(null);
  const on = Boolean(subNav);
  const items = subNav ? subNav.props.sections.flatMap((s) => s.items) : [];
  const hrefs = routeHrefs(items);
  const hrefKey = hrefs.join(" ");
  const hrefsRef = useRef(hrefs);
  hrefsRef.current = hrefs;
  const sub = href === null ? null : new URLSearchParams(new URL(href).search).get(SUB_PARAM);
  // "Giao diện" (the shell's, on a phone) is an item of this page that the app does not list: `?sub=appearance`
  const appearanceOpen = appearanceOn && sub === APPEARANCE_SUB;
  const wasAppearance = useRef(false);

  useLayoutEffect(() => {
    const page = columnRef.current;
    if (!page) return;
    if (!on) {
      page.removeAttribute("data-sub-screen");
      page.removeAttribute("data-sub-appearance");
      shown.current = null;
      setScreen(null);
      return;
    }
    let next = subScreenOf(hrefs);
    const here = urlParams();
    // a record closed by a rewrite of the entry, on an item screen reached by its link (`?open=` and no `sub`): the
    // item's screen stays. Going back to the list's entry (a record opened from the list) shows the list
    if (next === "list" && heldByView.current === entryId() && here.get(SUB_PARAM) === null && subNav) {
      patchSearch({ [SUB_PARAM]: subNav.props.activeId }, "replace");
      next = "item";
    }
    heldByView.current = next === "item" && here.get(SUB_PARAM) === null && contentViews().some((k) => here.has(k)) ? entryId() : null;
    // a phone's list ↔ item switch is iOS's push / pop (pushScreen.ts): the old screen is copied before the attribute swaps it
    const was = shown.current;
    const play = was && was !== next ? beginScreenPush(page, next === "item" ? "in" : "out") : null;
    page.setAttribute("data-sub-screen", next);
    const inAppearance = appearanceOn && here.get(SUB_PARAM) === APPEARANCE_SUB;
    if (inAppearance) page.setAttribute("data-sub-appearance", "");
    else page.removeAttribute("data-sub-appearance");
    const wasIn = wasAppearance.current;
    wasAppearance.current = inAppearance;
    shown.current = next;
    play?.();
    setScreen(isPhone() ? next : null);
    if (next === "item" && tap && tap.to === null) tap.to = window.location.href;
    if (!isPhone()) return;
    // one screen replaced the other, or a tap opened a route item (a new page): focus what took its place
    const active = document.activeElement;
    const lost = !active || active === document.body || hiddenEl(active);
    if (next === "item" && (was === "list" || (was === null && tap?.to === window.location.href)) && lost) {
      // preventScroll: the screen may still be off to the right (a push): scrolling to it would drag the page sideways
      page.querySelector<HTMLElement>("[data-page-subnav-back] button")?.focus({ preventScroll: true });
    } else if (next === "list" && was === "item" && lost) {
      const nav = page.querySelector("[data-page-subnav]");
      ((wasIn ? nav?.querySelector<HTMLElement>("[data-appearance-row]") : null) ?? nav?.querySelector<HTMLElement>("[data-subnav-active]") ?? nav?.querySelector<HTMLElement>("nav a, nav button"))?.focus({ preventScroll: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, href, pathname, hrefKey, columnRef, appearanceOn]);

  const activeId = subNav?.props.activeId ?? null;
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  /** The first `activeId`: the item a URL without `?sub=` stands for. */
  const defaultRef = useRef(activeId);
  const inPage = (id: string | null) => items.some((i) => i.id === id && !i.href);
  const homeRef = useRef<string | null>(null);
  homeRef.current = inPage(defaultRef.current) ? defaultRef.current : (items.find((i) => !i.href)?.id ?? null);

  // a window that narrows to a phone keeps what it showed: the active item's screen, not the list. Widened from the list,
  // the URL names the item shown beside it
  useEffect(() => {
    const query = on ? window.matchMedia?.(PHONE) : undefined;
    const onChange = () => {
      const id = activeRef.current;
      const sub = urlParams().get(SUB_PARAM);
      if (query?.matches) {
        if (id && sub === null && subScreenOf(hrefsRef.current) === "list") patchSearch({ [SUB_PARAM]: id }, "replace");
      } else if (id && !sub && id !== homeRef.current && !columnRef.current?.querySelector(`[data-page-subnav] a[data-subnav-active]`)) {
        patchSearch({ [SUB_PARAM]: id }, "replace");
      }
      setScreen(query?.matches ? subScreenOf(hrefsRef.current) : null);
    };
    query?.addEventListener("change", onChange);
    return () => query?.removeEventListener("change", onChange);
  }, [on, columnRef]);

  /** A choice made in the SubNav, until `activeId` follows it: from a phone's list, or with a record open. */
  const intent = useRef<{ id: string; list: boolean; record: boolean } | null>(null);
  const seen = useRef<{ sub: string | null; entry: string; activeId: string | null } | null>(null);
  const openItem = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item?.onClick) item.onClick();
    else subNav?.props.onSelect?.(id);
  };

  // reconcile the URL's `?sub=` and the app's `activeId` (the rules above)
  useEffect(() => {
    if (!on) return;
    // while the kit is going back (the app's `close()`), the URL is the entry being left: a switch made meanwhile is written
    // on the entry it lands on, before Next reads it; everything else waits for the popstate
    if (isPopping()) {
      if (!seen.current || !activeId || activeId === seen.current.activeId || !inPage(activeId)) return;
      seen.current = { ...seen.current, sub: activeId, activeId };
      intent.current = null;
      popEntry(() => {
        if (urlParams().has(SUB_PARAM) || !isPhone()) patchSearch({ [SUB_PARAM]: activeId }, "replace");
      });
      return;
    }
    const sub = urlParams().get(SUB_PARAM);
    // "Giao diện" is an item of this page that the app does not list, on every device: nothing of the app's own to reconcile
    if (sub === APPEARANCE_SUB && appearanceOn) {
      seen.current = { sub, entry: entryId(), activeId };
      intent.current = null;
      return;
    }
    const prev = seen.current;
    const now = { sub, entry: entryId(), activeId };
    seen.current = now;
    const write = (id: string, clear: Record<string, null> = {}) => {
      now.sub = id;
      patchSearch({ ...clear, [SUB_PARAM]: id }, "replace");
    };
    if (sub && sub !== prev?.sub) {
      intent.current = null;
      if (sub !== activeId && inPage(sub)) openItem(sub);
      return;
    }
    if (!prev || !activeId || !inPage(activeId)) return;
    const list = columnRef.current?.getAttribute("data-sub-screen") === "list" && isPhone();
    if (activeId !== prev.activeId) {
      const chose = intent.current?.id === activeId ? intent.current : null;
      intent.current = null;
      if (chose?.list) {
        now.sub = activeId;
        patchSearch({ [SUB_PARAM]: activeId }, "push", LIST_STEP);
      } else if (chose && (chose.record || recordOpen())) {
        // the record belongs to the item left behind: take it off, so Back does not bring it back over another list
        const clear = Object.fromEntries([...recordParams].map((k) => [k, null]));
        if (isStep(RECORD_STEP)) popEntry(() => write(activeId, clear));
        else write(activeId, clear);
      } else if (!list && sub !== activeId && (sub || activeId !== homeRef.current)) write(activeId);
    } else if (!sub && prev.sub && !isPhone()) {
      if (now.entry === prev.entry) write(activeId);
      else if (homeRef.current && homeRef.current !== activeId) openItem(homeRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, href, activeId, appearanceOn]);

  // what is on screen, for the guards of the forms in it (guardSection.ts): the active item, or a phone's list
  const key = !on ? NO_SECTION : screen === "list" ? LIST_SECTION : (activeId ?? NO_SECTION);
  useEffect(() => setSectionOnScreen(key), [key]);
  useEffect(() => {
    setSectionLanding(() => (isPhone() ? NO_SECTION : (homeRef.current ?? NO_SECTION)));
    return () => {
      setSectionLanding(() => NO_SECTION);
      setSectionOnScreen(NO_SECTION);
    };
  }, []);

  const back = useCallback(() => {
    // the list's entry is under this one (a dirty form's guard entry pops like it: useUnsavedGuard goes on to the list)
    if (hasStep(LIST_STEP)) return popEntry();
    if (tap && tap.to === window.location.href) {
      tap = null;
      window.history.back();
      return;
    }
    tap = null;
    // without `sub` the list shows unless a route item is this URL: then `?sub=` (empty) names the list
    writeSearch((current) => {
      const params = new URLSearchParams(current);
      params.delete(SUB_PARAM);
      return params;
    }, "replace");
    if (subScreenOf(hrefs) === "item") writeSearch((current) => {
      const params = new URLSearchParams(current);
      params.set(SUB_PARAM, "");
      return params;
    }, "replace");
  }, [columnRef]);

  // a choice in the SubNav, after the app's own handler; `record`: one was open when it was made
  const chosen = (id: string, record: boolean) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    // an item chosen while "Giao diện" is the open one (a wide screen): its own screen is back
    if (appearanceOn && urlParams().get(SUB_PARAM) === APPEARANCE_SUB && !isPhone() && !item.href) {
      patchSearch({ [SUB_PARAM]: id }, "replace");
      return;
    }
    const list = isPhone() && columnRef.current?.getAttribute("data-sub-screen") === "list";
    // a route item opens by its link
    if (item.href) {
      if (list) tap = { from: window.location.href, to: null };
      return;
    }
    // an in-page one by a history entry of its own on a phone's list, so Back returns to the list
    if (id !== activeRef.current) intent.current = { id, list, record };
    else if (list) patchSearch({ [SUB_PARAM]: id }, "push", LIST_STEP);
  };
  const choose = (id: string, handler: () => void) => {
    const record = recordOpen();
    const go = () => {
      handler();
      chosen(id, record);
    };
    // another item leaves the one on screen: a form with unsaved values in it asks first (§9b, X1)
    if (id !== activeRef.current) leaveSection(go);
    else go();
  };

  const wrapped = subNav
    ? React.cloneElement(subNav, {
        sections: subNav.props.sections.map((s) => ({
          ...s,
          items: s.items.map((item) =>
            item.onClick && !item.href ? { ...item, onClick: () => choose(item.id, () => item.onClick?.()) } : item,
          ),
        })),
        onSelect: (id: string) => choose(id, () => subNav.props.onSelect?.(id)),
      })
    : null;
  return { back, screen, appearance: appearanceOpen, subNav: wrapped, script: on ? subScreenScript(hrefs, appearanceOn) : null };
}

/**
 * What makes a two-column page's content more than one panel: a list + reader or a `WorkspaceLayout` at any depth, or
 * horizontal `ResizablePanels` as a direct child of the body. The same selector is in styles/base-global.css, which draws
 * the server's HTML.
 */
const SPLIT_CONTENT = "[data-list-reader], [data-workspace-panes], [data-page-body] > [data-panels]";

function useSplitContent(mainRef: React.RefObject<HTMLDivElement | null>, on: boolean) {
  const [split, setSplit] = useState(false);
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!on || !main) return;
    const read = () => setSplit(Boolean(main.querySelector(SPLIT_CONTENT)));
    read();
    const mo = new MutationObserver(read);
    mo.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-panels"] });
    return () => mo.disconnect();
  }, [mainRef, on]);
  return on && split;
}

/** The remembered rail choice of a page: one key per page, the folder the SubNav's route items share (`/settings` for `/settings/profile`, `/settings/billing`), else the route. */
function subNavKey(subNav: React.ReactElement<React.ComponentProps<typeof SubNav>>, pathname: string) {
  const paths = routeHrefs(subNav.props.sections.flatMap((s) => s.items)).map((h) => h.split(/[?#]/)[0].split("/"));
  let common = paths[0] ? paths[0].slice(0, -1) : null;
  for (const p of paths) {
    let i = 0;
    while (common && i < common.length && i < p.length - 1 && common[i] === p[i]) i++;
    if (common) common = common.slice(0, i);
  }
  return `subnav:${common && common.join("/") ? common.join("/") : pathname}`;
}

/** The rail before paint: sets `data-subnav-rail` on the page column from the remembered choice (the server HTML; a client render does it in a layout effect). */
const railScript = (key: string, collapsed: boolean) =>
  `(function(p,k,d){var r=d;try{var v=localStorage.getItem("semi:pane:"+k);if(v==="hidden")r=true;else if(v==="shown")r=false}catch(e){}if(r)p.setAttribute("data-subnav-rail","");else p.removeAttribute("data-subnav-rail")})(document.currentScript.parentNode,${JSON.stringify(key)},${collapsed})`;

/**
 * The page has no room for its SubNav card beside the content (B6): the card is `display: none` by its own container query
 * (SUBNAV_COLLAPSE: the first paint is exact, with no script). An observer on the card and on the page's container reads
 * that result, so the trigger is drawn in the route header, and a card that comes back (the container grows, a
 * `ListReaderLayout` mounts or goes) takes it away. Only from md (`on`): below it the SubNav is the phone's list screen.
 */
function useSubNavNoRoom(cardRef: React.RefObject<HTMLElement | null>, columnRef: React.RefObject<HTMLElement | null>, on: boolean, route: string) {
  const [no, setNo] = useState(false);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const column = columnRef.current;
    if (!on || !card || !column || typeof ResizeObserver === "undefined") {
      setNo(false);
      return;
    }
    const read = () => setNo(getComputedStyle(card).display === "none");
    read();
    const ro = new ResizeObserver(read);
    ro.observe(column);
    ro.observe(card);
    // a layout that mounts or goes changes the query without a resize of either (one read a frame)
    let frame = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    });
    mo.observe(column, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-list-width"] });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    };
  }, [cardRef, columnRef, on, route]);
  return no;
}

/** The label of the active tab of a `Tabs` / `TextTabs` / `SegmentedControl` element, when it is plain text (E8). */
function activeTabLabel(tabs: React.ReactNode): string | undefined {
  if (!React.isValidElement<{ items?: { key?: unknown; value?: unknown; label?: unknown }[]; value?: unknown }>(tabs)) return undefined;
  const { items, value } = tabs.props;
  if (!Array.isArray(items) || value === undefined) return undefined;
  const on = items.find((i) => (i.key ?? i.value) === value);
  return typeof on?.label === "string" ? on.label : undefined;
}

/**
 * The SubNav as a dropdown list, behind a select-like trigger naming the active item (#196; round 114c, E7: a `Menu` under the
 * trigger, no longer a Drawer). Where the page has no room for the card its trigger is in the route header, after the title
 * (`inHeader`, B6); a page outside AppShell's header keeps it above the content. The list: the sections as groups (their
 * labels), the items with their icon or `leading` mark, `meta` and a check on the active one. The card's `header`, the sections'
 * `actions` and the appearance row are not in it (a `header` that is the page's main action also goes in `Page actions`).
 * The trigger only exists from md: below it the SubNav is the phone's list screen.
 */
function SubNavSheet({ subNav, className: place, inHeader = false, onGone }: { subNav: React.ReactElement<React.ComponentProps<typeof SubNav>>; className?: string; inHeader?: boolean; onGone?: () => void }) {
  const t = useSemiLocale();
  const { sections, activeId, label, onSelect } = subNav.props;
  const navLabel = label ?? t.subNav;
  const appearanceOpen = useContext(AppearanceOpenContext);
  const active = sections.flatMap((s) => s.items).find((item) => item.id === activeId);
  const activeLabel = appearanceOpen ? t.appearance : active?.label;
  // the card comes back (room again) and this trigger goes: a focus that was on it moves to the card's hidden toggle
  const box = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  gone.current = onGone;
  useLayoutEffect(() => {
    const el = box.current;
    return () => {
      if (el?.contains(document.activeElement) && gone.current) queueMicrotask(() => document.activeElement === document.body && gone.current?.());
    };
  }, []);
  const items = useMemo<MenuItem[]>(
    () =>
      sections.flatMap((s, idx) =>
        s.items.map((item, k) => ({
          label: item.label,
          leading: item.leading ?? (item.icon ? <Icon name={item.icon} size="md" className="icon-unset-3.5" /> : undefined),
          meta: hasMeta(item.meta) ? item.meta : undefined,
          href: item.href,
          // what the card's item does: a link only reports the choice; a button runs its own handler, else reports it
          onSelect: () => (!item.href && item.onClick ? item.onClick() : onSelect?.(item.id)),
          checked: !appearanceOpen && item.id === activeId,
          radio: true,
          group: s.label,
          separator: idx > 0 && k === 0 && !s.label ? true : undefined,
        })),
      ),
    [sections, activeId, onSelect, appearanceOpen],
  );
  return (
    // in the header the page's own observer decided there is no room: no query of the card's here
    <div ref={box} data-page-subnav-trigger="" className={cn("shrink-0 min-w-0", inHeader ? "flex" : cn("hidden", SUBNAV_COLLAPSE.show), place)}>
      <Menu
        label={navLabel}
        align="left"
        items={items}
        trigger={
          <button
            type="button"
            className={cn(
              "h-control semi-touch:min-h-(--semi-touch-target) max-w-full min-w-0 px-3 rounded-control bg-tint hover:bg-tint-hover active:bg-tint-hover text-strong text-control font-medium flex items-center gap-2 transition-hover cursor-pointer",
              FOCUS_RING,
            )}
          >
            {appearanceOpen ? <Icon name="palette" size="md-control" className="shrink-0" /> : active?.icon && <Icon name={active.icon} size="md-control" className="shrink-0" />}
            <span className="sr-only">{navLabel}: </span>
            <span className="truncate semi-marks">{activeLabel ?? navLabel}</span>
            <Icon name="chevronDown" size="sm" className="icon-unset-4 shrink-0 text-muted" />
          </button>
        }
      />
    </div>
  );
}

/**
 * Shared 1.0 page anatomy and layout inside `AppShell`'s content card (#149, #71):
 * Every layout sits in the shell container, the one a page without `Page` gets: centred, at most 1440px, sides 16px on
 * phones, 24px from `sm`, 64px from 1920px, top 16 / 24px. The content is left aligned, so the title is at the same place
 * on every page. A page never narrows itself; only a form column or a section inside it may (`max-w-2xl`).
 * - `layout="work"` (default): lists, tables, workspaces, settings, catalogues. With two or more panels in a row as the
 *   body's direct child (`data-panels`) the bottom padding is 16px, the gap between the panels.
 * - `layout="reading"`, article pages only: the same container; `titleVariant="reading"` gives the display title.
 * - `layout="two-column"`: the same container and the same header (title, actions, tabs, intro, toolbar) above both
 *   columns, so the title is where every page's is; under them a 240px (`md:w-60`) sub-nav card, 16px, the content.
 *   Below `md` a `SubNav` is the page's main screen: the list of its items; a tap opens the item's screen (one title
 *   row, ‹ + the item's name with the page's actions, over the content), in the URL (`?sub=`, or an `href` item's route). From `md`, beside a
 *   `ListReaderLayout` that needs the room, it is a trigger beside the title, in the route header, that opens its items as a dropdown list. A custom
 *   `subNav` stacks above the content instead. From `md` a content of one panel opens with its own title row (the
 *   active item's name, its `actions` at the right, then the search of a list its content writes) and is one column 672px wide, left aligned (`SubNavItem.wide`,
 *   `split`); the page header keeps only the page's `title` and `actions`.
 *
 * On a narrow screen, while a `ListReaderLayout` that is a direct child of the body shows its open record in place of the
 * list, everything above the body (title and actions, sub-nav trigger, intro, toolbar) is hidden: the record has the
 * screen, edge to edge on a phone.
 *
 * Owns the vertical rhythm from the card top (16 / 24px to the header block, 28px from title or tabs to intro / toolbar,
 * 16px from filter toolbar to list, 32px between content blocks), so pages set no margins on those joins.
 */
export function Page({
  layout = "work",
  fixed = false,
  // deprecated, no effect: kept so existing code compiles
  collapseHeader: _collapseHeader,
  enter = true,
  subNav,
  hideSubNav,
  split = false,
  title,
  state,
  titleVariant = "work",
  largeTitle = false,
  barTitle,
  actions,
  tabs,
  intro,
  toolbar,
  children,
  footer,
  className,
}: {
  /**
   * Page layout inside the content card: `"work"` (the shell container: centred max 1440px, content left aligned),
   * `"reading"` (the same, for article pages), or `"two-column"` (the same, with a 240px sub-nav card beside the content
   * under the header).
   * @default "work"
   */
  layout?: PageLayout;
  /**
   * Fixed-height page: fills the content column without scrolling the card so inner panels (`ListReaderLayout`, a
   * pinned list) scroll independently. A fixed screen is a pair: this prop and `page="fixed"` on the `AppShell` (a layout
   * shared by routes that scroll differently passes `page` per route, read from the path); never `fixed` under `page="scroll"`.
   */
  fixed?: boolean;
  /**
   * @deprecated Does nothing (round 114b, B2). The title and the page's actions are in the route header, which never scrolls,
   * so there is nothing left to collapse; a bar of search or tabs sticks natively (`StickyContextBar`). Delete the prop.
   * @default false
   */
  collapseHeader?: boolean;
  /**
   * The page change animation (`PageEnter`), off until the person turns it on in the shell's settings: when on, a switch of
   * a tab, a nav item or a SubNav item fades the page content in as one group after the title words (which move only when
   * the title's text changed). Not the first open, Back / Forward, other links, a filter, search, sort or `?tab=` change.
   * `false` is never, for this page, also under a layout-level `PageEnter` (an app that wants none anywhere:
   * `<PageEnter disabled>` once in the layout). A string is a custom route key (what makes a page new). Adds no layout box.
   * @default true
   */
  enter?: boolean | string;
  /**
   * Sub-navigation card for `layout="two-column"` (`<SubNav sections={…} activeId={…} />`). Below `md` it is the page's
   * list screen and a tap opens the item's screen (C-102): its title row is ‹ + the item's name, the page's `actions` and
   * the item's own (`SubNavItem.actions`) at its end (a labelled action with an icon keeps its label while the name still
   * fits its line, else shows the icon alone). In the URL: `?sub=<id>` for an item without `href`, the
   * item's route for one with it; title the page after the area, not the item. `?sub=` is the Page's: keep `activeId`
   * in plain state and set it in `onSelect` (or the item's `onClick`); the Page writes the URL on every width to follow
   * it and calls them for the `?sub=` it is opened with (a link to the page without one selects the first `activeId`
   * again). No `useTabParam` or param of your own for the same choice. Choosing another item closes the open record
   * (`useDetailParam`): the app writes nothing for that.
   * `useSubScreen()` says whether a phone shows the list. From `md`, with a `ListReaderLayout` in
   * the page, it turns into a trigger beside the title (in the route header) that opens a dropdown list of its items (groups, icon or `leading`
   * mark, `meta`, a check on the active one; not the `header`, the sections' `actions` or the appearance row: a `header` that is the
   * page's main action also goes in `actions`) while list + reader + SubNav do not fit (920 / 984 / 1032px
   * of page content for `listWidth` sm / md / lg, #196). From `md` the card collapses to an icon rail (no icon: tap any empty
   * area of it, or Alt / ⌥ + `[`; one visually hidden toggle button for the keyboard), remembered per page.
   */
  subNav?: React.ReactNode;
  /**
   * Kept as an alias (since round 114b the `SubNav` of a two-column page always collapses to a rail while it sits beside the content: a tap on
   * any empty area of its card, Alt / ⌥ + `[`, remembered per page): `hideSubNav` no longer adds the toggle. Pass options to start
   * collapsed (`defaultHidden`), to name the remembered choice (`storageKey`, default: one per page), to turn the shortcut off or to be told
   * of a change; `false` takes the toggle and the shortcut away (the card stays 240px). On a phone's screens or as a header trigger nothing changes.
   * @default true
   */
  hideSubNav?: boolean | PaneHideOptions;
  /**
   * The content beside the `SubNav` is a split layout of your own (more than one panel): no panel title row, no 672px
   * column, and the active item's `actions` stay in the page's title row. Nothing to pass for a `ListReaderLayout` or a
   * `WorkspaceLayout`, or for horizontal `ResizablePanels` that are a direct child of the page, unless it mounts only after
   * loading (a spinner or skeleton first): the Page cannot see it until then, so pass `split` for that item from the
   * start, or the title row and the 672px column show while it loads and then go. Only for one item:
   * `split={active === "board"}`.
   * @default false
   */
  split?: boolean;
  /**
   * Page heading: a string / node rendered via `PageTitle` (18/400 UI sans by default), or leave out when `tabs` is big `TextTabs`.
   * Under `AppShell` from `md` it is drawn in the route header (one line, an ellipsis when long; the header's trail then shows only the
   * parents), not in the card; a phone keeps the title row. From `md`, desktop included, a page with a parent keeps its title in
   * the card, large (the header has the parents as a small overline link and takes a copy of the title once it has scrolled away).
   */
  title?: React.ReactNode;
  /** A record's detail page: its state, marked beside the title (`PageTitle state`). Ignored with big `TextTabs`. */
  state?: RecordState;
  /** On a `"reading"` page, `"reading"` opts into the 44 / 500 display title (`text-title-xl`). Ignored on other layouts. */
  titleVariant?: "work" | "reading";
  /**
   * On touch the title is large and collapses into the route header while the page scrolls (`PageTitle largeTitle`,
   * 1.5.0+). Ignored on a `fixed` page: its title never scrolls.
   * @default false
   */
  largeTitle?: boolean;
  /** The text in the route header when the title's own text is not it (`PageTitle barTitle`, 1.5.0+). */
  barTitle?: string;
  /**
   * Actions at the right end of the title row (one `inverse` or `primary` action, optional `•••` `Menu` / `RefreshButton`).
   * Under `AppShell` from `md` they are in the route header, before the app-wide tools, and fold into a ⋯ when they do not fit beside the title.
   * Actions of one item of a two-column page's `SubNav` go on that item (`SubNavItem.actions`): here only what works for
   * the whole area.
   */
  actions?: React.ReactNode;
  /**
   * Optional tab bar (`PillTabs`, `Tabs`, `SegmentedControl`, `TextTabs`). Its `sticky` prop keeps it at the top while
   * the page scrolls (it then sits outside the header, above the body); ignored with a `toolbar`, an `intro` or `fixed`.
   */
  tabs?: React.ReactNode;
  /** Optional lead intro under the title or tabs (28px below). */
  intro?: React.ReactNode;
  /** Optional sticky toolbar / filter row (`StickyContextBar`, `SubpageToolbar`); content sits 16px below it. */
  toolbar?: React.ReactNode;
  /** Page blocks (spaced 32px apart; in `fixed` mode, fills the remaining height). */
  children: React.ReactNode;
  /** Optional page footer (`Pagination`, `FormActions`). */
  footer?: React.ReactNode;
  /** Placement and classes of the page. Never a width: a page does not narrow itself (narrow a form column inside it). */
  className?: string;
}) {
  const subNavRef = useRef<HTMLDivElement>(null);
  // any subNav: one from a server page is a lazy reference here, not yet a <SubNav>
  const columnRef = useRef<HTMLDivElement>(null);
  useLiveMark(columnRef);
  const t = useSemiLocale();
  // by its props, not its type: a <SubNav> written in a server page arrives as a lazy reference with the same props
  const isSubNav = layout === "two-column" && React.isValidElement<React.ComponentProps<typeof SubNav>>(subNav) && Array.isArray(subNav.props.sections) && typeof subNav.props.activeId === "string";
  const pathname = usePathname();
  // the rail (B5): every SubNav collapses; `hideSubNav` only tunes it. One remembered choice per page: the folder its route items share
  const railOpts: PaneHideOptions = typeof hideSubNav === "object" ? hideSubNav : {};
  const railKey = railOpts.storageKey ?? (isSubNav ? subNavKey(subNav as React.ReactElement<React.ComponentProps<typeof SubNav>>, pathname ?? "") : undefined);
  const pane = usePaneHide("subnav", isSubNav && hideSubNav !== false ? { ...railOpts, storageKey: railKey } : undefined, subNavRef);
  const shellAppearance = Boolean(useContext(AppearanceContext));
  const appearanceOn = isSubNav && shellAppearance;
  useHostAppearance(appearanceOn);
  const screens = useSubScreens(columnRef, isSubNav ? (subNav as React.ReactElement<React.ComponentProps<typeof SubNav>>) : null, appearanceOn);
  // the rail is an attribute of the column, so CSS alone draws it: set before paint by `railScript` (server HTML) and here (a client render, a change)
  useLayoutEffect(() => {
    const column = columnRef.current;
    if (!column) return;
    if (!pane.enabled) column.removeAttribute("data-subnav-rail");
    else if (pane.ready) column.toggleAttribute("data-subnav-rail", pane.hidden);
  });
  // big TextTabs are the page title: no PageTitle beside them, the page's actions sit on the tab row
  const headTabs = React.isValidElement<React.ComponentProps<typeof TextTabs>>(tabs) && tabs.type === TextTabs && tabs.props.heading !== false ? tabs : null;
  const items = screens.subNav?.props.sections.flatMap((s) => s.items) ?? [];
  const activeItem = items.find((i) => i.id === screens.subNav?.props.activeId);
  // one content panel beside the SubNav (C-184): from md it has its own title row, with the active item's actions
  const mainRef = useRef<HTMLDivElement>(null);
  const splitContent = useSplitContent(mainRef, isSubNav && !split);
  const panel = isSubNav && !split && !splitContent;
  const inPanel = useWideShell() && panel;
  // the sub view's own list search sits on that row too (C-188); a search of the page's own (`toolbar`) is outside it
  const panelSearch = usePanelSearch(panel, activeItem?.id);
  // else the active item's own actions follow the page's in the title row (a phone's is the "‹ + name" row). The same
  // nodes for every item of a page that has any, so the title is not mounted anew on a switch; a phone's list screen
  // hides them. Under "Giao diện" no item is the chosen one (the route header's copy is outside the class that hides it)
  const titleItemActions = inPanel || screens.appearance ? null : activeItem?.actions;
  const headActions =
    items.some((i) => i.actions) && (titleItemActions || actions || (title !== undefined && title !== null && title !== false)) ? (
      <>
        {actions}
        {titleItemActions ? (
          <div key={activeItem!.id} data-item-screen-actions="" className="contents max-md:in-data-[sub-screen=list]:hidden in-data-[sub-appearance]:hidden">
            {titleItemActions}
          </div>
        ) : null}
      </>
    ) : (
      actions
    );
  const rowActions = headTabs ? null : headActions;
  const hasTitle = !headTabs && title !== undefined && title !== null && title !== false;
  // the toggle of the rail is in the SubNav's card (SubNavRailContext below), never in the title row
  const titleEnd = headTabs ? undefined : rowActions;
  const tabsEnd = !headTabs ? undefined : layout === "two-column" ? headActions : actions;
  const hasTabs = tabs !== undefined && tabs !== null && tabs !== false;
  const hasIntro = intro !== undefined && intro !== null && intro !== false;
  const hasToolbar = toolbar !== undefined && toolbar !== null && toolbar !== false;
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  // a sticky tab bar leaves the header (a sticky element sticks only inside its parent) and sticks above the body; one
  // sticky layer at a time: not with a toolbar (StickyContextBar), not over an intro, not on a fixed page
  const stickyAsked = React.isValidElement<{ sticky?: boolean }>(tabs) && Boolean(tabs.props.sticky);
  const liftTabs = stickyAsked && !hasToolbar && !hasIntro && !fixed;
  // a wide layout under AppShell's route header: the title and the page's actions are drawn there (shellTitle.tsx), not in the card
  const titleBridge = useContext(ShellTitleContext);
  const wide = useWideShell();
  const headerUp = Boolean(titleBridge?.titleEl && wide);
  // a page with a parent keeps its title in the card, large (E9): the title row stays where it is below md; PageTitle draws the header's side of it
  const contentTitle = headerUp && Boolean(titleBridge?.parent) && hasTitle && title !== "";
  const titleUp = headerUp && !contentTitle;
  const titleRow = hasTitle || Boolean(titleEnd);
  const hasHeader = (titleRow && !titleUp) || (hasTabs && !liftTabs) || hasIntro;
  // what the page shows of its own path (the SubNav's active item, the active tab): the route header's trail leaves those levels out (E8)
  const shownLabels = [activeItem?.label, activeTabLabel(tabs)].filter((l): l is string => typeof l === "string" && l !== "");
  const shownKey = shownLabels.join("\u0000");
  const claimShown = titleBridge?.claimShown;
  useEffect(() => (headerUp && claimShown ? claimShown(shownKey ? shownKey.split("\u0000") : []) : undefined), [headerUp, claimShown, shownKey]);
  const resolvedVariant = layout === "reading" ? titleVariant : "work";

  const large = { largeTitle: largeTitle && !fixed, barTitle };

  const tabsNode = stickyAsked
    ? React.cloneElement(tabs as React.ReactElement<{ sticky?: boolean; actions?: React.ReactNode }>, { sticky: false, ...(tabsEnd ? { actions: tabsEnd } : {}) })
    : headTabs && tabsEnd
      ? React.cloneElement(headTabs, { actions: tabsEnd })
      : tabs;

  // a phone's item screen (two-column): its title row is ‹ + the item's name, not the page title (subTitle.tsx)
  const sub = screens.appearance ? { label: t.appearance, back: screens.back } : activeItem ? { label: activeItem.label, back: screens.back } : null;
  // the title row draws it; a page without one (or with big tabs as its title) gets a row of its own
  const subInTitle = Boolean(hasTitle || titleEnd);
  // under AppShell's tab bar the thin bar of a scrolled title keeps the way back
  const shellStore = useContext(ShellPhoneContext)?.store;
  const barBack = screens.screen === "item" ? (screens.appearance ? t.appearance : activeItem?.label) : undefined;
  useEffect(() => {
    if (barBack !== undefined) return shellStore?.setItem({ label: barBack, back: screens.back });
  }, [shellStore, barBack, screens.back]);

  // the dropdown trigger: in the route header while the page has no room for the card (B6), else above the content as before
  const noRoom = useSubNavNoRoom(subNavRef, columnRef, headerUp && Boolean(screens.subNav), pathname ?? "");
  const inHeader = headerUp && noRoom && titleBridge?.subNavEl ? titleBridge.subNavEl : null;
  const claimSubNav = titleBridge?.claimSubNav;
  useEffect(() => (inHeader && claimSubNav ? claimSubNav() : undefined), [inHeader, claimSubNav]);
  const sheet = screens.subNav && !headerUp ? <SubNavSheet key="subnav" subNav={screens.subNav} className={hasHeader ? undefined : "mb-4"} /> : null;
  const headerSheet = screens.subNav && inHeader ? createPortal(<SubNavSheet key="subnav" subNav={screens.subNav} inHeader onGone={pane.focusToggle} />, inHeader) : null;
  const tabsInHeader = hasTabs && !liftTabs ? <div className="min-w-0 *:!mb-0">{tabsNode}</div> : null;

  const titleNode = subInTitle && (
    <SubTitleContext.Provider value={sub}>
      <PageTitle title={title ?? ""} state={state} actions={titleEnd} variant={resolvedVariant} {...large} inHeader className="!mb-0" />
    </SubTitleContext.Provider>
  );
  const headerNode = hasHeader ? (
    <header data-page-header="" className={cn("shrink-0 flex flex-col gap-7 min-w-0", hasToolbar || liftTabs ? "mb-7" : fixed ? "mb-4" : "mb-8")}>
      {!titleUp && titleNode}
      {headTabs && tabsInHeader}
      {sheet}
      {!headTabs && tabsInHeader}
      {hasIntro && <div data-page-intro="" className="text-lead text-muted max-w-3xl">{intro}</div>}
    </header>
  ) : null;

  const bodyNode = fixed ? (
    <div data-page-body="" className="flex-1 min-h-0 min-w-0 flex flex-col">
      {children}
    </div>
  ) : (
    <div data-page-body="" className="flex flex-col gap-8 min-w-0">
      {children}
    </div>
  );

  const footerNode = hasFooter && <div data-page-footer="" className={cn("shrink-0 min-w-0", !fixed && "mt-8")}>{footer}</div>;
  // StickyContextBar / FormActions must stay direct children of a tall column so CSS position: sticky spans the page.
  const liftedTabs = liftTabs && <StickyStrip className="mb-6 min-w-0 *:!mb-0">{tabsNode}</StickyStrip>;
  const above = (
    <>
      {titleUp && titleNode}
      {headerNode}
      <ShellAccountRow where="page" />
      {liftedTabs}
      {toolbar}
    </>
  );

  // a SubNav item or a phone screen that replaces the page's content is a new page (its own route is the pathname)
  const wrap = (node: React.ReactElement) =>
    enter ? (
      <PageEnterAuto routeKey={typeof enter === "string" ? enter : undefined} path={pathname ?? ""}>
        {layout === "two-column" && (
          <>
            <PageEnterTurn id={screens.subNav ? String(screens.subNav.props.activeId ?? "") : null} skip={pushPlays} />
            <PageEnterTurn id={screens.screen} skip={pushPlays} />
          </>
        )}
        {node}
      </PageEnterAuto>
    ) : (
      node
    );

  if (layout === "two-column") {
    const subNavEnhanced = screens.subNav
      ? React.cloneElement(screens.subNav, {
          className: cn(
            "md:flex-1",
            // a phone's list screen on a fixed page scrolls in the SubNav
            fixed && "min-h-0 overflow-y-auto overscroll-contain",
            screens.subNav.props.className,
          ),
        })
      : subNav;
    // the card's toggle (E1): visually hidden, for the keyboard and screen readers; only beside the content (from md, the card shown)
    const railToggle = pane.enabled ? <PaneToggle kind="subnav" pane={pane} className="max-md:hidden" /> : null;
    return wrap(
      // the shell container every page sits in, the header above both columns: the title is where every page's is
      <SubScreenContext.Provider value={screens.screen}>
      <AppearanceOpenContext.Provider value={screens.appearance}>
        {/* a phone's item screen: a stuck search or tab row takes its ‹, to the list */}
        <StickyBackContext.Provider value={sub && screens.screen === "item" ? sub : null}>
        <div
          data-semi="Page"
          data-page-layout="two-column"
          data-motion-off={enter === false ? "" : undefined}
          data-page-column=""
          data-page-fixed={fixed ? "" : undefined}
          data-page-live=""
          // the rail: the option's start state for a page with no script; a remembered choice replaces it before paint (railScript)
          data-subnav-rail={pane.enabled && railOpts.defaultHidden ? "" : undefined}
          ref={columnRef}
          // data-sub-screen is set by its first child, an inline script, before React hydrates
          suppressHydrationWarning={isSubNav || undefined}
          className={cn(
            "@container",
            isSubNav && "group/page @container/page",
            SHELL_CONTAINER,
            "[&>[role=search]]:max-sm:-mx-4 [&>[role=search]]:max-sm:px-4",
            fixed && "h-full min-h-0 overflow-hidden",
            className,
          )}
        >
          {screens.script && <InlineScript code={screens.script} />}
          {pane.enabled && railKey && <InlineScript code={railScript(railKey, Boolean(railOpts.defaultHidden))} />}
          {headerSheet}
          {!hasHeader && sheet}
          {titleUp && titleNode}
          {headerNode}
          <ShellAccountRow where="page" list={Boolean(screens.subNav)} />
          {sub && !subInTitle && <SubHeading {...sub} largeTitle={large.largeTitle} className="shrink-0 mb-4" />}
          {liftedTabs}
          {toolbar}
          <div data-page-columns="" className={cn("flex-1 min-w-0 flex flex-col md:flex-row gap-4", fixed && "min-h-0")}>
            {subNav && (
              <div
                data-page-subnav=""
                ref={pane.ref}
                id={pane.id}
                className={cn(
                  "shrink-0 w-full md:w-60 flex flex-col",
                  // under a stuck bar, never behind it; sticky tabs are the one sticky layer
                  fixed ? cn("md:min-h-0", isSubNav && "max-md:min-h-0 max-md:shrink") : cn("md:self-start", !liftTabs && "md:sticky md:top-[calc(var(--semi-sticky-head,var(--semi-bar-top,0px))+var(--spacing)*4)]"),
                  isSubNav && cn(SUBNAV_COLLAPSE.hide, "max-md:in-data-[sub-screen=item]:hidden"),
                  // the rail (B5): from md the column is as wide as the main nav's rail, the card inside it is not hidden
                  pane.enabled && "md:in-data-[subnav-rail]:w-16",
                )}
              >
                <SubNavRailContext.Provider value={pane.enabled ? { collapsed: pane.hidden, toggle: railToggle, flip: pane.toggle } : null}>
                  {subNavEnhanced}
                </SubNavRailContext.Provider>
              </div>
            )}
            <div
              data-page-main=""
              data-panel-column={panel && !activeItem?.wide ? "" : undefined}
              ref={mainRef}
              className={cn("@container flex-1 min-w-0 flex flex-col", panel && !activeItem?.wide && PANEL_COLUMN, fixed && "min-h-0", isSubNav && "max-md:in-data-[sub-screen=list]:hidden in-data-[sub-appearance]:hidden")}
            >
              {panel && activeItem && (
                <PanelTitle label={activeItem.label} search={panelSearch}>
                  {inPanel && activeItem.actions ? <React.Fragment key={activeItem.id}>{activeItem.actions}</React.Fragment> : null}
                </PanelTitle>
              )}
              <CoveredContext.Provider value={screens.appearance}>
                <PanelSearchContext.Provider value={screens.subNav ? panelSearch : null}>
                  {bodyNode}
                  {footerNode}
                </PanelSearchContext.Provider>
              </CoveredContext.Provider>
            </div>
            {/* "Giao diện": the pane of an item the shell adds to the page's own (shown by `data-sub-appearance`, on every device) */}
            {appearanceOn && <AppearancePane className={cn("hidden in-data-[sub-appearance]:flex flex-1", PANEL_COLUMN)} />}
          </div>
        </div>
        </StickyBackContext.Provider>
      </AppearanceOpenContext.Provider>
      </SubScreenContext.Provider>,
    );
  }

  return wrap(
    <div
      data-semi="Page"
      data-page-layout={layout}
      data-motion-off={enter === false ? "" : undefined}
      data-page-fixed={fixed ? "" : undefined}
      data-page-live=""
      ref={columnRef}
      className={cn("@container", SHELL_CONTAINER, fixed && "h-full min-h-0", className)}
    >
      {above}
      {bodyNode}
      {footerNode}
    </div>,
  );
}
