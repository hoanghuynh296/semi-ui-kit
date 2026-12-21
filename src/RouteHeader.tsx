"use client";

// The row on top of AppShell's content column (#144, docs/DESIGN_SYSTEM.md §4): the breadcrumb (and the page's title) on the left, an
// optional middle, the page's actions and, on a page with one list, its search (an icon that opens it, round 114d F1) on the right. In AppShell the app-wide `actions` and `account` are drawn in the strip at the
// bottom of the nav from md (their nodes are moved there, navStrip.tsx), and stay in this row below md with the drawer; on the
// pages of the account area the signed-in user is also at this row's right end (headerAccount.tsx, C-185). AppShell
// renders it from its `header` prop; it is exported for a frame that composes its own column, where they stay in the row.
import React, { createContext, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LetterAvatar } from "./Feedback";
import { Menu, Tooltip, type MenuItem } from "./Overlay";
import { Popover } from "./Popover";
import { Button } from "./Button";
import { ShellTitleContext, type ShellTitleBridge } from "./shellTitle";
import { BarTitle, useHasStickyRow, useLargeTitleBar, type LargeTitleState } from "./largeTitle";
import { StateMark } from "./recordState";
import { useSemiLocale } from "./locale";
import { ShellHeaderContext } from "./shellPhone";
import { useHeaderLeaves } from "./stickyRow";
import { AccountPlaceContext, useAccountMenu } from "./accountMenu";
import { HeaderAccount, HeaderAccountContext } from "./headerAccount";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";

/** One crumb of the route header. Every crumb is muted; the last is the current page and needs no `href`. */
export interface RouteCrumb {
  label: string;
  href?: string;
  icon?: IconName;
}

/** Who is signed in, for the account avatar menu. */
/** One choice of the app's own on how it looks or reads (language, density…), beside the theme. */
export interface AccountPreference {
  /** The group's name: "Ngôn ngữ". */
  label: string;
  /** The chosen option. */
  value: string;
  options: { value: string; label: string; icon?: IconName }[];
  onChange: (value: string) => void;
}

export interface ShellAccount {
  /** The person's name: the avatar shows its first letter, the menu header shows it whole. */
  name: string;
  /** One line under the name in the menu header: a role or an email. */
  detail?: string;
  /** A photo in place of the letter. */
  avatarSrc?: string;
  /**
   * The app's own items (Hồ sơ, Cài đặt…), before sign-out. On a phone with the tab bar the menu is
   * the row on top of Settings: there an item whose `href` is in Settings is left out (the list under the row has it).
   */
  items?: MenuItem[];
  /** Adds the last item, "Đăng xuất" (locale `signOut`), after a divider. */
  onSignOut?: () => void;
  /**
   * Light / Dark / System as radio items at the top (default true), from Semi's `ThemeProvider`. `false`: no theme
   * choices and no theme read, so the menu also works without a ThemeProvider: an app that pins one theme, or owns its
   * theme (a cookie the server reads, next-themes) and puts its own radio items (`radio`, `checked`) in `items`.
   * `true` without a ThemeProvider shows no choices and warns in development.
   *
   * Inside `AppShell` the theme and `preferences` are not in the avatar menu or the account row on any device: they are "Giao diện"
   * (locale `appearance`), an item of Settings with the screen of a sibling item (`?sub=appearance`; with no Settings nav item,
   * one "Giao diện" menu item opens it in a dialog).
   */
  theme?: boolean;
  /**
   * The app's own choices on how it looks or reads (language…): radio groups on the "Giao diện" screen of Settings (inside
   * `AppShell`); a standalone `AccountMenu` lists them after the theme in its menu.
   */
  preferences?: AccountPreference[];
}

// ─── What the trail shows ───────────────────────────────────────────────────────────────────────────────────────

/**
 * The levels the route header draws (E8): a crumb that reads the same as the next one is one level (a group named like its
 * only item), and a sub-level the page already shows elsewhere (`shown`: its SubNav's active item, the active tab) is left
 * out. The first crumb and a last crumb that is the page's own title stay. A record opened in a reader or an overlay is not a
 * crumb at all (`ListReader` does not name it); a real route's record (`useRecordCrumb`) is one.
 */
export function trailOf(crumbs: RouteCrumb[], shown: readonly string[] = [], title?: string): RouteCrumb[] {
  const levels: RouteCrumb[] = [];
  for (const c of crumbs) {
    if (levels.length && levels[levels.length - 1].label === c.label) levels.pop();
    levels.push(c);
  }
  if (!shown.length) return levels;
  return levels.filter((c, i) => i === 0 || !shown.includes(c.label) || (i === levels.length - 1 && c.label === title));
}

// ─── Record crumb ───────────────────────────────────────────────────────────────────────────────────────────────

type RecordCrumbState = { label: string | null; /** The record is a level of the trail (a real route's), not a reader's or an overlay's. Default true. */ crumb?: boolean; set: (label: string | null, crumb?: boolean) => void };
/** The record a detail page shows (internal: AppShell provides it). */
export const RecordCrumbContext = createContext<RecordCrumbState>({ label: null, crumb: true, set: () => undefined });

/**
 * A detail page names its record ("DH-1042") for the route header's trail while it is on screen; the crumb goes away
 * when the page unmounts or the label becomes empty. Call it in the page, inside AppShell. For a record that is a route of
 * its own (`/orders/DH-1042`), not one opened in a reader or an overlay (`?open=`): those are never a crumb (E8).
 */
export function useRecordCrumb(label: string | null | undefined) {
  const { set } = useContext(RecordCrumbContext);
  useEffect(() => {
    set(label || null, true);
    return () => set(null);
  }, [label, set]);
}

/** A record is open in a reader or an overlay (internal: `ListReader`): the shell knows a record is on screen, the trail does not get it. */
export function useRecordOpen(label: string | null | undefined) {
  const { set } = useContext(RecordCrumbContext);
  useEffect(() => {
    set(label || null, false);
    return () => set(null);
  }, [label, set]);
}

// ─── Account menu ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The account avatar menu of the route header: a one-letter avatar (32px) whose Menu has a header (name, role or email),
 * then the theme (Light / Dark / System), the app's items and sign-out.
 */
export function AccountMenu(props: ShellAccount) {
  const menu = useAccountMenu(props);
  const { name, avatarSrc } = props;
  // in the nav strip the menu opens beside it (a rail) or above it (a row), never off the nav's edge
  const place = useContext(AccountPlaceContext);
  return (
    <Menu data-semi="AccountMenu"
      {...menu}
      {...(place ? { align: "left" as const, placement: place === "rail" ? ("right" as const) : ("below" as const) } : {})}
      trigger={
        <Tooltip content={name} side={place === "rail" ? "right" : undefined}>
          <button type="button" aria-label={menu.label} className={cn("semi-icon-btn w-control h-control max-sm:w-11 max-sm:h-11 semi-touch:size-(--semi-touch-target) motion-safe:active:scale-(--motion-press-icon) transition-hover shrink-0 rounded-full flex items-center justify-center cursor-pointer", FOCUS_RING)}>
            <span aria-hidden className="inline-flex">
              <LetterAvatar name={name} src={avatarSrc} size="md" />
            </span>
          </button>
        </Tooltip>
      }
    />
  );
}

// ─── Route header ───────────────────────────────────────────────────────────────────────────────────────────────

export interface RouteHeaderProps {
  /** The trail: group (a link), page, a record that is a route of its own (never one opened in a reader or an overlay), without a level the page shows elsewhere or that repeats its neighbour (E8). Every crumb is muted; the trail never wraps and long crumbs truncate. Below `sm` only the last crumb (the current page) shows. */
  crumbs?: RouteCrumb[];
  /** The left slot's content in place of the trail (`crumbs` is then unused). */
  left?: React.ReactNode;
  /**
   * The centre slot (default empty): a `RouteHeaderBanner`, a search field on a search page. Hidden below `md`; at most
   * 40% of the row, and it gives way first (a banner's text truncates before the trail or the right group shrink). In
   * its own Suspense.
   */
  middle?: React.ReactNode;
  /** The right slot's content in place of `actions` + `account`. Inside AppShell it stays in the row (the strip does not take it). */
  right?: React.ReactNode;
  /** Action icon buttons (32×32, ghost or outline), in the row's right group. Inside AppShell, from md, they are drawn in the nav's strip instead. In its own Suspense. */
  actions?: React.ReactNode;
  /** The account avatar menu: the who-is-signed-in data, or your own element. Inside AppShell, from md, it is the avatar of the nav's strip instead. */
  account?: ShellAccount | React.ReactNode;
  /** Phones: the menu button that opens the nav drawer (shown below `md` when set). */
  onMenu?: () => void;
  menuExpanded?: boolean;
  className?: string;
}

const isAccount = (a: unknown): a is ShellAccount => !!a && typeof a === "object" && !React.isValidElement(a) && typeof (a as ShellAccount).name === "string";

/** The fallback of a slot that suspends (reads search params): keeps the row's height. */
function SlotSkeleton() {
  return <span aria-hidden className="block w-24 h-6 rounded-control shimmer" />;
}

/**
 * `large` (#246): a title that collapses into the bar. The current page's crumb is left out while
 * the title is on screen; its row reaches the slot's end, and the copy shows there once the title has scrolled away. In a slot under 28rem
 * the copy covers the whole trail, which stays in the accessibility tree and comes back on keyboard focus. Opacity only.
 */
function Trail({ crumbs, className, label, hidden, large = null, prefix = false }: { crumbs: RouteCrumb[]; className?: string; label: string; hidden?: boolean; large?: LargeTitleState; prefix?: boolean }) {
  const fade = large && "motion-safe:[transition:opacity_var(--motion-hover)]";
  // the page's title is on screen: the current page's crumb is not repeated above it
  const titled = !!large && !large.collapsed;
  // the title has scrolled away and the bar draws its copy in the crumb's place
  const copied = !!large && large.collapsed && large.bar;
  const body = (
    <ol className={cn("flex flex-nowrap items-center gap-1 min-w-0 text-control font-normal text-muted", large && "group/trail")}>
      {crumbs.map((c, i) => {
        // `prefix`: the page's title follows on the row, so every crumb here is a parent
        const last = !prefix && i === crumbs.length - 1;
        const inner = (
          <>
            {c.icon && <Icon name={c.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
            <span className="truncate semi-marks">{c.label}</span>
          </>
        );
        // phones (below sm): only the current page; the trail above it is a tap on the menu (or the browser's Back) away (#188)
        return (
          <li
            key={i}
            className={cn(
              "flex items-center gap-1 min-w-0",
              last ? "shrink" : "shrink-[4] max-sm:hidden",
              large && (last ? "grow @min-[28rem]/route-left:relative" : fade),
              copied && !last && "@max-[28rem]/route-left:[ol:not(:has(:focus-visible))>&]:opacity-0 @max-[28rem]/route-left:[ol:not(:has(:focus-visible))>&]:pointer-events-none",
            )}
          >
            {c.href && !last ? (
              <Link href={c.href} tabIndex={hidden ? -1 : undefined} className={cn("inline-flex items-center gap-1 min-w-0 semi-touch:min-h-(--semi-touch-target) rounded-chip motion-safe:active:scale-(--motion-press) hover:text-strong transition-hover", FOCUS_RING)}>
                {inner}
              </Link>
            ) : (
              <span
                aria-current={last ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1 min-w-0",
                  last && fade,
                  last && (titled || copied) && "opacity-0",
                  // a phone's screen with no parent: a title that scrolled away stays away (no `largeTitle`, no copy of it)
                  last && !!large && !large.bar && crumbs.length === 1 && "max-md:opacity-0",
                  last && copied && "@max-[28rem]/route-left:group-has-[:focus-visible]/trail:opacity-100",
                )}
              >
                {inner}
              </span>
            )}
            {!last && <Icon name="chevron" size="sm" className={cn("semi-touch:-mx-px shrink-0", fade, !prefix && i === crumbs.length - 2 && titled && "opacity-0")} />}
            {large && last && !hidden && <BarTitle large={large} className="absolute inset-x-0 top-1/2 -translate-y-1/2 @max-[28rem]/route-left:group-has-[:focus-visible]/trail:opacity-0" />}
          </li>
        );
      })}
    </ol>
  );
  // the leaving copy is decoration: out of the a11y tree, not clickable
  if (hidden) {
    return (
      <div aria-hidden className={className}>
        {body}
      </div>
    );
  }
  return (
    <nav aria-label={label} className={className}>
      {body}
    </nav>
  );
}

/**
 * A page with a parent, from md up (E9): the title is in the content, large. The header holds the parents as a small overline, links
 * (`data-route-parent`, the one place an overline is a link), centred in the row; once the title has scrolled under the header it takes a copy of the title (18px, `text-figure`, aria-hidden:
 * the content's `h1` is the one heading) and the parents move up above it, two lines in the row: each moves by half of the other's line, so the
 * pair stays centred. Opacity and transform only, with the hover motion; none under reduced motion. The two lines share one grid cell, so the
 * box is as wide as the longer one and the row does not move. Nothing around them clips: only the text elements truncate.
 */
function ParentTitle({ parents, large, label, grow, className }: { parents: RouteCrumb[]; large: LargeTitleState; label: string; grow: boolean; className?: string }) {
  const bar = !!large && large.collapsed && large.bar;
  const move = "motion-safe:[transition:opacity_var(--motion-hover),transform_var(--motion-hover)]";
  return (
    <div data-route-parent-title="" data-title-state={bar ? "bar" : "rest"} className={cn("grid min-w-0 items-center", grow ? "flex-1" : "flex-[0_1_auto]", className)}>
      <nav aria-label={label} className={cn("[grid-area:1/1] min-w-0", move, bar && "-translate-y-[calc(var(--text-figure)*var(--text-figure--line-height)/2)]")}>
        <ol data-route-parent="" className="flex flex-nowrap items-center gap-1 min-w-0 text-overline text-muted">
          {parents.map((c, i) => (
            <li key={i} className="flex items-center gap-1 min-w-0 shrink-[4] last:shrink">
              {c.href ? (
                <Link data-route-parent-link="" href={c.href} className={cn("inline-flex items-center gap-1 min-w-0 py-1.5 -my-1.5 rounded-chip hover:text-strong transition-hover", FOCUS_RING)}>
                  <span className="truncate semi-marks">{c.label}</span>
                </Link>
              ) : (
                <span className="truncate semi-marks">{c.label}</span>
              )}
              {i < parents.length - 1 && <Icon name="chevron" size="sm" className="shrink-0" />}
            </li>
          ))}
        </ol>
      </nav>
      {large && (
        <span aria-hidden data-bar-title="" className={cn("[grid-area:1/1] flex items-center min-w-0 translate-y-[calc(var(--text-overline)*var(--text-overline--line-height)/2)] font-sans text-figure font-medium text-strong pointer-events-none", move, bar ? "opacity-100" : "opacity-0")}>
          <span className="min-w-0 truncate semi-marks pb-(--semi-marks) -mb-(--semi-marks)">{large.text}</span>
          {large.state && <StateMark state={large.state} size="sm" className="ml-1.5" />}
        </span>
      )}
    </div>
  );
}

/**
 * The route header: h60 from `lg` (56 below), padding 0 16px (the content's inset, also on phones, #188), the column's
 * full width; below `sm` the trail shows only the current page. Three slot containers, always rendered (#192): left
 * (the trail and the page's title), centre (empty by default) and right (the page's actions; in a frame of your own also `actions` + `account`), so emptying one, e.g. closing a banner, never
 * moves another: the right group stays at the row's right edge. Crumbs enter with
 * `motion-crumb-in` and leave with `motion-crumb-out` (opacity only under reduced motion); the row itself never moves.
 */
export function RouteHeader({ crumbs: given = [], left, middle, right, actions, account, onMenu, menuExpanded, className }: RouteHeaderProps) {
  const t = useSemiLocale();
  // a wide layout's page title and actions (shellTitle.tsx): the trail keeps the parents, the title is the current page
  const bridge = useContext(ShellTitleContext);
  // the levels that belong to the navigation and that the page does not show elsewhere (E8)
  const crumbs = trailOf(given, bridge?.shown, bridge?.claimed.text);
  const key = crumbs.map((c) => c.label).join("\u203a");
  // a new trail: the old one fades out on top while the new one slides in (not on the first render). State updated
  // during render (React's pattern for state derived from props), so the new trail paints in the same frame.
  const [prev, setPrev] = useState({ key, crumbs });
  const [animate, setAnimate] = useState(false);
  const [leaving, setLeaving] = useState<{ key: string; crumbs: RouteCrumb[]; large: LargeTitleState } | null>(null);
  const { large, barRef } = useLargeTitleBar();
  // a phone's page with a sticky row (search, tabs) keeps no copy of its title here: that row is what stays at the top
  const row = useHasStickyRow();
  const headerRef = useRef<HTMLElement | null>(null);
  const setHeader = useCallback(
    (el: HTMLElement | null) => {
      headerRef.current = el;
      barRef?.(el);
    },
    [barRef],
  );
  useHeaderLeaves(headerRef, row);
  // AppShell's header with the tab bar (C-105): hidden below md, its right group's nodes move into the page there
  const shell = useContext(ShellHeaderContext);
  // `right` is the app's own content of the header: it stays in the header from md, the actions and account go to the nav's strip
  const stays = right !== undefined;
  const actionsRef = useCallback((el: HTMLDivElement | null) => shell?.store.node("actions", stays)(el), [shell, stays]);
  const accountRef = useCallback((el: HTMLDivElement | null) => shell?.store.node("account")(el), [shell]);
  const titled = Boolean(bridge?.claimed.title);
  // a page with a parent keeps its title in the content: the header draws the parents and a copy of the title (E9)
  const content = titled && Boolean(bridge?.claimed.content) && crumbs.length > 1;
  // AppShell's: who is signed in, on the pages of the account area (C-185)
  const person = useContext(HeaderAccountContext);
  const { narrow, compact } = useNarrow(headerRef, bridge, Boolean(person));
  const actionsNode = right !== undefined ? right : actions && <Suspense fallback={<SlotSkeleton />}>{actions}</Suspense>;
  const accountNode = right !== undefined ? null : account && (isAccount(account) ? <AccountMenu {...account} /> : account);
  // what the trail looked like until now: a crumb that a large title had replaced does not come back to fade out
  const was = useRef<LargeTitleState>(null);
  useLayoutEffect(() => {
    was.current = large;
  });
  if (prev.key !== key) {
    setLeaving(was.current?.collapsed && was.current.bar ? null : { ...prev, large: was.current });
    setPrev({ key, crumbs });
    setAnimate(true);
  }
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setLeaving(null), 160);
    return () => clearTimeout(id);
  }, [leaving]);

  return (
    <header ref={setHeader} data-semi="RouteHeader" data-route-header="" data-sticky-row={row ? "" : undefined} data-large-title={large?.bar ? (large.collapsed ? "bar" : "rest") : undefined} className={cn("group/route-header shrink-0 h-14 lg:h-15 px-4 flex items-center gap-3 min-w-0", shell?.hidden && "max-md:hidden", className)}>
      {onMenu && (
        <button
          type="button"
          onClick={onMenu}
          aria-label={t.openMenu}
          aria-haspopup="dialog"
          aria-expanded={menuExpanded}
          className={cn("md:hidden -ml-3 w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
        >
          <Icon name="menu" size="lg" />
        </button>
      )}
      {/* Three slots, always in the DOM (#192). Left and right share the space beside a centre that has content, so the
          centre stays in the middle; with an empty centre the right group takes only its own width. The right group is
          justified to the end either way, so its right edge never moves. */}
      {/* the left slot is as tall as the header: it cuts what runs out of its width, never a line (WebKit cuts both axes even for overflow-x-clip) */}
      <div data-route-slot="left" className={cn("relative self-stretch flex-[1_1_0%] min-w-0 flex items-center", large && left === undefined ? "@container/route-left overflow-x-clip" : "overflow-hidden")}>
        {left !== undefined ? (
          <>
            {left}
            {/* the app's own left slot stays; the title takes what is left of it */}
            {large && large.bar && <BarTitle large={large} className="flex-1 *:pl-2" />}
          </>
        ) : (
          <>
            {content && bridge && <ParentTitle key={key} parents={crumbs.slice(0, -1)} large={large} label={t.breadcrumb} grow={!bridge.subNavClaimed} className={animate ? "animate-crumb-in" : undefined} />}
            {!content && (!titled || crumbs.length > 1) && (
              <Trail key={key} crumbs={titled ? crumbs.slice(0, -1) : crumbs} prefix={titled} label={t.breadcrumb} large={titled ? null : large} className={cn("min-w-0", titled ? "shrink-[4]" : large && "flex-1", animate && "animate-crumb-in")} />
            )}
            {/* the title takes what the trigger after it leaves (its ellipsis gives room first); with no trigger it is the same one box */}
            {bridge && <div data-route-title="" ref={bridge.setTitleEl} className={cn("min-w-0 flex items-center empty:hidden", bridge.subNavClaimed ? "flex-[0_1_auto]" : "flex-1")} />}
            {/* a page whose SubNav has no room beside the content draws the dropdown trigger here (Page.tsx, B6) */}
            {bridge && <div data-route-subnav="" ref={bridge.setSubNavEl} className="ml-3 shrink-0 max-w-[45%] min-w-0 flex items-center empty:hidden" />}
            {large && !titled && !crumbs.length && <BarTitle large={large} className="absolute inset-x-0" />}
            {leaving && !content && <Trail key={`out-${leaving.key}`} crumbs={leaving.crumbs} label={t.breadcrumb} large={leaving.large} hidden className="semi-crumb-out absolute inset-y-0 left-0 flex items-center pointer-events-none" />}
          </>
        )}
      </div>
      <div data-route-slot="center" className="hidden md:flex md:empty:hidden min-w-0 max-w-[40%] items-center justify-center">
        {middle != null && middle !== false && <Suspense fallback={<SlotSkeleton />}>{middle}</Suspense>}
      </div>
      <div
        data-route-slot="right"
        className={cn("flex shrink-0 min-w-fit items-center justify-end gap-1 md:group-has-[[data-route-slot=center]>*]/route-header:flex-[1_1_0%]", TOUCH_ROW)}
      >
        {bridge && <PageActionsHolder bridge={bridge} narrow={narrow} label={t.moreActions} />}
        {/* a list's search (E3, F1): an icon at the right end, after the page's actions, 160px while it holds a query; the field grows leftwards over what is beside it while focused (SearchPill, base-global.css) */}
        {bridge && <div data-route-search="" ref={bridge.setSearchEl} className={cn("relative shrink-0 h-9 ml-1 max-md:hidden empty:hidden", bridge.searchHolds && !compact ? "w-40" : "w-control")} />}
        {person && <HeaderAccount account={person} bar={headerRef} narrow={narrow} />}
        {shell ? (
          // each node alone in a holder of its own that stays here (shellPhone.tsx)
          <>
            <div className={cn("contents", !stays && "md:hidden")}>
              <div ref={actionsRef} className={cn("flex items-center gap-1 empty:hidden @max-[120px]/nav:flex-col", TOUCH_ROW)}>{actionsNode}</div>
            </div>
            <div className="contents md:hidden">
              <div ref={accountRef} className="flex items-center min-w-0 empty:hidden @max-[120px]/nav:flex-col">{accountNode}</div>
            </div>
          </>
        ) : (
          <>
            {actionsNode}
            {accountNode}
          </>
        )}
      </div>
    </header>
  );
}

/**
 * The header is narrower than the right group needs: the room a title must keep (12rem), the SubNav's trigger and the row's
 * padding do not fit with it. In two steps, so the search is the last to give way (round 114c, E3): first the page's
 * actions move into a ⋯ that opens them (`narrow`); if a search that holds a query (160px; an icon otherwise, round 114d F1)
 * still leaves the title less than its room, it stays the icon button (`compact`). The group without the search is measured
 * once with everything inline (stage 0); the other stages are derived from it, so nothing flaps.
 */
const TITLE_ROOM = 192;
const ROW_PAD = 56;
/** The search holder with a query in it: the field at rest. */
const SEARCH_W = 160;
/** The ⋯ button that holds the page's actions, and the 4px before it. */
const MORE_W = 36;
/** The SubNav's dropdown trigger after the title (data-route-subnav) takes its width and the 12px before it from the title's room. */
const subNavRoom = (el: HTMLElement) => {
  const holder = el.querySelector<HTMLElement>("[data-route-subnav]");
  return holder && holder.childElementCount ? holder.getBoundingClientRect().width + 12 : 0;
};
function useNarrow(ref: React.RefObject<HTMLElement | null>, bridge: ShellTitleBridge | null, person: boolean): { narrow: boolean; compact: boolean } {
  const [state, setState] = useState({ narrow: false, compact: false });
  // stage 0: the right group's width without the search and with the actions inline, and the actions' own width: kept while
  // they are behind the ⋯ (their natural width is not measurable then)
  const needed = useRef({ rest: 0, actions: 0 });
  const last = useRef(state);
  last.current = state;
  const has = Boolean(bridge?.claimed.actions);
  const searched = Boolean(bridge?.searchClaimed);
  const actionsEl = bridge?.actionsEl ?? null;
  const subNavEl = bridge?.subNavEl ?? null;
  const searchEl = bridge?.searchEl ?? null;
  const holds = Boolean(bridge?.searchHolds);
  const setSearchCompact = bridge?.setSearchCompact;
  useLayoutEffect(() => {
    needed.current = { rest: 0, actions: 0 };
    setState({ narrow: false, compact: false });
  }, [has, searched, person]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || (!has && !searched) || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const right = el.querySelector<HTMLElement>("[data-route-slot=right]");
      const inline = el.querySelector<HTMLElement>("[data-route-page-actions]");
      const search = el.querySelector<HTMLElement>("[data-route-search]");
      const holder = search?.getBoundingClientRect().width ?? 0;
      // stage 0 is measurable only while the actions are inline
      if (right && !last.current.narrow && (!has || Boolean(inline && inline.childElementCount))) {
        // the signed-in user counts as the avatar alone: its text gives way before the actions fold (headerAccount.tsx)
        const who = el.querySelector<HTMLElement>("[data-route-account]");
        const spare = who ? who.getBoundingClientRect().width - (who.querySelector("button")?.offsetHeight ?? 0) : 0;
        needed.current = { rest: right.getBoundingClientRect().width - holder - Math.max(0, spare), actions: has && inline ? inline.getBoundingClientRect().width : 0 };
      }
      const { rest, actions } = needed.current;
      const room = el.clientWidth - TITLE_ROOM - subNavRoom(el) - ROW_PAD;
      const full = rest + (searched && holds ? SEARCH_W : holder);
      const folded = has ? full - actions + MORE_W : full;
      const narrow = has && rest > 0 && full > room;
      const compact = searched && holds && rest > 0 && folded > room;
      setState((p) => (p.narrow === narrow && p.compact === compact ? p : { narrow, compact }));
      last.current = { narrow, compact };
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    if (actionsEl && el.contains(actionsEl)) ro.observe(actionsEl);
    if (subNavEl && el.contains(subNavEl)) ro.observe(subNavEl);
    if (searchEl && el.contains(searchEl)) ro.observe(searchEl);
    return () => ro.disconnect();
  }, [ref, has, searched, person, holds, actionsEl, subNavEl, searchEl]);
  useLayoutEffect(() => {
    setSearchCompact?.(searched && state.compact);
  }, [setSearchCompact, searched, state.compact]);
  return state;
}

/**
 * Where the page's own actions are drawn (from md): in the row, before the app-wide tools; when the header is narrow behind a
 * ⋯ that opens them (shown only while the page has actions).
 */
function PageActionsHolder({ bridge, narrow, label }: { bridge: ShellTitleBridge; narrow: boolean; label: string }) {
  if (!narrow) return <div data-route-page-actions="" ref={bridge.setActionsEl} className={cn("flex items-center gap-2 max-md:hidden empty:hidden", TOUCH_ROW)} />;
  if (!bridge.claimed.actions) return null;
  return (
    <Popover label={label} align="right" width={200} trigger={<Button variant="ghost" iconOnly icon="more" aria-label={label} className="max-md:hidden" />}>
      <div data-route-page-actions="" ref={bridge.setActionsEl} className={cn("flex flex-col items-stretch gap-2 p-1", TOUCH_ROW)} />
    </Popover>
  );
}
