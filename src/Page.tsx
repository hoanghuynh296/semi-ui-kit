"use client";

// 1.0 page layouts, sub-nav card and vertical rhythm (#149, docs/DESIGN_SYSTEM.md §4a):
// - every layout sits in the shell container (`SHELL_CONTAINER`: centred, max 1440px, sides 16 / 24 / 64px, top 16 / 24px),
//   its content left aligned: a page title is at the same place on every page. A page never narrows itself.
// - `layout="work"` (default): the container, card padding and nothing else.
// - `layout="reading"`: the same, for article pages: opts into the display title (`titleVariant`).
// - `layout="two-column"`: the same container and header; under them a 240px (`md:w-60`) sub-nav card beside the content
//   (16px gap), so the title is where every page's is. Below `md` the SubNav is the page's list screen (C-102).
// - Vertical rhythm owned by the layout: 16 / 24px from the card top to the header block, 28px from the title or tabs to
//   the intro (or to the toolbar), 32px between blocks, 16px from a section heading to its content (`PageSection`),
//   8px inside grids and cards (`PageGrid`).
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { TextTabs } from "./TextTabs";
import Link from "next/link";
import { Drawer } from "./Drawer";
import { Icon, type IconName, type TileTone } from "./Icon";
import { Tooltip } from "./Overlay";
import { PageEnterAuto, PageEnterTurn } from "./pageEnterCore";
import { beginScreenPush, pushPlays } from "./pushScreen";
import { PageTitle } from "./PageTitle";
import { ShellTitleContext, useWideShell } from "./shellTitle";
import type { RecordState } from "./Badge";
import { AppearanceContext, AppearanceOpenContext, AppearancePickContext, AppearancePane, AppearanceRow, ShellAccountRow, ShellPhoneContext, useHostAppearance } from "./shellPhone";
import { SubHeading, SubTitleContext } from "./subTitle";
import { InlineScript } from "./inlineScript";
import { useSemiLocale } from "./locale";
import { PaneToggle, usePaneHide } from "./paneHide";
import type { PaneHideOptions } from "./paneHideOptions";
import { cn, FOCUS_RING, HIT_AREA } from "../styles/utils";
import { BADGE_SURFACE, SHELL_CONTAINER } from "../styles/surfaces";
import { scrollFade } from "./scrollFade";
import { useSlideMark } from "./slideMark";
import { useCollapsingHeader } from "./collapsingHeader";
import { StickyBackContext, StickyStrip } from "./stickyRow";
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
   * The actions of this item's own ("Mời người" of a team), for `Page layout="two-column"`: at the end of the title row,
   * after the page's `actions`, while this item is the active one, and never on a phone's list screen. No `section ===`
   * test in the page's `actions` and no `useSubScreen()` for them. The row draws them, `SubNav` does not.
   */
  actions?: React.ReactNode;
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

/**
 * The 240px sub-navigation card of a `two-column` page (`Page layout="two-column" subNav={<SubNav … />}`):
 * a `bg-card` card, padding 16 / 8, sections separated by a 1px `bg-raised` line, group labels in `text-nav-label` (10 / 500 uppercase
 * faint, row h32, optional 16px icon actions on the right), and items (h32, `rounded-control`, padding 4 / 16,
 * `text-control` 12 / 500, 16px icon, 2px apart; inactive `text-muted`, hover `bg-item-hover`, active
 * `bg-item-selected text-strong`).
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
  // the selected item's one mark slides from the old item to the new one (slideMark.tsx); the card is its host
  const selMark = useSlideMark({ shape: "rounded-control" });
  const asideRef = useCallback((el: HTMLElement | null) => {
    selMark.ref.current = el;
    scrollFade(el);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // one column for icons and marks: 24px for every item once one has a mark
  const marks = sections.some((s) => s.items.some((i) => i.leading));
  const itemBase = cn(
    "w-full h-control semi-touch:min-h-(--semi-touch-target) py-1 px-4 rounded-control flex items-center gap-2 text-control font-medium whitespace-nowrap transition-nav cursor-pointer",
    FOCUS_RING,
  );
  return (
    <aside ref={asideRef} data-semi="SubNav"
      aria-label={label ?? t.subNav}
      data-subnav=""
      {...selMark.hostProps}
      className={cn("relative isolate w-full bg-card border-card rounded-card shadow-card py-card px-2 flex flex-col", className)}
    >
      {selMark.mark}
      {header && <div data-subnav-header="" className="shrink-0 mb-4">{header}</div>}
      {sections.map((section, idx) => {
        if (!section.items.length && !section.label) return null;
        return (
          <React.Fragment key={section.label ?? idx}>
            {idx > 0 && <div aria-hidden data-subnav-divider="" className="my-3 mx-1.5 h-px bg-raised shrink-0" />}
            {section.label && (
              <div data-subnav-label="" className="h-control px-4 py-1.5 flex items-center justify-between gap-2 select-none shrink-0">
                <span className="text-nav-label truncate semi-marks">{section.label}</span>
                {section.actions && (
                  <span className="semi-touch-actions flex items-center gap-1 shrink-0 text-muted">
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
                const inner = (
                  <>
                    {marks ? (
                      <span data-subnav-leading="" className="w-6 shrink-0 flex items-center justify-center">
                        {item.leading ?? icon}
                      </span>
                    ) : (
                      icon
                    )}
                    <span className="flex-1 min-w-0 truncate semi-marks text-left">{item.label}</span>
                    {item.meta !== undefined && <span className="shrink-0 text-chrome tabular-nums text-muted">{item.meta}</span>}
                    {/* a row that opens a screen: only on a phone's list screen (Page two-column) */}
                    <Icon name="chevron" size="sm" className="icon-unset-4 shrink-0 text-muted hidden max-md:in-data-[sub-screen=list]:block" />
                  </>
                );
                if (item.href) {
                  return (
                    <Link
                      key={item.id}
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
                  );
                }
                return (
                  <button
                    key={item.id}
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
                );
              })}
            </nav>
          </React.Fragment>
        );
      })}
      {/* Settings: "Giao diện" is the last item (shellPhone.tsx) on every device; its screen is `?sub=appearance` */}
      {appearance && (
        <div data-subnav-appearance="">
          <div aria-hidden data-subnav-divider="" className="my-3 mx-1.5 h-px bg-raised" />
          <AppearanceRow />
        </div>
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
// listWidth sm / md / lg, ListReader.tsx), the SubNav card hides and a trigger under the title opens it in a sheet. Container query on the page + :has() on the layout's data-list-width: pure CSS, so
// the server HTML is exact. Literal classes for Tailwind.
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

/** The SubNav in a sheet, behind a select-like trigger naming the active item (#196), under the page title. */
function SubNavSheet({ subNav, className: place }: { subNav: React.ReactElement<React.ComponentProps<typeof SubNav>>; className?: string }) {
  const t = useSemiLocale();
  const [open, setOpen] = useState(false);
  const { sections, activeId, label, className } = subNav.props;
  const navLabel = label ?? t.subNav;
  const appearanceOpen = useContext(AppearanceOpenContext);
  const active = sections.flatMap((s) => s.items).find((item) => item.id === activeId);
  const activeLabel = appearanceOpen ? t.appearance : active?.label;
  return (
    <div data-page-subnav-trigger="" className={cn("hidden shrink-0 min-w-0", SUBNAV_COLLAPSE.show, place)}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "h-control max-w-full min-w-0 px-3 rounded-control bg-tint hover:bg-tint-hover active:bg-tint-hover text-strong text-control font-medium flex items-center gap-2 transition-hover cursor-pointer",
          FOCUS_RING,
        )}
      >
        {appearanceOpen ? <Icon name="palette" size="md-control" className="shrink-0" /> : active?.icon && <Icon name={active.icon} size="md-control" className="shrink-0" />}
        <span className="sr-only">{navLabel}: </span>
        <span className="truncate semi-marks">{activeLabel ?? navLabel}</span>
        <Icon name="chevronDown" size="sm" className="icon-unset-4 shrink-0 text-muted" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title={navLabel} side="left" className="sm:max-w-xs">
        {/* choosing an item closes the sheet after the item's own handler (onSelect, or the item's onClick) ran */}
        <AppearancePickContext.Provider value={() => setOpen(false)}>
          {React.cloneElement(subNav, {
            className: cn(className, "!p-0 !bg-transparent"),
            sections: sections.map((s) => ({
              ...s,
              items: s.items.map((item) =>
                item.onClick ? { ...item, onClick: () => (item.onClick?.(), setOpen(false)) } : item,
              ),
            })),
            onSelect: (id: string) => {
              subNav.props.onSelect?.(id);
              setOpen(false);
            },
          })}
        </AppearancePickContext.Provider>
      </Drawer>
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
 *   `ListReaderLayout` that needs the room, it is a trigger under the title that opens it in a sheet. A custom `subNav`
 *   stacks above the content instead.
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
  collapseHeader = false,
  enter = true,
  subNav,
  hideSubNav,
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
   * pinned list) scroll independently. Works inside `<AppShell page="fixed">` or a shared `<AppShell>`.
   */
  fixed?: boolean;
  /**
   * Fixed pages only: a workspace of panels that scroll alone (e.g. `ListReaderLayout`). Everything above the body
   * (title row, sub-nav trigger, intro, toolbar) collapses when a person scrolls a panel down (wheel, touch, scroll keys,
   * scrollbar; a scroll the app starts, such as `scrollIntoView` on a selected row, never does) and the panels grow into the
   * freed height. It opens again on a new upward gesture (wheel, touch, ↑ / PageUp / Home; momentum that just arrived at the
   * top does not open it) from a panel at its top or from anywhere no panel scrolls, by Shift+Tab from the first control of the
   * body, and by itself when no panel scrolls any more (content fits). Hidden, it is `inert`. Without a scrolling panel nothing
   * collapses.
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
   * the page, it turns into a sheet trigger under the title while list + reader + SubNav do not fit (920 / 984 / 1032px
   * of page content for `listWidth` sm / md / lg, #196).
   */
  subNav?: React.ReactNode;
  /**
   * Lets people hide the `subNav` of a two-column page while it sits beside the content (1.5.0+): a toggle on the title
   * row, before the actions (in a row of its own without a title), and Alt / ⌥ + `[`. The title never moves. On a phone's screens or as a sheet trigger
   * nothing changes. Pass options to start hidden, to remember the choice or to turn the shortcut off.
   * @default false
   */
  hideSubNav?: boolean | PaneHideOptions;
  /**
   * Page heading: a string / node rendered via `PageTitle` (18/400 UI sans by default), or leave out when `tabs` is big `TextTabs`.
   * Under `AppShell` from `md` it is drawn in the route header (one line, an ellipsis when long; the header's trail then shows only the
   * parents), not in the card; a phone keeps the title row.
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
   * Actions of one item of a two-column page's `SubNav` go on that item (`SubNavItem.actions`).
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
  const collapses = fixed && collapseHeader;
  const t = useSemiLocale();
  useCollapsingHeader(columnRef, collapses);
  const pane = usePaneHide("subnav", layout === "two-column" && subNav ? hideSubNav : undefined, subNavRef);
  // by its props, not its type: a <SubNav> written in a server page arrives as a lazy reference with the same props
  const isSubNav = layout === "two-column" && React.isValidElement<React.ComponentProps<typeof SubNav>>(subNav) && Array.isArray(subNav.props.sections) && typeof subNav.props.activeId === "string";
  const pathname = usePathname();
  const shellAppearance = Boolean(useContext(AppearanceContext));
  const appearanceOn = isSubNav && shellAppearance;
  useHostAppearance(appearanceOn);
  const screens = useSubScreens(columnRef, isSubNav ? (subNav as React.ReactElement<React.ComponentProps<typeof SubNav>>) : null, appearanceOn);
  // big TextTabs are the page title: no PageTitle beside them, the page's actions sit on the tab row
  const headTabs = React.isValidElement<React.ComponentProps<typeof TextTabs>>(tabs) && tabs.type === TextTabs && tabs.props.heading !== false ? tabs : null;
  const items = screens.subNav?.props.sections.flatMap((s) => s.items) ?? [];
  const activeItem = items.find((i) => i.id === screens.subNav?.props.activeId);
  // the active item's own actions follow the page's. The same nodes for every item of a page that has any, so the title
  // is not mounted anew on a switch; a phone's list screen hides them
  const headActions =
    items.some((i) => i.actions) && (activeItem?.actions || actions || (title !== undefined && title !== null && title !== false)) ? (
      <>
        {actions}
        {activeItem?.actions ? (
          <div key={activeItem.id} data-item-screen-actions="" className="contents max-md:in-data-[sub-screen=list]:hidden in-data-[sub-appearance]:hidden">
            {activeItem.actions}
          </div>
        ) : null}
      </>
    ) : (
      actions
    );
  const rowActions = headTabs ? null : headActions;
  const hasTitle = !headTabs && title !== undefined && title !== null && title !== false;
  // only while the SubNav sits beside the content: not stacked (below md), not the sheet trigger (#196)
  const paneToggle = pane.enabled ? <PaneToggle kind="subnav" pane={pane} className={cn("hidden md:flex shrink-0", SUBNAV_COLLAPSE.hide)} /> : null;
  // it ends the title row (or the big tabs' row), before the actions: the title and it never move when the SubNav hides
  // two-column: always the same two places, so the actions are not mounted again when `hideSubNav` turns on or off
  const rowEnd = (node: React.ReactNode) => (paneToggle || node ? <>{paneToggle || null}{node}</> : undefined);
  // no title row to end: the toggle has a small row of its own
  const looseToggle = paneToggle && !hasTitle && !rowActions && !headTabs;
  const titleEnd = headTabs || looseToggle ? undefined : layout === "two-column" ? rowEnd(rowActions) : rowActions;
  const tabsEnd = !headTabs ? undefined : layout === "two-column" ? rowEnd(headActions) : actions;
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
  const titleUp = Boolean(titleBridge?.titleEl && wide);
  const titleRow = hasTitle || Boolean(titleEnd);
  const hasHeader = (titleRow && !titleUp) || (hasTabs && !liftTabs) || hasIntro;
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

  const sheet = screens.subNav ? <SubNavSheet key="subnav" subNav={screens.subNav} className={hasHeader ? undefined : "mb-4"} /> : null;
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

  // hidden until the header collapses (the hook shows it): the way back for a keyboard or screen reader user
  const reveal = collapses && hasHeader && (
    <button
      type="button"
      data-page-reveal=""
      hidden
      aria-expanded="false"
      className={cn("sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-sticky focus:h-control focus:px-3 rounded-control bg-card text-strong text-control font-medium focus:shadow-float cursor-pointer", FOCUS_RING)}
    >
      {t.showHeader}
    </button>
  );
  const bodyNode = fixed ? (
    <div data-page-body="" className="flex-1 min-h-0 min-w-0 flex flex-col">
      {layout !== "two-column" && reveal}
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
          {!hasHeader && sheet}
          {looseToggle ? <div data-page-toggle="" className={cn("hidden md:flex shrink-0 mb-4", SUBNAV_COLLAPSE.hide)}>{paneToggle}</div> : null}
          {titleUp && titleNode}
          {headerNode}
          <ShellAccountRow where="page" list={Boolean(screens.subNav)} />
          {sub && !subInTitle && <SubHeading {...sub} largeTitle={large.largeTitle} className="shrink-0 mb-4" />}
          {liftedTabs}
          {toolbar}
          <div data-page-columns="" className={cn("flex-1 min-w-0 flex flex-col md:flex-row gap-4", fixed && "min-h-0")}>
            {reveal}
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
                  pane.hidden && "md:hidden",
                )}
              >
                {subNavEnhanced}
              </div>
            )}
            <div data-page-main="" className={cn("@container flex-1 min-w-0 flex flex-col", fixed && "min-h-0", isSubNav && "max-md:in-data-[sub-screen=list]:hidden in-data-[sub-appearance]:hidden")}>
              {bodyNode}
              {footerNode}
            </div>
            {/* "Giao diện": the pane of an item the shell adds to the page's own (shown by `data-sub-appearance`, on every device) */}
            {appearanceOn && <AppearancePane className="hidden in-data-[sub-appearance]:flex flex-1" />}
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
      ref={columnRef}
      className={cn("@container", SHELL_CONTAINER, fixed && "h-full min-h-0", className)}
    >
      {above}
      {bodyNode}
      {footerNode}
    </div>,
  );
}
