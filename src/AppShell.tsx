"use client";

// The 1.0 frame of a multi-page app (#144, docs/DESIGN_SYSTEM.md §4):
// - A `canvas` frame (8px padding and gap from sm, none on phones) holding the nav panel and the content column.
// - Nav panel (`panel`, radius 16, padding 16 / 20): logo + collapse button, the one main action (a 32px tile and its label),
//   the groups (24px spacer with a line, faint 10px labels), and the strip pinned at the bottom (B1, E5): the account avatar,
//   the system items (Settings) as icon buttons, the assistant, the header's actions (search…), the product's 32×32 icon tools
//   and a ••• menu, 5 slots at most. 224px, or the 72px rail.
//   Any empty area of the nav toggles it (B4); at md the expanded nav is a temporary layer over the page.
// - Content column (`app`, radius 16): the RouteHeader (crumbs, the page's title and actions), then the
//   content card (`panel`, radius 16, flush, 4px above the bottom). `page="fixed"` (+ `Page fixed`, per route in a shared layout): the card does not scroll, its panels do.
// - Responsive priority: the rail first (md–lg, where the toggle opens a layer; by default lg–1280, `railBelow`; the user's toggle is one stored
//   value), then (below md) a page's sub-nav stacks (T7), then the phone drawer and no frame padding.
// - The rail is CSS: the panel width comes from media queries + the stored choice (set on <html> before paint), and
//   what the rail hides is a container query on the panel. The server HTML is exact, and nothing remounts when the
//   width crosses a breakpoint or the nav collapses: every slot is rendered once, in one place.
// - ⌥ / Alt + 1…9 opens the nth nav item (navShortcuts.ts); holding the modifier shows the numbers.
import React, { Suspense, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSemiLocale } from "./locale";
import { useOptionalTheme } from "./ThemeProvider";
import { Icon, type IconName } from "./Icon";
import { MegaMenu, type MegaMenuContent } from "./MegaMenu";
import { MobileTabBar, TAB_BAR_PAD, type MobileTabItem } from "./MobileTabBar";
import { NavMark, navMark } from "./navMark";
import { Menu, Tooltip, type MenuItem } from "./Overlay";
import { NavStrip } from "./navStrip";
import { Modal } from "./Modal";
import { AccountPlaceContext, AppearanceHomeContext } from "./accountMenu";
import { HeaderAccountContext } from "./headerAccount";
import { PageActionsProvider, PageActionsSlot } from "./PageActions";
import { ShellTitleContext, useBridgeWithParent, useShellTitleBridge } from "./shellTitle";
import { LargeTitleScope } from "./LargeTitleScope";
import { RecordCrumbContext, RouteHeader, trailOf, type RouteCrumb, type ShellAccount } from "./RouteHeader";
import { AccountRow, AppearanceContext, AppearanceFlat, AppearancePane, type AppearanceConfig, BelowTitleContext, MovesBelowTitle, ShellAccountSlot, ShellBar, ShellFallback, ShellHeaderContext, ShellPhoneContext, ShellPhoneStore, type ShellPhone, DrawerAccountContext } from "./shellPhone";
import { usePageMotionAvailable } from "./pageMotion";
import { subscribePhone } from "./phoneQuery";
import { InlineScript } from "./inlineScript";
import { abbreviate } from "./navAbbr";
import { isEmptyAreaTap } from "./emptyTap";
import { RouteHeaderBanner, type RouteHeaderBannerProps } from "./RouteHeaderBanner";
import { useDialog } from "./a11y";
import { useHistoryLayer } from "./historyLayer";
import { MainFloat, type ShellFloatAction } from "./floatDock";
import { sheetCovers } from "./sheetInset";
import { navShortcutKeys, shortcutText, useNavShortcuts } from "./navShortcuts";

export { navShortcutKeys };
import { SHELL_CARD, SHELL_COLUMN, SHELL_CONTAINER, SHELL_NAV, SHELL_OUTER } from "../styles/surfaces";
import { cn, FOCUS_RING } from "../styles/utils";
import { WRAP_TOUCH } from "./wrapTouch";
import { scrollFade } from "./scrollFade";
import { useSlideMark } from "./slideMark";

/** A sub-item under a nav item (a mailbox folder, a saved view). Neutral like the menu (§4); `count` / `dot` as an item's. */
export interface ShellNavChild {
  id: string;
  label: string;
  /** See ShellNavItem.count. */
  count?: number;
  /** See ShellNavItem.dot. */
  dot?: boolean;
  href?: string;
  /** Optional grey icon before the label; give all sub-items of a parent one, or none. */
  icon?: IconName;
}

export interface ShellNavItem {
  id: string;
  label: string;
  /** Short name for the rail when the item has no icon (MobileTabBar too). */
  shortLabel?: string;
  icon?: IconName;
  /**
   * Keep the icon's place but hide it (`opacity-0`): for an icon that shows a value only known after mount, so it
   * does not swap after hydration (`useThemeUtility()` sets it until the stored theme is read).
   */
  iconHidden?: boolean;
  href?: string;
  external?: boolean;
  /**
   * A number on the item, only when the app's owner asks for numbers: the attention mark is `dot`. A brand-filled badge
   * in the nav, the rail, the phone tab bar and the phone drawer, "99+" above 99, nothing at 0; part of the item's
   * accessible name. A sub-item's count shows as a dot on its parent while the sub-items are not on screen (never a sum).
   */
  count?: number;
  /** Something is new or waits here: a dot in the same places as `count`, which wins over it. The default mark. */
  dot?: boolean;
  /** Small trailing control in the expanded nav (a button). Hidden in the rail. Never a hand-drawn count: `count` / `dot`. */
  right?: React.ReactNode;
  /**
   * Sub-items. Closed by default; they open under the item while the item or one of them is the `activeId`, and
   * close again when another item is chosen. Never shown in the rail; on phones the drawer shows them as a drill-down
   * (›). Read `useAppShell()` and give the page its own way to reach them where the nav cannot show them. Two levels at
   * most: what is deeper is a list page or a `SubNav` of the page.
   */
  children?: ShellNavChild[];
  /** Opens a MegaMenu flyout (category columns, New badges, See all) instead of navigating; a drill-down on phones. */
  mega?: MegaMenuContent;
  /** Acts in place instead of navigating. */
  onClick?: () => void;
  /** Opens a Menu of choices in place instead of navigating; a level of the phone drawer. `checked` marks the current one. */
  menu?: MenuItem[];
}

/**
 * The nav's one main action as data: a primary button (neutral unless the product opts into the brand) with the app's label and icon (an icon with a Tooltip
 * in the rail). A menu of things when it has `items`, else one link or action.
 */
export interface ShellAction {
  label: string;
  icon?: IconName;
  /** The choices; the button opens them in a Menu. On phones the drawer shows one row that opens them as a level. */
  items?: MenuItem[];
  href?: string;
  /** Open `href` in a new tab (`target="_blank" rel="noopener noreferrer"`). */
  external?: boolean;
  onClick?: () => void;
  /** This is the product's signature action: the brand primary fill, also where main buttons are neutral. */
  brand?: boolean;
}

/** The fill of the drawer's create row: the main button's, or the brand's for the signature action. */
const createFill = (a: ShellAction) => (a.brand ? "bg-primary text-on-primary hover:bg-primary-hover" : "bg-main-button text-on-main-button hover:bg-main-button-hover"); // semi-lint-allow brand-colour-use: the signature action (ShellAction.brand)

/** @deprecated Since 1.0: the nav's main action is `ShellAction` (AppShell `mainAction`). */
export type ShellCreate = ShellAction;

/** A 32×32 icon button of the nav's bottom row: a Tooltip with its label and an optional count badge ("99+" cap). */
export interface ShellTool {
  id: string;
  label: string;
  icon?: IconName;
  /** See ShellNavItem.iconHidden. */
  iconHidden?: boolean;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  /** Opens a Menu of choices (a level of the phone drawer). */
  menu?: MenuItem[];
  /** Attention count (unread, waiting): a brand-filled badge on the corner, "99+" above 99, none at 0. */
  count?: number;
}

/** A group under the main nav (saved views, frequent records), headed by a faint label like the sections. */
export interface ShellPinned {
  label: string;
  items: ShellNavItem[];
}

/**
 * `rail`: the page's layout has the nav as the rail (the user collapsed it, or the width chose the rail; at md the expanded nav
 * is a layer over the page and does not change it). `collapsed`: the rail at a width where the user can expand it (md and up).
 * Both are false on phones and before mount (the server does not know the width): style what the rail hides with CSS, or read
 * them only for what may change after mount.
 */
export interface ShellSlotState {
  collapsed: boolean;
  rail: boolean;
}

/**
 * A slot of the shell (main action, header middle, actions, account): an element, or a function of the slot state.
 * A function is rendered as the body of one stable component, so it may call hooks; the slot keeps one instance (and
 * its state) across a collapse toggle, a resize over any breakpoint and a route change.
 */
export type ShellSlot = React.ReactNode | ((state: ShellSlotState) => React.ReactNode);

export type { ShellFloatAction };

/** The route header on top of the content column. */
export interface ShellHeader {
  /**
   * The trail. Default: the active item's group (a link to `section.href`, else its first item), the item, its
   * sub-item, then the record a detail page names with `useRecordCrumb`.
   */
  crumbs?: RouteCrumb[];
  /** The left slot's content in place of the trail. */
  left?: ShellSlot;
  /** The centre slot (default empty): a search field on a search page; hidden below md, in its own Suspense. */
  middle?: ShellSlot;
  /**
   * An announcement (`RouteHeaderBanner`, one at a time) in the centre slot from md, and the same banner as one row at
   * the top of the page content below md; closing either hides both, remembered per `id`. It covers `middle` only while
   * it shows: before the store answers and once it is closed, `middle` is in the centre.
   */
  banner?: Omit<RouteHeaderBannerProps, "placement">;
  /**
   * The app's own content of the header's right group, in place of `actions` + `account`. It stays in the header from
   * md (the strip of the nav does not draw it); use it only for something that belongs in the header. The tab bar's
   * phone takes it into the home title row, as `actions`.
   */
  right?: ShellSlot;
  /**
   * App-wide action icon buttons (search…; 32×32, ghost or outline). From md they are drawn in the strip at the bottom of the nav,
   * after the assistant, not in the header; the header keeps the page's own `actions` (`Page`). Below md: the home title row with
   * the tab bar, else the header bar of the drawer. In its own Suspense.
   */
  actions?: ShellSlot;
  /**
   * The app's one main action, at most one (the AI assistant, "Soạn thư"…): the one that must be at hand everywhere. Write it
   * here, not in `actions`. From md it is an icon button in the strip at the bottom of the nav (a Tooltip names it; a column in
   * the rail); below md a round float button at the bottom right, above the tab bar and other
   * bottom bars, on every screen of the shell (drawer layout too), never in the home screen's title row. The float
   * button is hidden on a full screen (a record, a create / edit screen, a list's open record), while a modal, drawer,
   * sheet, the menu or a chat is open, and while the on-screen keyboard is up. Neutral, never the brand fill. When it
   * opens the app's chat set `opensChat: true`, so a minimised chat has this one button and no second one.
   */
  floatAction?: ShellFloatAction;
  /**
   * The account avatar menu: who is signed in (the app's items and sign-out in its Menu), or your own slot. From md it is the
   * avatar at the start of the strip at the bottom of the nav, its menu opening beside the strip (right of the rail, above the
   * row), not in the header; below md the home title row's or the Settings account row (tab bar), or the drawer's header bar.
   * On the pages of the account area (`settingsId` and all under it) the header from md also shows who is signed in (C-185):
   * `name` and `detail` of the data form, not of a slot.
   */
  account?: ShellAccount | ShellSlot;
}

interface AppShellState {
  /** True when the nav shows sub-items (expanded nav at lg and up). False in the rail, below lg, on phones and before mount. */
  submenuVisible: boolean;
  /** The nav is the rail (exact after mount). */
  rail: boolean;
  /**
   * The nav item shortcuts by item id (["⌥", "2"], ["Alt", "2"]), ready for a CommandPalette item's `shortcut`. Empty
   * before mount or when shortcuts are off. Outside the shell, `navShortcutKeys(n)` gives the keys of the nth item.
   */
  shortcuts: Record<string, string[]>;
}

const AppShellContext = createContext<AppShellState>({ submenuVisible: false, rail: false, shortcuts: {} });

/** Inside `AppShell`: whether the nav shows sub-items, whether it is the rail, and the nav shortcuts by item id. */
export function useAppShell(): AppShellState {
  return useContext(AppShellContext);
}

export interface ShellNavSection {
  label?: string;
  hideLabel?: boolean;
  icon?: IconName;
  /** Small icon actions at the right of the group label (16px, muted), e.g. + to create an item in the group. */
  right?: React.ReactNode;
  /** Where the group's crumb links (default: its first item with an href). */
  href?: string;
  /** Let the user collapse and expand this group by clicking its heading (expanded nav and phone drawer; the rail still shows its items). */
  collapsible?: boolean;
  /** Initial open state when `collapsible` is true (default `true`). Automatically opens when `activeId` is inside the group. */
  defaultOpen?: boolean;
  items: ShellNavItem[];
  loading?: boolean;
  loadingCount?: number;
}

export interface AppShellProps {
  /** Product title shown next to the logo (e.g. "3D Noobs Studio", "Auton"). */
  productName: string;
  /** Icon inside the default brand tile. */
  logoIcon?: IconName;
  /** Optional custom logo element replacing the default brand tile (32px tall). */
  logo?: React.ReactNode;
  /** Nav groups, separated by a 24px spacer with a line. */
  sections: ShellNavSection[];
  /** Currently active item id (or route path). */
  activeId: string;
  /**
   * Called with the item id when an item is clicked. Items with `href` stay `next/link` links either way, so use it to
   * react to a click (close a sheet, track), not to route: give page items an `href` (`shell-nav-href`).
   */
  onSelect?: (id: string) => void;
  /**
   * The nav's one main action: data (label + icon, a menu, a link or an action) drawn as a 32px tile with the icon on the
   * main button's fill (the brand's with `brand`, the only brand-filled control in the nav) and the label as plain text
   * after it, not a filled button; or your own slot. In the rail: the tile alone with a Tooltip. The phone drawer shows
   * the data form as a row (unchanged); a slot keeps its one instance in the nav, so give phones its action elsewhere.
   */
  mainAction?: ShellAction | ShellSlot;
  /** Optional quiet launcher under the main action (another app, a docs link). */
  primaryCta?: {
    label: string;
    icon: IconName;
    href?: string;
    external?: boolean;
    onClick?: () => void;
  };
  /** Optional quick-search field rendered above the nav sections in the expanded sidebar and phone drawer (hidden in the rail). */
  navSearch?: React.ReactNode;
  /** Optional content pinned at the bottom of the nav bar (above the strip of `tools`) in the desktop sidebar and phone drawer. A tap on it does not toggle the nav. */
  navFooter?: React.ReactNode;
  /** A group under the main nav (saved views, frequent records). */
  pinned?: ShellPinned;
  /**
   * Ids of nav items (of `sections`) that are the product's system items: on tablet and desktop they are not in the list
   * but icon buttons in the strip at the bottom of the nav, right after the account avatar (the route link, the active
   * fill, the `count` / `dot` mark and a tooltip with the label and shortcut; a `menu` item opens its menu). They stay normal
   * items in the data: a section left with none of its own is not drawn, the shortcuts still number them, and phones are
   * unchanged (the tab bar, its More sheet and the drawer keep them where `sections` puts them). The strip has at most 5
   * slots including the avatar; what does not fit is in its "more" menu with labels. Default: the item `settingsId` names. An item with `children` or `mega` stays in its section (the strip draws an icon and a link only).
   * `[]`: none, every item stays in its section.
   */
  systemIds?: string[];
  /**
   * The product's own tools in the strip pinned at the bottom of the nav, after the account, the system items (Settings), the
   * assistant and the header's actions: 32×32 ghost icon buttons (help, notifications; `count` is a badge in both layouts), a row in
   * the expanded nav, one vertical column in the rail (tooltips to the right). The strip has 5 slots at most, the avatar
   * included: with more, the 5th is a "more" menu (••• with `toolsMenu`) that lists the rest with labels; the measured width
   * or height of a narrow nav is a safety on top. The phone drawer lists them at its bottom.
   */
  tools?: ShellTool[];
  /** The rest of the strip, in a ••• Menu after the tools (the tools that do not fit come first). */
  toolsMenu?: MenuItem[];
  /** The route header (crumbs, middle, the page's actions). Default: shown with the default crumbs; from `md` it also holds the page's title and `actions` (`Page`); the app-wide `floatAction`, `actions` and `account` are in the nav's strip. `false`: none. */
  header?: ShellHeader | false;
  /**
   * `scroll` (default): the content card scrolls. `fixed`: the card fills the column and does not scroll; the page's
   * panels scroll inside it (list + reader, a pinned bar). A fixed screen is a pair: this prop and `<Page fixed>` on the
   * page (a hand-made page gives itself `h-full min-h-0 flex flex-col`). One AppShell in a layout shared by routes that
   * scroll differently passes `page` per route, read from the path (`page={path.startsWith("/mail") ? "fixed" : "scroll"}`),
   * and only the fixed route's page sets `Page fixed`.
   */
  page?: "scroll" | "fixed";
  /** No centred max-width container and no padding around the page: the page layout decides (T7). */
  flush?: boolean;
  /**
   * Below this width (px, at least 1024) the nav starts as the rail while the user has not chosen; from it, expanded.
   * Between md and lg it is the rail; a tap on an empty area of it or its toggle opens it as a layer over the page (a scrim,
   * closed by a tap outside, Escape or a navigation; the page does not move and nothing is stored). Default 1280.
   */
  railBelow?: number;
  /** Width of the rail in px (default 72; the icons are one control wide (34px, 44px on touch), centred). */
  railWidth?: number;
  /** ⌥ / Alt + 1…9 opens the nth nav item (⌘ / Ctrl + digit in an installed app). Default true. */
  shortcuts?: boolean;
  /**
   * Phone navigation: `drawer` (a full-screen menu from the header's menu button) or `tabs` (MobileTabBar, the items in
   * `mobileTabIds`). Default: `tabs` when `mobileTabIds` is set, else `drawer`. Choose `tabs` when the product owner says
   * phones are a main way of use; when they say nothing, `tabs` for 5 nav items or fewer and the drawer above 5; an explicit
   * request from the owner wins. With `tabs` there is no `mainAction` on phones: the page where that job starts carries it
   * in its title row (`md:hidden`).
   *
   * With `tabs` a phone has no header bar: the way back (the parent crumb) is in the title row, the header's `actions`
   * (or `right`; not `floatAction`, which floats on every screen) are in the title row of the home screen (`homeId`; before the page's `actions`, under the title when they
   * do not fit: nothing is above a title on a phone, the header's `banner` neither), the account menu is a row on top of Settings (`settingsId`), the theme and
   * `account.preferences` are "Giao diện", an item of Settings on every device with a screen of its own (the avatar menu keeps account things only), and a title that scrolls away collapses into a thin bar. `header.left` and `header.middle` are not
   * shown there. From md, and with the drawer, the route header is as ever.
   */
  mobileNav?: "drawer" | "tabs";
  /** With `mobileNav="tabs"`: the ids of the items on the tab bar (up to 5; the rest go in its More sheet). */
  mobileTabIds?: string[];
  /**
   * With the tab bar, on phones: the nav item whose title row holds the header's actions (search…): they
   * open from that screen only (the app's main one, such as the assistant, is `header.floatAction`). Default: the first nav item. `false`: the app has no dashboard, they go on the Settings
   * screen.
   */
  homeId?: string | false;
  /**
   * With the tab bar, on phones: the nav item that is Settings; the account menu is a row on top of it (a menu, not a way
   * to a screen: list the profile in the Settings `SubNav`; an `account.items` link into Settings is left out of the row).
   * With no such item the account sits with the header's actions on the home screen.
   * On every width it also names the account area: from md the header of that item's pages, and of all under it, shows who is
   * signed in (C-185).
   * @default "settings"
   */
  settingsId?: string;
  /**
   * localStorage key of the user's collapse choice ("rail" / "full"; one value from lg up; the layer at md is not stored). A 0.x value ("1" /
   * "0", in this key or in the old default key `semi_sidebar_collapsed`) is upgraded once on load.
   */
  storageKey?: string;
  children: React.ReactNode;
  /** Classes added to the page container inside the content card. */
  containerClassName?: string;
}


export const NAV_WIDTH = 224;
const MD = 768;
const LG = 1024;
/** A nav row (and the brand, the main action) on a touch width under a text size: 44px tall, and 44px wide in the rail (6px past each side of its 32px box). Its ::before lies over the row's in-flow content, so a control in the row is lifted above it (`semi-touch:relative`). */
// a label the rail hides: on touch WRAP_TOUCH wraps it (and draws it as a -webkit-box), so the rail takes both back
const RAIL_SR_ONLY = "@max-[120px]/nav:sr-only semi-touch:@max-[120px]/nav:whitespace-nowrap semi-touch:@max-[120px]/nav:block";
// Under a text size (nothing set on <html>: the default one) the rail centres its icons: they no longer fill the 16px
// between the paddings (under the opt-out on <html>: as on v1.4.0)
const RAIL_CENTER = "in-[:root:not([data-text-size=legacy]),[data-text-size=dense],[data-text-size=standard]]:@max-[120px]/nav:justify-center";
const NAV_HIT = "semi-touch:relative semi-touch:h-(--semi-touch-target) semi-touch:before:absolute semi-touch:before:inset-y-0 semi-touch:before:-inset-x-[6px]";

const isAction = (a: unknown): a is ShellAction => !!a && typeof a === "object" && !React.isValidElement(a) && typeof (a as ShellAction).label === "string";
const isAccount = (a: unknown): a is ShellAccount => !!a && typeof a === "object" && !React.isValidElement(a) && typeof (a as ShellAccount).name === "string";

/** Renders a slot as the body of one stable component, so a function slot may call hooks and keeps its state. */
function SlotHost({ slot, state }: { slot: ShellSlot; state: ShellSlotState }) {
  return <>{typeof slot === "function" ? slot(state) : slot}</>;
}

/** The 0.x default key of the collapse choice ("1" collapsed, "0" expanded), moved once to the new key. */
const LEGACY_NAV_KEY = "semi_sidebar_collapsed";

/**
 * Reads the stored nav choice, upgrading a 0.x value once: "1" → "rail", "0" → "full", whether it sits in the key
 * itself (an app's own `storageKey`) or, when the key is empty, in the 0.x default key `semi_sidebar_collapsed`, which
 * is then deleted. So an upgrade keeps the person's choice.
 */
function readNavChoice(storageKey: string): "rail" | "full" | null {
  const s = localStorage;
  let v = s.getItem(storageKey);
  if (v === null && storageKey !== LEGACY_NAV_KEY) {
    v = s.getItem(LEGACY_NAV_KEY);
    if (v !== null) s.removeItem(LEGACY_NAV_KEY);
  }
  if (v === "1" || v === "0") {
    v = v === "1" ? "rail" : "full";
    s.setItem(storageKey, v);
  }
  return v === "rail" || v === "full" ? v : null;
}

/** Sets the stored nav choice on <html> before the first paint, so the server HTML's width is the user's (the rules of `readNavChoice`). */
export function navScript(storageKey: string) {
  return `(function(k,o){try{var s=localStorage,v=s.getItem(k);if(v===null&&k!==o){v=s.getItem(o);if(v!==null)s.removeItem(o)}if(v==="1"||v==="0"){v=v==="1"?"rail":"full";s.setItem(k,v)}if(v==="rail"||v==="full")document.documentElement.setAttribute("data-semi-nav",v)}catch(e){}})(${JSON.stringify(storageKey)},${JSON.stringify(LEGACY_NAV_KEY)})`;
}

/** Marks <html> before first paint while a shell is on screen. Not in `navScript`: an app that runs that in its root
 *  layout would lock the scroll of its pages without a shell (login, marketing). */
const SHELL_SCREEN_SCRIPT = `document.documentElement.setAttribute("data-shell-screen","")`;
let shellsMounted = 0;
/** Marks <html> while a shell is on screen (the document does not scroll then, base-global.css). The inline script
 *  does it before first paint; this covers client navigation and takes the mark off with the last shell. `ground`: the
 *  surface under a phone's status bar (base-global.css). */
function ShellScreen({ ground }: { ground: "app" | "panel" }) {
  React.useLayoutEffect(() => {
    shellsMounted++;
    document.documentElement.setAttribute("data-shell-screen", "");
    return () => {
      if (--shellsMounted === 0) {
        document.documentElement.removeAttribute("data-shell-screen");
        document.documentElement.removeAttribute("data-shell-ground");
      }
    };
  }, []);
  React.useLayoutEffect(() => {
    document.documentElement.setAttribute("data-shell-ground", ground);
  }, [ground]);
  return <InlineScript code={`${SHELL_SCREEN_SCRIPT};document.documentElement.setAttribute("data-shell-ground","${ground}")`} />;
}

/** The nav width rules: the rail from md, expanded from `railBelow` unless the user chose the rail, from lg if they chose expanded. */
function navWidthCss(railBelow: number, railWidth: number) {
  const full = `${NAV_WIDTH}px`;
  return (
    `[data-semi-nav-panel]{width:${railWidth}px}` +
    `[data-semi-nav-panel][data-semi-nav-layer]{width:${full}}` +
    `@media (min-width:${railBelow}px){:root:not([data-semi-nav=rail]) [data-semi-nav-panel]{width:${full}}}` +
    `@media (min-width:${LG}px){:root[data-semi-nav=full] [data-semi-nav-panel]{width:${full}}}`
  );
}

export function AppShell({
  productName,
  logoIcon = "sparkles",
  logo,
  sections,
  activeId,
  onSelect,
  mainAction,
  primaryCta,
  navSearch,
  navFooter,
  pinned,
  systemIds,
  tools = [],
  toolsMenu = [],
  header,
  page = "scroll",
  flush = false,
  railBelow: railBelowProp = 1280,
  railWidth = 72,
  shortcuts: shortcutsOn = true,
  mobileNav,
  mobileTabIds,
  homeId,
  settingsId = "settings",
  storageKey = "semi-nav",
  children,
  containerClassName = "",
}: AppShellProps) {
  const t = useSemiLocale();
  const railBelow = Math.max(LG, railBelowProp);
  const [choice, setChoice] = useState<"rail" | "full" | null>(null);
  const [width, setWidth] = useState<"phone" | "md" | "lg" | "wide" | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // from md up to lg the expanded nav is a temporary layer over the page (B4), not a stored choice
  const [layer, setLayer] = useState(false);
  const [megaId, setMegaId] = useState<string | null>(null);
  const [keysShown, setKeysShown] = useState(false);
  // Per-section manual expand/collapse overrides for collapsible sections (keyed by label or index).
  const [sectionToggles, setSectionToggles] = useState<Record<string, boolean>>({});
  // false on the server and in the first client render: the platform (⌥ or Alt) is known after mount
  const [mounted, setMounted] = useState(false);
  const [recordState, setRecordState] = useState<{ label: string; crumb: boolean } | null>(null);
  const record = recordState?.label ?? null;
  const setRecord = useCallback((label: string | null, crumb = true) => setRecordState(label ? { label, crumb } : null), []);
  const recordValue = useMemo(() => ({ label: record, crumb: recordState?.crumb ?? true, set: setRecord }), [record, recordState?.crumb, setRecord]);
  // the page's title and actions in the route header on a wide layout (shellTitle.tsx)
  const titleBridge = useShellTitleBridge();
  const asideRef = useRef<HTMLElement>(null);
  const megaTrigger = useRef<HTMLElement | null>(null);
  const asideId = useId();

  // the width range (after mount): only for what JS needs (tooltips, the expand button, the slot state); the layout is CSS
  useEffect(() => {
    const queries = [MD, LG, railBelow].map((w) => window.matchMedia(`(min-width: ${w}px)`));
    const update = () => {
      const [md, lg, wide] = queries.map((q) => q.matches);
      setWidth(wide ? "wide" : lg ? "lg" : md ? "md" : "phone");
      // the drawer and the More sheet belong to phones: close them when the window grows past md
      if (md) {
        setDrawerOpen(false);
        setMoreOpen(false);
      }
    };
    update();
    queries.forEach((q) => q.addEventListener("change", update));
    return () => queries.forEach((q) => q.removeEventListener("change", update));
  }, [railBelow]);

  useEffect(() => {
    let value: "rail" | "full" | null = null;
    try {
      value = readNavChoice(storageKey);
    } catch {
      // storage blocked: the default for the width
    }
    setChoice(value);
    const root = document.documentElement;
    if (value) root.setAttribute("data-semi-nav", value);
    else root.removeAttribute("data-semi-nav");
    setMounted(true);
    return () => {
      root.removeAttribute("data-semi-nav");
    };
  }, [storageKey]);

  const canToggle = width !== null && width !== "phone";
  // `layoutRail`: what the page's layout does (the rail's width, as the server HTML and the pages know it); `rail`: what the nav shows now
  // (the layer at md is the expanded nav over an unchanged layout)
  const layoutRail = width === "md" || (canToggle && (choice ? choice === "rail" : width === "lg"));
  const layerOpen = width === "md" && layer;
  const rail = layoutRail && !layerOpen;
  const slotState: ShellSlotState = { collapsed: layoutRail && canToggle, rail: layoutRail };
  useEffect(() => {
    if (width !== "md") setLayer(false);
  }, [width]);
  useEffect(() => {
    if (!layerOpen) return;
    // a dialog on top (a Modal opened from the layer: "Settings", an account action) takes the Escape, the layer stays
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !e.defaultPrevented && !e.isComposing && e.keyCode !== 229 && !document.querySelector('[aria-modal="true"]') && setLayer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [layerOpen]);
  // Focus follows the layer: in on open (the collapse button), back to the expand button on close. The expand button is unmounted
  // while the layer is open (the nav is expanded), so without this focus fell to the body and Escape had nothing to return it to.
  const collapseBtn = useRef<HTMLButtonElement>(null);
  const expandBtn = useRef<HTMLButtonElement>(null);
  const layerWas = useRef(false);
  useEffect(() => {
    let frame = 0;
    if (layerOpen) {
      // the button is hidden by the nav's container query while the layer's width grows (a transition): try again each frame
      let tries = 0;
      const focus = () => {
        collapseBtn.current?.focus();
        if (document.activeElement !== collapseBtn.current && ++tries < 30) frame = requestAnimationFrame(focus);
      };
      focus();
    } else if (layerWas.current) {
      const a = document.activeElement;
      if (!a || a === document.body || asideRef.current?.contains(a)) expandBtn.current?.focus();
    }
    layerWas.current = layerOpen;
    return () => cancelAnimationFrame(frame);
  }, [layerOpen]);

  const toggleCollapsed = () => {
    setMegaId(null);
    if (width === "md") {
      setLayer((open) => !open);
      return;
    }
    const next = rail ? "full" : "rail";
    setChoice(next);
    document.documentElement.setAttribute("data-semi-nav", next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // ignore
    }
  };

  // ─── Empty area toggles the nav (B4) ───────────────────────────────────────────────────────────────────────────
  // Pointer only: what is interactive, the product's own footer, a group's label and what a portal draws (a menu, a tooltip, the
  // mega menu) do nothing extra. The two buttons stay for the keyboard and screen readers; the nav is a plain landmark.
  const lastToggle = useRef(0);
  const onNavClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as Element;
    if (!e.currentTarget.contains(target)) return; // a portal child bubbling through React
    if (layerOpen && target.closest("a[href]")) setLayer(false); // a navigation closes the layer
    if (e.detail > 1 || !isEmptyAreaTap(e.currentTarget, target)) return; // the second tap of a double tap, or something a tap leaves alone (emptyTap.ts)
    lastToggle.current = Date.now();
    toggleCollapsed();
  };
  // the second tap of a double tap lands on what the first one moved: it does nothing
  const onNavClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (e.detail > 1 && Date.now() - lastToggle.current < 600) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const navItems = sections.flatMap((s) => s.items);
  const allItems = [...navItems, ...(pinned?.items ?? [])];
  // the system items of a wide nav (E5): the named items, in the order of `sections`, drawn as icon buttons in the nav's strip instead of their section
  const systemSet = new Set(systemIds ?? [settingsId]);
  // the strip draws an icon: an item with sub-items or a mega menu keeps its place in its section (the strip would drop both)
  const isSystem = (i: ShellNavItem) => systemSet.has(i.id) && !i.children?.length && !i.mega;
  const systemItems = navItems.filter(isSystem);
  const mainSections = systemItems.length ? sections.map((s) => ({ ...s, items: s.items.filter((i) => !isSystem(i)) })) : sections;
  const firstItem = navItems.find((i) => i.href) ?? navItems[0];
  // The top-level item that owns the active id (itself, or the parent of an active sub-item).
  const activeTopId = allItems.find((i) => i.id === activeId || i.children?.some((c) => c.id === activeId))?.id ?? activeId;
  const submenuVisible = width !== null && !rail && width !== "phone";
  const layoutSubmenu = width !== null && !layoutRail && width !== "phone";
  const megaItem = allItems.find((i) => i.id === megaId && i.mega);

  // Collapsible nav sections: start closed when defaultOpen is false, auto-open when activeId is inside the group.
  const sectionKey = (section: ShellNavSection, idx: number) => section.label ?? String(idx);
  const sectionHasActive = (section: ShellNavSection) =>
    section.items.some((i) => i.id === activeId || i.id === activeTopId);
  const isSectionOpen = (section: ShellNavSection, idx: number) => {
    if (!section.collapsible || !section.label || section.hideLabel) return true;
    const key = sectionKey(section, idx);
    if (key in sectionToggles) return sectionToggles[key];
    if (sectionHasActive(section)) return true;
    return section.defaultOpen ?? true;
  };
  const toggleSection = (section: ShellNavSection, idx: number) => {
    if (!section.collapsible) return;
    const key = sectionKey(section, idx);
    const currentlyOpen = isSectionOpen(section, idx);
    setSectionToggles((prev) => ({ ...prev, [key]: !currentlyOpen }));
  };

  // When activeId changes to an item in another section, auto-open that section (clearing any prior manual collapse)
  // and close the phone drawer if it was open.
  const prevActiveIdRef = useRef(activeId);
  useEffect(() => {
    if (prevActiveIdRef.current === activeId) return;
    prevActiveIdRef.current = activeId;
    setDrawerOpen(false);
    setLayer(false);
    const activeSecIdx = sections.findIndex((s) => s.items.some((i) => i.id === activeId || i.id === activeTopId));
    if (activeSecIdx >= 0) {
      const key = sectionKey(sections[activeSecIdx], activeSecIdx);
      setSectionToggles((prev) => {
        if (prev[key] !== false) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }, [activeId, activeTopId, sections]);

  // ─── Shortcuts: the first nine items in visual order ─────────────────────────────────────────────────────────
  // only what is drawn: a section still loading or collapsed (in expanded mode) is skipped
  const numbered = [
    ...sections
      .filter((sec, idx) => !sec.loading && (rail || isSectionOpen(sec, idx)))
      .flatMap((sec) => sec.items.filter((i) => !systemSet.has(i.id))),
    ...(pinned?.items ?? []),
    ...systemItems,
  ].slice(0, 9);
  const numberOf = (id: string) => {
    const i = numbered.findIndex((it) => it.id === id);
    return i < 0 ? 0 : i + 1;
  };
  const shortcutMap = useMemo<Record<string, string[]>>(
    () => (shortcutsOn && mounted ? Object.fromEntries(numbered.map((it, i) => [it.id, navShortcutKeys(i + 1)])) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shortcutsOn, mounted, numbered.map((i) => i.id).join(",")],
  );
  const activate = useCallback((n: number) => {
    const el = asideRef.current?.querySelector<HTMLElement>(`[data-nav-index="${n}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, []);
  useNavShortcuts({ enabled: shortcutsOn, count: numbered.length, activate, onShow: setKeysShown });

  // ─── Crumbs ─────────────────────────────────────────────────────────────────────────────────────────────────
  const headerOn = header !== false;
  const crumbs = useMemo<RouteCrumb[]>(() => {
    if (header && header.crumbs) return record ? [...header.crumbs, { label: record }] : header.crumbs;
    const out: RouteCrumb[] = [];
    const groups: { label?: string; href?: string; items: ShellNavItem[] }[] = [...sections, ...(pinned ? [pinned] : [])];
    for (const g of groups) {
      const item = g.items.find((i) => i.id === activeTopId);
      if (!item) continue;
      if (g.label) out.push({ label: g.label, href: g.href ?? g.items.find((i) => i.href)?.href });
      out.push({ label: item.label, href: item.href });
      const child = item.children?.find((c) => c.id === activeId);
      if (child) out.push({ label: child.label, href: child.href });
      break;
    }
    if (record) out.push({ label: record });
    return out;
  }, [header, sections, pinned, activeTopId, activeId, record]);
  // the route header's levels: a record opened in a reader or an overlay is not one of them (E8); a phone's back target still knows it
  const trailCrumbs = useMemo(() => (record && recordState && !recordState.crumb ? crumbs.slice(0, -1) : crumbs), [crumbs, record, recordState]);
  // the route has parents above the page (E9: such a page's title is in the content from md): what the header draws, more than one level.
  // Before the page has said what it shows elsewhere (SubNav, tabs), the server's answer is the trail without that.
  // A nav group's label is a heading, not a page: it stays in the trail but is no parent (only a top item with a sub-item, a child route or a record route is).
  const trailGroup = header && header.crumbs ? undefined : [...sections, ...(pinned ? [pinned] : [])].find((g) => g.items.some((i) => i.id === activeTopId))?.label;
  const pageCrumbs = trailGroup ? trailCrumbs.filter((c, i) => i > 0 || c.label !== trailGroup) : trailCrumbs;
  const parentTrail = headerOn && trailOf(pageCrumbs, titleBridge.shown, titleBridge.claimed.text).length > 1;
  const shellBridge = useBridgeWithParent(titleBridge, parentTrail);

  // the sidebar's one selected mark: it slides from the old item to the new one (slideMark.tsx); the scroller is its host
  const selMark = useSlideMark({ shape: "rounded-control" });
  const navScroller = useCallback((el: HTMLDivElement | null) => {
    selMark.ref.current = el;
    scrollFade(el);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // ─── Nav pieces ─────────────────────────────────────────────────────────────────────────────────────────────
  const tip = (label: string, id?: string) => {
    if (!rail) return null;
    const keys = id && shortcutMap[id];
    return keys ? (
      <span className="inline-flex items-center gap-2">
        {label}
        <span className="text-muted tabular-nums">{shortcutText(keys)}</span>
      </span>
    ) : (
      label
    );
  };
  // a system item in the strip: its tooltip always (the strip has no labels), with its shortcut
  const stripTip = (item: ShellNavItem) => {
    const keys = shortcutMap[item.id];
    return keys ? (
      <span className="inline-flex items-center gap-2">
        {item.label}
        <span className="text-muted tabular-nums">{shortcutText(keys)}</span>
      </span>
    ) : (
      item.label
    );
  };
  const titleOf = (label: string, id: string) => (rail ? undefined : shortcutMap[id] ? `${label} (${shortcutText(shortcutMap[id])})` : label);

  const navItemClass = cn("relative w-full h-control flex items-center gap-2 active:bg-item-hover px-2 rounded-control text-control font-medium whitespace-nowrap cursor-pointer transition-nav", RAIL_CENTER, NAV_HIT, FOCUS_RING);
  const navLabelClass = cn("flex-1 min-w-0 truncate semi-marks text-left", WRAP_TOUCH, RAIL_SR_ONLY);
  const badge = (id: string) => {
    const n = numberOf(id);
    if (!keysShown || !n) return null;
    return (
      <span
        aria-hidden
        data-nav-num={n}
        className={cn(
          "shrink-0 ml-auto min-w-4 h-4 px-1 rounded-chip bg-raised text-chrome leading-4 text-strong tabular-nums text-center",
          `@max-[120px]/nav:absolute @max-[120px]/nav:-top-1 @max-[120px]/nav:-right-1 @max-[120px]/nav:ml-0`,
        )}
      >
        {n}
      </span>
    );
  };

  const renderNavEntry = (item: ShellNavItem) => {
    const hasChildren = Boolean(item.children?.length);
    const open = hasChildren && activeTopId === item.id;
    // A parent whose sub-item is active reads as current but keeps the fill for the sub-item (rail: the parent is all there is).
    const active = activeId === item.id || (open && !submenuVisible) || megaId === item.id;
    // the selected item: `data-nav-on` is what the one sliding mark (slideMark.tsx) moves to; its own fill is the server HTML's
    const on = { "data-nav-item": "", ...(active ? { "data-nav-on": "" } : {}) };
    const stateClass = active ? "bg-item-selected text-strong" : open ? "text-strong hover:bg-item-hover active:bg-item-hover" : "text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover";
    const expanded = hasChildren ? { "aria-expanded": open && submenuVisible } : {};
    const n = numberOf(item.id);
    const index = n ? { "data-nav-index": n } : {};
    const title = titleOf(item.label, item.id);
    const inner = (
      <>
        {item.icon ? (
          <Icon name={item.icon} size="md-control" className={cn("shrink-0", item.iconHidden && "opacity-0")} />
        ) : (
          <span className={cn("hidden w-full text-center text-control font-semibold leading-none truncate semi-marks", `@max-[120px]/nav:block`)} aria-hidden>
            {item.shortLabel ?? abbreviate(item.label)}
          </span>
        )}
        <span className={navLabelClass}>{item.label}</span>
        {/* rail: on the icon's corner, out of the way of a shortcut number while it shows */}
        <NavMark
          mark={navMark(item, open ? [] : item.children)}
          className={cn("ml-auto @max-[120px]/nav:absolute @max-[120px]/nav:-top-1 @max-[120px]/nav:-right-1 @max-[120px]/nav:ml-0", keysShown && n && "@max-[120px]/nav:opacity-0")}
        />
        {/* an open parent: its sub-items carry their own marks; the rail hides them, so the dot comes back there */}
        {open && !navMark(item) && <NavMark mark={navMark({}, item.children)} className={cn("hidden absolute -top-1 -right-1", `@max-[120px]/nav:block`)} />}
        {(hasChildren || item.mega) && !item.right && (
          <Icon name={open ? "chevronDown" : "chevron"} size="sm" className={cn("shrink-0 text-muted", `@max-[120px]/nav:hidden`)} />
        )}
        {badge(item.id)}
      </>
    );

    if (item.mega) {
      return (
        <Tooltip key={item.id} content={tip(item.label, item.id)} side="right">
          <button
            type="button"
            {...index}
            {...on}
            aria-haspopup="dialog"
            aria-expanded={megaId === item.id}
            onClick={(e) => {
              megaTrigger.current = e.currentTarget;
              setMegaId(megaId === item.id ? null : item.id);
            }}
            title={title}
            className={cn(navItemClass, stateClass, "semi-touch-rail-hit")}
          >
            {inner}
          </button>
        </Tooltip>
      );
    }

    if (item.menu) {
      return (
        <Menu
          key={item.id}
          align="left"
          label={item.label}
          items={item.menu}
          trigger={
            <Tooltip content={tip(item.label, item.id)} side="right">
              <button type="button" {...index} {...on} title={title} className={cn(navItemClass, stateClass, "semi-touch-rail-hit")}>
                {inner}
              </button>
            </Tooltip>
          }
        />
      );
    }

    if (item.href) {
      return (
        <Tooltip key={item.id} content={tip(item.label, item.id)} side="right">
          <Link
            href={item.href}
            {...index}
            {...on}
            onClick={() => onSelect?.(item.id)}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            aria-current={activeId === item.id || open ? "page" : undefined}
            {...expanded}
            title={title}
            className={cn(navItemClass, stateClass, "semi-touch-rail-hit group", Boolean(item.right) && "pr-1.5 @max-[120px]/nav:pr-2")}
          >
            {inner}
            {item.right && <span className={cn("flex items-center shrink-0 ml-auto semi-touch:relative", `@max-[120px]/nav:hidden`)}>{item.right}</span>}
          </Link>
        </Tooltip>
      );
    }

    const onClick = () => (item.onClick ? item.onClick() : onSelect?.(item.id));
    const button = (
      <button
        type="button"
        {...index}
        {...(item.right ? {} : on)}
        onClick={onClick}
        aria-current={item.onClick ? undefined : active ? "page" : undefined}
        {...expanded}
        title={title}
        className={item.right ? cn("semi-touch-rail-in flex-1 min-w-0 h-full flex items-center gap-2 text-left cursor-pointer overflow-hidden focus:outline-none semi-touch:@max-[120px]/nav:-mx-4 semi-touch:@max-[120px]/nav:px-4", RAIL_CENTER) : cn(navItemClass, stateClass, "semi-touch-rail-hit")}
      >
        {inner}
      </button>
    );
    // a trailing control next to a button can not sit inside it: the row is a div with both (the same in the rail)
    return item.right ? (
      <div key={item.id} {...on} className={cn(navItemClass, stateClass, "semi-touch:before:hidden group pr-1.5 @max-[120px]/nav:pr-2 focus-within:outline-2 focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-solid")}>
        <Tooltip content={tip(item.label, item.id)} side="right">
          {button}
        </Tooltip>
        <div className={cn("flex items-center shrink-0 ml-auto z-10", `@max-[120px]/nav:hidden`)}>{item.right}</div>
      </div>
    ) : (
      <Tooltip key={item.id} content={tip(item.label, item.id)} side="right">
        {button}
      </Tooltip>
    );
  };

  const renderChildren = (item: ShellNavItem) => {
    if (!item.children?.length || activeTopId !== item.id) return null;
    // rendered whenever the parent is open; the rail hides it with CSS (exact in the server HTML)
    return (
      <ul aria-label={item.label} className={cn("flex flex-col gap-1 ml-4 pl-2 border-l border-divider", `@max-[120px]/nav:hidden`)}>
        {item.children.map((child) => {
          const active = activeId === child.id;
          const on = { "data-nav-item": "", ...(active ? { "data-nav-on": "" } : {}) };
          const cls = cn(
            "w-full h-control semi-touch:min-h-(--semi-touch-target) flex items-center gap-2 px-2 rounded-control text-control transition-nav whitespace-nowrap cursor-pointer",
            FOCUS_RING,
            active ? "bg-item-selected text-strong font-medium" : "text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover",
          );
          return (
            <li key={child.id}>
              {child.href ? (
                <Link href={child.href} onClick={() => onSelect?.(child.id)} aria-current={active ? "page" : undefined} {...on} title={child.label} className={cls}>
                  {child.icon && <Icon name={child.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
                  <span className={cn("truncate semi-marks", WRAP_TOUCH)}>{child.label}</span>
                  <NavMark mark={navMark(child)} className="ml-auto" />
                </Link>
              ) : (
                <button type="button" onClick={() => onSelect?.(child.id)} aria-current={active ? "page" : undefined} {...on} title={child.label} className={cls}>
                  {child.icon && <Icon name={child.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
                  <span className={cn("truncate semi-marks", WRAP_TOUCH)}>{child.label}</span>
                  <NavMark mark={navMark(child)} className="ml-auto" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  const renderItems = (items: ShellNavItem[]) =>
    items.map((item) => (
      <React.Fragment key={item.id}>
        {renderNavEntry(item)}
        {renderChildren(item)}
      </React.Fragment>
    ));

  const groupSpacer = <div aria-hidden className="shrink-0 h-6 flex items-center px-2"><div className="h-px flex-1 bg-raised" /></div>;
  // the group label: `text-nav-label` (10px / 500, uppercase, normal tracking, faint), one class of its own
  const groupLabel = (
    label: string,
    icon?: IconName,
    right?: React.ReactNode,
    collapse?: { open: boolean; controlsId: string; onToggle: () => void; items: ShellNavItem[] },
  ) =>
    collapse ? (
      <div data-nav-keep="" className={cn("shrink-0 h-control semi-touch:min-h-(--semi-touch-target) flex items-center justify-between gap-1 select-none", `@max-[120px]/nav:hidden`)}>
        <button
          type="button"
          aria-expanded={collapse.open}
          aria-controls={collapse.controlsId}
          onClick={collapse.onToggle}
          className={cn(
            "flex-1 min-w-0 h-control semi-touch:min-h-(--semi-touch-target) flex items-center justify-between gap-2 px-2 rounded-control text-nav-label hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer",
            FOCUS_RING,
          )}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {icon && <Icon name={icon} size="sm" className="shrink-0" />}
            <span className={cn("truncate semi-marks text-left", WRAP_TOUCH)}>{label}</span>
          </span>
          {!collapse.open && <NavMark mark={navMark({}, collapse.items.flatMap((i) => [i, ...(i.children ?? [])]))} className="ml-auto" />}
          <Icon name={collapse.open ? "chevronDown" : "chevron"} size="sm" className="shrink-0" />
        </button>
        {right && <span className="flex items-center gap-1 shrink-0 pr-1 text-muted">{right}</span>}
      </div>
    ) : (
      <div data-nav-keep="" className={cn("shrink-0 h-control semi-touch:h-auto semi-touch:min-h-control flex items-center justify-between gap-2 px-2 py-1.5 semi-touch:py-0 select-none", `@max-[120px]/nav:hidden`)}>
        <span className="flex items-center gap-1.5 min-w-0 text-nav-label">
          {icon && <Icon name={icon} size="sm" className="shrink-0" />}
          <span className={cn("truncate semi-marks", WRAP_TOUCH)}>{label}</span>
        </span>
        {right && <span className="flex items-center gap-1 shrink-0 text-muted">{right}</span>}
      </div>
    );

  const logoTile = logo ?? (
    <span className="w-8 h-8 rounded-control bg-inverted text-on-inverted flex items-center justify-center shrink-0">
      <Icon name={logoIcon} size="md" />
    </span>
  );
  const brandClass = cn("min-w-0 flex items-center gap-2 text-left rounded-control motion-safe:active:scale-(--motion-press) @max-[120px]/nav:motion-safe:active:scale-(--motion-press-icon) transition-hover", NAV_HIT, FOCUS_RING);
  const brandName = <span className={cn("truncate semi-marks text-control font-semibold text-strong tracking-tight", `@max-[120px]/nav:hidden`)}>{productName}</span>;

  // the main action (E6): data drawn as a 32px tile with its icon and a plain label after it, or the app's own slot (one instance).
  // The row is the nav item's hit area; in the rail only the tile is left. The tile has the main button's fill, the brand's for the signature action.
  const action = isAction(mainAction) ? mainAction : null;
  const actionClass = cn(
    "group semi-touch-rail-hit w-full min-w-0 h-control flex items-center gap-2 rounded-control text-control font-medium text-strong text-left cursor-pointer transition-hover motion-safe:active:scale-(--motion-press-row) @max-[120px]/nav:motion-safe:active:scale-(--motion-press-icon)",
    "semi-touch:min-h-(--semi-touch-target)",
    NAV_HIT,
    FOCUS_RING,
    `@max-[120px]/nav:justify-center`,
  );
  const actionTile = cn(
    "w-control h-control shrink-0 rounded-control flex items-center justify-center transition-hover",
    action?.brand
      ? "bg-primary group-hover:bg-primary-hover text-on-primary" // semi-lint-allow brand-colour-use: the signature action (ShellAction.brand)
      : "bg-main-button group-hover:bg-main-button-hover text-on-main-button",
  );
  const actionInner = action && (
    <>
      <span className={actionTile}>
        <Icon name={action.icon ?? "plus"} size="md" className="shrink-0" />
      </span>
      <span className={cn("truncate semi-marks", WRAP_TOUCH, RAIL_SR_ONLY)}>{action.label}</span>
    </>
  );
  const actionNode = action ? (
    action.items?.length ? (
      <Menu
        align="left"
        items={action.items}
        label={action.label}
        trigger={
          <Tooltip content={tip(action.label)} side="right">
            <button type="button" className={actionClass}>
              {actionInner}
            </button>
          </Tooltip>
        }
      />
    ) : action.href ? (
      <Tooltip content={tip(action.label)} side="right">
        <Link
          href={action.href}
          target={action.external ? "_blank" : undefined}
          rel={action.external ? "noopener noreferrer" : undefined}
          className={actionClass}
        >
          {actionInner}
        </Link>
      </Tooltip>
    ) : (
      <Tooltip content={tip(action.label)} side="right">
        <button type="button" onClick={action.onClick} className={actionClass}>
          {actionInner}
        </button>
      </Tooltip>
    )
  ) : mainAction !== undefined && mainAction !== null ? (
    <SlotHost slot={mainAction as ShellSlot} state={slotState} />
  ) : null;

  const ctaClass = cn(
    "semi-touch-rail-hit shrink-0 w-full h-control px-2 rounded-control bg-subtle-button hover:bg-item-hover active:bg-item-hover border border-outline-line text-strong flex items-center gap-2 text-control font-medium transition-hover cursor-pointer",
    NAV_HIT,
    FOCUS_RING,
    `@max-[120px]/nav:px-0 @max-[120px]/nav:justify-center`,
  );
  const ctaInner = primaryCta && (
    <>
      <Icon name={primaryCta.icon} size="md-control" className="shrink-0" />
      <span className={navLabelClass}>{primaryCta.label}</span>
    </>
  );

  // backward compatible: an app that set mobileTabIds keeps its tab bar; the drawer is the default only when neither is set
  const tabs = mobileNav ? mobileNav === "tabs" : Boolean(mobileTabIds);
  const pinnedItems = tabs
    ? mobileTabIds
      ? mobileTabIds.map((id) => navItems.find((i) => i.id === id)).filter((x): x is ShellNavItem => Boolean(x))
      : navItems.slice(0, navItems.length > 6 ? 5 : 6)
    : [];
  const hasMoreSheet = tabs && navItems.length > pinnedItems.length;
  // the "Menu" sheet blocks the page: Back closes it
  useHistoryLayer(hasMoreSheet && moreOpen, () => setMoreOpen(false));
  // the More sheet is a dialog that leaves the tab bar usable (it ends above it): not modal, so no trap and no lock; focus goes in, Escape closes
  const moreRef = useRef<HTMLDivElement>(null);
  useDialog(moreRef, hasMoreSheet && moreOpen, () => setMoreOpen(false), { modal: false, history: false });
  // the tab bar has no sub-items on screen: a tab shows a dot for theirs, the "Menu" tab one for the routes behind it
  const mobileTabs: MobileTabItem[] = pinnedItems.map((i) => ({ id: i.id, icon: i.icon ?? "box", title: i.label, shortTitle: i.shortLabel, href: i.href, ...navMark(i, i.children) }));
  const moreHasMark = allItems.some((i) => !pinnedItems.includes(i) && navMark(i, i.children));

  const headerConf = header || {};
  const accountSlot = headerConf.account;

  // ─── Phones under the tab bar (C-105): no header bar, shellPhone.tsx ─────────────────────────────────────────
  const [phoneStore] = useState(() => new ShellPhoneStore());
  // the store's phone range follows the window
  useEffect(() => subscribePhone(phoneStore.place), [phoneStore]);
  const themed = useOptionalTheme() !== null;
  const given = (v: unknown) => v !== undefined && v !== null && v !== false;
  const hasActions = given(headerConf.right) || given(headerConf.actions);
  const hasAccount = !given(headerConf.right) && given(accountSlot);
  // the account area (`settingsId` and all under it) says who is signed in, in the header from md (C-185)
  const headerPerson = hasAccount && isAccount(accountSlot) && activeTopId === settingsId && allItems.some((i) => i.id === settingsId) ? accountSlot : null;
  // only nav items: what a phone under the tab bar can reach (the bar and its Menu sheet)
  const settingsItem = navItems.find((i) => i.id === settingsId);
  const namedHome = homeId === false ? settingsItem : homeId === undefined ? navItems[0] : navItems.find((i) => i.id === homeId);
  const homeItem = namedHome ?? navItems[0];
  const homeMissing = tabs && headerOn && (hasActions || hasAccount) && !namedHome;
  useEffect(() => {
    if (homeMissing && process.env.NODE_ENV !== "production")
      console.warn(`@semi/ui AppShell: no home screen for the header's actions on phones (${homeId === false ? `homeId={false} and no nav item "${settingsId}"` : `homeId "${homeId}" is not a nav item`}). They go on the first nav item; set homeId.`);
  }, [homeMissing, homeId, settingsId]);
  // the parent crumb, on a screen deeper than a nav item; a default trail's group is not a parent
  const from = header && header.crumbs ? 0 : sections.concat(pinned ? [pinned] : []).find((g) => g.items.some((i) => i.id === activeTopId))?.label ? 1 : 0;
  const parentCrumb = headerOn ? crumbs.slice(from, -1).reverse().find((c) => c.href) : undefined;
  const pageMotionOffered = usePageMotionAvailable();
  // "Giao diện" (theme, the app's preferences, the page change switch) is an item of Settings on every device; the avatar menu keeps account things.
  // An app with no Settings keeps one item "Giao diện" in the avatar menu that opens the same screen in a dialog.
  const onSettings = !record && activeId === settingsItem?.id;
  const appearanceOffered =
    hasAccount && isAccount(accountSlot) && Boolean((accountSlot.theme !== false && themed) || accountSlot.preferences?.length || pageMotionOffered);
  const appearance: AppearanceConfig | null = appearanceOffered && isAccount(accountSlot) ? { theme: accountSlot.theme, preferences: accountSlot.preferences } : null;
  const [appearanceDialog, setAppearanceDialog] = useState(false);
  const openAppearance = useCallback(() => setAppearanceDialog(true), []);
  const appearanceHome = useMemo(() => (appearanceOffered ? { settings: Boolean(settingsItem), open: openAppearance } : null), [appearanceOffered, settingsItem, openAppearance]);
  const phone = ((): ShellPhone | null => {
    if (!tabs || !headerOn) return null;
    const withAccount = hasAccount && !settingsItem;
    const onHome = !record && activeId === homeItem?.id && (hasActions || withAccount);
    return {
      store: phoneStore,
      back: parentCrumb?.href ? { href: parentCrumb.href, label: parentCrumb.label } : null,
      take: onHome ? (withAccount ? ["actions", "account"] : ["actions"]) : null,
      account: hasAccount && onSettings ? (fallback) => (isAccount(accountSlot) ? <AccountRow {...accountSlot} settingsHref={settingsItem?.href} /> : <ShellAccountSlot fallback={fallback} />) : null,
    };
  })();
  // without the tab bar, a phone's Settings list still opens with the account card (the header keeps its avatar menu)
  const drawerAccount =
    !tabs && headerOn && isAccount(accountSlot) && !record && settingsItem && activeId === settingsItem.id ? (
      <AccountRow {...accountSlot} settingsHref={settingsItem.href} />
    ) : null;
  // `header.floatAction`: from md an icon button in the nav's strip, below md a float button (floatDock.tsx)
  const floating = headerOn ? headerConf.floatAction : undefined;
  // the header's own nodes (actions, account) are drawn in the strip from md; `right` is the app's own and stays in the header
  const stripHeader = headerOn && !given(headerConf.right) && (given(headerConf.actions) || given(accountSlot));
  const hasStrip = tools.length > 0 || toolsMenu.length > 0 || Boolean(floating) || stripHeader || systemItems.length > 0;
  const headerHome = useMemo(() => ({ store: phoneStore, hidden: tabs }), [phoneStore, tabs]);
  const accountPlace = width === null || width === "phone" ? null : rail ? "rail" : "row";
  const middleSlot = headerConf.middle !== undefined && headerConf.middle !== null ? <SlotHost slot={headerConf.middle} state={slotState} /> : undefined;

  return (
    <AppShellContext.Provider value={{ submenuVisible: layoutSubmenu, rail: layoutRail, shortcuts: shortcutMap }}>
      <RecordCrumbContext.Provider value={recordValue}>
        <ShellTitleContext.Provider value={header === false ? null : shellBridge}>
        <LargeTitleScope>
        <ShellScreen ground={phone ? "panel" : "app"} />
        <PageActionsProvider>
          <InlineScript code={navScript(storageKey)} />
          <style dangerouslySetInnerHTML={{ __html: navWidthCss(railBelow, railWidth) }} />
          <div data-semi="AppShell" data-app-shell="" className={cn(SHELL_OUTER, "relative")}>
            {/* md: the expanded nav is a layer over the page. The rail keeps its place, so the page does not move; a tap outside closes it */}
            {layerOpen && <div aria-hidden data-semi-nav-scrim="" onClick={() => setLayer(false)} className="absolute inset-0 z-drawer bg-overlay" />}
            {layerOpen && <div aria-hidden data-semi-nav-space="" className="shrink-0" style={{ width: railWidth }} />}
            {/* The nav panel (md+): its width is CSS (above), what the rail hides is a container query on it. Any empty area of it toggles it (B4) */}
            <aside
              ref={asideRef}
              id={asideId}
              aria-label={productName}
              data-semi-nav-panel=""
              data-semi-nav-layer={layerOpen ? "" : undefined}
              onClickCapture={onNavClickCapture}
              onClick={onNavClick}
              style={{ ["--semi-nav-pad" as string]: `max(0px, calc((${railWidth}px - var(--spacing-control)) / 2))` }}
              className={cn(SHELL_NAV, layerOpen && "absolute z-[calc(var(--z-drawer)+1)] top-[max(0.5rem,env(safe-area-inset-top))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))]")}
            >
              <div className="semi-touch-rail-top shrink-0 px-(--semi-nav-pad) pt-4 flex flex-col gap-4">
                {/* Logo + collapse toggle (in the rail at lg+ the logo expands it) */}
                <div className={cn("h-control semi-touch:min-h-(--semi-touch-target) flex items-center justify-between gap-2 shrink-0", RAIL_CENTER)}>
                  {rail && canToggle ? (
                    <Tooltip content={t.expandMenu} side="right">
                      <button ref={expandBtn} type="button" onClick={toggleCollapsed} aria-label={t.expandMenu} aria-expanded={false} aria-controls={asideId} className={cn(brandClass, "cursor-pointer")}>
                        {logoTile}
                      </button>
                    </Tooltip>
                  ) : firstItem?.href ? (
                    <Link href={firstItem.href} onClick={() => onSelect?.(firstItem.id)} className={brandClass} aria-label={productName}>
                      {logoTile}
                      {brandName}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => firstItem && onSelect?.(firstItem.id)} className={cn(brandClass, "cursor-pointer")} aria-label={productName}>
                      {logoTile}
                      {brandName}
                    </button>
                  )}
                  <button
                    ref={collapseBtn}
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label={t.collapseMenu}
                    aria-expanded
                    aria-controls={asideId}
                    title={t.collapseMenu}
                    className={cn(
                      "w-control h-control semi-touch:size-(--semi-touch-target) rounded-control flex items-center justify-center text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover shrink-0 cursor-pointer",
                      FOCUS_RING,
                      `@max-[120px]/nav:hidden`,
                    )}
                  >
                    <Icon name="sidebar" size="lg" className="icon-unset-4" />
                  </button>
                </div>

                {(actionNode || primaryCta) && (
                  <div className="semi-touch-rail flex flex-col gap-2">
                    {actionNode}
                    {primaryCta && (
                      <Tooltip content={tip(primaryCta.label)} side="right">
                        {primaryCta.href ? (
                          <Link
                            href={primaryCta.href}
                            target={primaryCta.external ? "_blank" : undefined}
                            rel={primaryCta.external ? "noopener noreferrer" : undefined}
                            title={rail ? undefined : primaryCta.label}
                            className={ctaClass}
                          >
                            {ctaInner}
                          </Link>
                        ) : (
                          <button type="button" onClick={primaryCta.onClick} title={rail ? undefined : primaryCta.label} className={ctaClass}>
                            {ctaInner}
                          </button>
                        )}
                      </Tooltip>
                    )}
                  </div>
                )}

                {navSearch && <div className={cn("relative", `@max-[120px]/nav:hidden`)}>{navSearch}</div>}
              </div>

              {/* Scrollable nav: sections, then the pinned group; the padding keeps the rail's corner badges visible */}
              <div ref={navScroller} {...selMark.hostProps} className="semi-touch-rail-top relative isolate flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden px-(--semi-nav-pad) py-4">
                {selMark.mark}
                {mainSections.map((section, idx) => {
                  if (!section.loading && (!section.items || section.items.length === 0)) return null;
                  const open = isSectionOpen(section, idx);
                  const navId = `${asideId}-sec-${idx}`;
                  // a divider between the groups that are drawn (a section the system items emptied leaves none)
                  const first = !mainSections.slice(0, idx).some((x) => x.loading || x.items?.length);
                  return (
                    <React.Fragment key={section.label ?? idx}>
                      {!first && groupSpacer}
                      {section.label &&
                        !section.hideLabel &&
                        groupLabel(
                          section.label,
                          section.icon,
                          section.right,
                          section.collapsible ? { open, controlsId: navId, onToggle: () => toggleSection(section, idx), items: section.items } : undefined,
                        )}
                      <nav
                        id={section.collapsible ? navId : undefined}
                        aria-label={section.label ?? (idx === 0 ? t.mainMenu : `Menu ${idx + 1}`)}
                        className={cn("semi-touch-rail flex-col gap-1", open ? "flex" : "hidden @max-[120px]/nav:flex")}
                      >
                        {section.loading
                          ? Array.from({ length: section.loadingCount ?? 5 }, (_, i) => (
                              <div key={i} className={cn("w-full h-control semi-touch:min-h-(--semi-touch-target) flex items-center gap-2 px-2 rounded-control", RAIL_CENTER)} aria-hidden>
                                <div className="w-4 h-4 rounded-chip shimmer shrink-0" />
                                <div className={cn("h-3 rounded-chip shimmer", `@max-[120px]/nav:hidden`)} style={{ width: `${55 + ((i * 19) % 35)}%` }} />
                              </div>
                            ))
                          : renderItems(section.items)}
                      </nav>
                    </React.Fragment>
                  );
                })}
                {pinned && pinned.items.length > 0 && (
                  <>
                    {mainSections.some((x) => x.loading || x.items?.length) && groupSpacer}
                    {groupLabel(pinned.label)}
                    <nav aria-label={pinned.label} className="semi-touch-rail flex flex-col gap-1">
                      {renderItems(pinned.items)}
                    </nav>
                  </>
                )}
              </div>

              {/* Pinned bottom slot (above tools): stays visible while the nav sections scroll above it */}
              {navFooter && (
                <div
                  data-semi-nav-footer=""
                  data-nav-keep=""
                  className={cn(
                    "shrink-0 px-(--semi-nav-pad) pt-3 border-t border-divider",
                    hasStrip ? "pb-2" : "pb-4",
                  )}
                >
                  {navFooter}
                </div>
              )}

              {/* The strip (B1, E5): the account, the system items (Settings), the assistant, the app's actions (search…), the tools and the ••• menu, at most 5 slots; pinned, never scrolls */}
              {hasStrip && (
                <NavStrip
                  tools={tools}
                  toolsMenu={toolsMenu}
                  system={systemItems}
                  activeId={activeId}
                  activeTopId={activeTopId}
                  tipOf={stripTip}
                  indexOf={numberOf}
                  keysShown={keysShown}
                  reserve={stripHeader ? { account: given(accountSlot), actions: given(headerConf.actions) } : undefined}
                  fixedSlots={(stripHeader && given(accountSlot) ? 1 : 0) + (stripHeader && given(headerConf.actions) ? 1 : 0)}
                  float={floating}
                  store={phoneStore}
                  rail={rail}
                  asideRef={asideRef}
                  onSelect={onSelect}
                />
              )}
            </aside>

            {/* Phone top bar without a route header: menu button + brand (drawer mode) */}
            {!headerOn && !tabs && (
              <div className="md:hidden shrink-0 flex items-center gap-2 h-14 px-2 pt-[env(safe-area-inset-top)] box-content bg-app">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label={t.openMenu}
                  aria-haspopup="dialog"
                  aria-expanded={drawerOpen}
                  className={cn("w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control flex items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
                >
                  <Icon name="menu" size="lg" />
                </button>
                {logoTile}
                <span className="flex-1 min-w-0 truncate semi-marks text-ui font-semibold text-strong tracking-tight">{productName}</span>
              </div>
            )}

            {/* The content column: the route header, then the content card */}
            {/* data-density-view: the column is the screen, so the density audit counts the content card as the page
                panel (page panel › card › tile), not as a frame inside the column */}
            <div data-density-view="" data-shell-column="" inert={layerOpen || undefined} data-shell-title={headerOn ? "" : undefined} data-shell-parent={parentTrail ? "" : undefined} data-record={tabs && record ? "" : undefined} data-deeper={phone?.back ? "" : undefined} data-shell-record={record ? "" : undefined} data-shell-deeper={parentCrumb ? "" : undefined} className={cn(SHELL_COLUMN, !headerOn && "max-sm:pt-2", phone && "max-md:relative max-md:bg-panel max-md:pt-[env(safe-area-inset-top)]")}>
              {headerOn && (
                <AppearanceHomeContext.Provider value={appearanceHome}>
                <AccountPlaceContext.Provider value={accountPlace}>
                <ShellHeaderContext.Provider value={headerHome}>
                <HeaderAccountContext.Provider value={headerPerson}>
                <RouteHeader
                  crumbs={trailCrumbs}
                  className="max-md:pt-[env(safe-area-inset-top)] max-md:box-content"
                  onMenu={tabs ? undefined : () => setDrawerOpen(true)}
                  menuExpanded={drawerOpen}
                  left={headerConf.left !== undefined && headerConf.left !== null ? <SlotHost slot={headerConf.left} state={slotState} /> : undefined}
                  middle={
                    headerConf.banner ? (
                      // the banner covers the centre only while it shows: closed (or not yet read), the app's middle is back
                      <RouteHeaderBanner {...headerConf.banner} placement="header" fallback={middleSlot} />
                    ) : (
                      middleSlot
                    )
                  }
                  right={headerConf.right !== undefined && headerConf.right !== null ? <SlotHost slot={headerConf.right} state={slotState} /> : undefined}
                  actions={headerConf.actions !== undefined && headerConf.actions !== null ? <SlotHost slot={headerConf.actions} state={slotState} /> : undefined}
                  account={
                    accountSlot === undefined || accountSlot === null
                      ? undefined
                      : isAccount(accountSlot)
                        ? accountSlot
                        : <SlotHost slot={accountSlot as ShellSlot} state={slotState} />
                  }
                />
                </HeaderAccountContext.Provider>
                </ShellHeaderContext.Provider>
                </AccountPlaceContext.Provider>
                </AppearanceHomeContext.Provider>
              )}
              {/* an app with no Settings: the avatar menu's one item "Giao diện" opens this */}
              {appearanceDialog && !settingsItem && (
                <Modal open onClose={() => setAppearanceDialog(false)} title={t.appearance} maxWidth="max-w-md" autoFocusFirstField={false}>
                  <AppearanceContext.Provider value={appearance}>
                    <AppearancePane heading={false} />
                  </AppearanceContext.Provider>
                </Modal>
              )}
              {/* tabs mode: --semi-bottom-bar is the tab bar's height below md, so sticky bottom bars inside (WorkspaceLayout's
                  main action) sit above it, and --semi-bottom-pad drops their own safe-area padding (the tab bar already covers it);
                  TAB_BAR_PAD only pads the end of the scroll. A non-modal sheet over it (#247): styles/base-global.css */}
              <main
                id="main"
                ref={scrollFade}
                data-fade-inset=""
                data-shell-card=""
                data-page={page}
                className={cn(
                  SHELL_CARD,
                  page === "fixed" ? "overflow-hidden" : "overflow-y-auto",
                  tabs && TAB_BAR_PAD,
                  tabs && "max-md:[--semi-bottom-bar:calc(4rem+env(safe-area-inset-bottom))] max-md:[--semi-bottom-pad:1rem]",
                )}
              >
                <div data-shell-container="" data-shell-flush={flush ? "" : undefined} className={cn(flush ? "flex-1 min-w-0 min-h-0 w-full flex flex-col" : SHELL_CONTAINER, page === "fixed" && "min-h-0", containerClassName)}>
                  {/* below md the header's centre is hidden: its banner is in the page content, under the title (the first row of
                      a page without one), as are the actions of a `PageActions` with no slot of the page's */}
                  <BelowTitleContext.Provider value={phoneStore}>
                    {headerOn && headerConf.banner && (
                      <MovesBelowTitle part="banner">
                        <RouteHeaderBanner {...headerConf.banner} placement="inline" />
                      </MovesBelowTitle>
                    )}
                    <MovesBelowTitle part="page-actions">
                      <PageActionsSlot className="empty:hidden ml-auto mb-2 sticky top-0 z-sticky" />
                    </MovesBelowTitle>
                    <AppearanceContext.Provider value={settingsItem && onSettings ? appearance : null}>
                      <ShellPhoneContext.Provider value={phone}>
                        <DrawerAccountContext.Provider value={drawerAccount}>
                          <ShellFallback />
                          {children}
                          <AppearanceFlat />
                        </DrawerAccountContext.Provider>
                      </ShellPhoneContext.Provider>
                    </AppearanceContext.Provider>
                  </BelowTitleContext.Provider>
                </div>
              </main>
              <ShellPhoneContext.Provider value={phone}>
                <ShellBar />
              </ShellPhoneContext.Provider>
            </div>

            {megaItem?.mega && (
              <MegaMenu
                open
                onClose={() => setMegaId(null)}
                anchorRef={asideRef}
                triggerRef={megaTrigger}
                label={megaItem.label}
                columns={megaItem.mega.columns}
                seeAll={megaItem.mega.seeAll}
                onNavigate={onSelect}
              />
            )}

            {drawerOpen && (
              <PhoneDrawer
                productName={productName}
                logoTile={logoTile}
                action={action}
                navSearch={navSearch}
                navFooter={navFooter}
                sections={sections}
                isSectionOpen={isSectionOpen}
                onToggleSection={toggleSection}
                pinned={pinned}
                tools={tools}
                toolsMenu={toolsMenu}
                activeId={activeId}
                activeTopId={activeTopId}
                onSelect={onSelect}
                onClose={() => setDrawerOpen(false)}
              />
            )}

            {/* tabs mode: the bottom sheet when the app has more routes than fit on MobileTabBar */}
            {hasMoreSheet && moreOpen && (
              // above a record screen (DetailOverlay), ending at the tab bar, which stays
              <div ref={moreRef} data-more-sheet="" role="dialog" aria-label={productName} className="md:hidden fixed inset-x-0 top-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-[calc(var(--z-modal)+1)] bg-overlay backdrop-blur-sm flex flex-col justify-end" onClick={() => setMoreOpen(false)}>
                <div ref={scrollFade} className="bg-panel border-t border-line rounded-t-panel p-4 max-h-[75dvh] overflow-y-auto space-y-3" role="presentation" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between px-1">
                    <span className="font-display text-lead font-semibold text-strong">{productName}</span>
                    <button
                      type="button"
                      onClick={() => setMoreOpen(false)}
                      aria-label={t.close}
                      className="w-control h-control semi-touch:size-(--semi-touch-target) rounded-full bg-tint hover:bg-tint-hover active:bg-tint-hover flex items-center justify-center text-muted hover:text-strong transition-hover motion-safe:active:scale-(--motion-press-icon)"
                    >
                      <Icon name="close" size="sm" className="icon-unset-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {navItems.map((item, at) => {
                      const cls = cn(
                        "flex items-center gap-2.5 h-10 semi-touch:min-h-(--semi-touch-target) px-3 rounded-card text-ui font-medium transition-hover",
                        activeTopId === item.id ? "bg-item-selected text-strong" : "bg-tint text-body hover:bg-tint-hover active:bg-tint-hover hover:text-strong",
                      );
                      const pick = () => {
                        onSelect?.(item.id);
                        setMoreOpen(false);
                      };
                      return item.href ? (
                        <Link key={item.id} href={item.href} onClick={pick} className={cls} data-autofocus={at === 0 ? "" : undefined}>
                          {item.icon && <Icon name={item.icon} size="md" className="text-muted shrink-0" />}
                          <span className="truncate semi-marks">{item.label}</span>
                          <NavMark mark={navMark(item, item.children)} className="ml-auto" />
                        </Link>
                      ) : (
                        <button key={item.id} type="button" onClick={pick} className={cls} data-autofocus={at === 0 ? "" : undefined}>
                          {item.icon && <Icon name={item.icon} size="md" className="text-muted shrink-0" />}
                          <span className="truncate semi-marks">{item.label}</span>
                          <NavMark mark={navMark(item, item.children)} className="ml-auto" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {floating && (
              <Suspense fallback={null}>
                <MainFloat action={floating} />
              </Suspense>
            )}

            {tabs && (
              <MobileTabBar
                tabs={mobileTabs}
                active={activeTopId}
                onSelect={onSelect}
                moreOpen={moreOpen}
                onToggleMore={hasMoreSheet ? () => setMoreOpen((v) => !v) : undefined}
                moreDot={moreHasMark}
              />
            )}
          </div>
        </PageActionsProvider>
        </LargeTitleScope>
        </ShellTitleContext.Provider>
      </RecordCrumbContext.Provider>
    </AppShellContext.Provider>
  );
}

type DrillRow = { id: string; label: React.ReactNode; href?: string; icon?: IconName; external?: boolean; onSelect?: () => void; disabled?: boolean; checked?: boolean; count?: number; dot?: boolean };

/** A `menu` as drawer rows (hidden items left out). */
const menuRows = (id: string, items: MenuItem[], icon?: IconName): DrillRow[] =>
  items
    .filter((c) => !c.hidden)
    .map((c, i) => ({ id: `${id}-${i}`, label: c.label, href: c.href, icon: c.icon ?? icon, onSelect: c.onSelect, disabled: Boolean(c.disabled), checked: c.checked }));
type DrillLevel = { id: string; label: string; rows: DrillRow[]; seeAll?: { href: string; label?: string } };

/** Phones: the full-screen menu. Same groups as the sidebar; sub-items and mega menus open as a level with a back row. */
function PhoneDrawer({
  productName,
  logoTile,
  action: create,
  navSearch,
  navFooter,
  sections,
  isSectionOpen,
  onToggleSection,
  pinned,
  tools: utilities,
  toolsMenu,
  activeId,
  activeTopId,
  onSelect,
  onClose,
}: {
  productName: string;
  logoTile: React.ReactNode;
  action: ShellAction | null;
  navSearch?: React.ReactNode;
  navFooter?: React.ReactNode;
  sections: ShellNavSection[];
  isSectionOpen: (section: ShellNavSection, idx: number) => boolean;
  onToggleSection: (section: ShellNavSection, idx: number) => void;
  pinned?: ShellPinned;
  tools: ShellTool[];
  toolsMenu: MenuItem[];
  activeId: string;
  activeTopId: string;
  onSelect?: (id: string) => void;
  onClose: () => void;
}) {
  const t = useSemiLocale();
  const drawerId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const navSearchRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<DrillLevel | null>(null);
  // the row that opened the level: focus returns to it on the way back
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const back = () => setLevel(null);
  // Escape steps back a level; the browser's Back closes the whole menu (levels are not history: the header's ‹ moves)
  const { titleId } = useDialog(ref, true, () => (level ? back() : onClose()), { history: false });
  useHistoryLayer(true, onClose);
  // a non-modal sheet is open: the menu goes after it on body, above it and under any dialog opened from here
  const [over] = useState(sheetCovers);
  // Close the drawer when a link inside navSearch is clicked (even if activeId does not change, e.g. /icons/?q=…).
  useEffect(() => {
    const el = navSearchRef.current;
    if (!el) return;
    const onLinkClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest("a")) onClose();
    };
    el.addEventListener("click", onLinkClick);
    return () => el.removeEventListener("click", onLinkClick);
  }, [onClose, level]);
  // a new level gets focus on its first row, so a screen reader hears where it went; back at the root, the row that
  // opened it gets focus again
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // the level's first enabled row, or its back button when every row is disabled (focus never drops to the body)
    const target = level
      ? (root.querySelector<HTMLElement>("[data-drawer-row-level]:not(:disabled)") ?? root.querySelector<HTMLElement>("[data-drawer-back]"))
      : returnTo ? root.querySelector<HTMLElement>(`[data-drawer-row="${CSS.escape(returnTo)}"]`) : null;
    target?.focus({ preventScroll: true });
  }, [level, returnTo]);
  const open = (l: DrillLevel) => {
    setReturnTo(l.id);
    setLevel(l);
  };

  const row = cn(
    // semi-lint-allow height-token: the drawer menu row is a 48px touch row (one size class above 44 on a phone)
    "w-full flex items-center gap-3 min-h-12 semi-touch:min-h-[max(--spacing(12),var(--semi-touch-target))] px-3 rounded-control text-ui font-medium text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer",
    FOCUS_RING,
  );
  // A parent with its own page keeps it reachable: "Tất cả <label>" is the first row of its level.
  const levelOf = (it: ShellNavItem | ShellTool): DrillLevel | null => {
    if (!("children" in it || "mega" in it || it.menu)) return null;
    const nav = it as ShellNavItem;
    const rows: DrillRow[] | null = nav.children?.length ? nav.children : nav.mega ? nav.mega.columns.flatMap((c) => c.items) : it.menu ? menuRows(it.id, it.menu) : null;
    if (!rows) return null;
    const self: DrillRow[] = it.href ? [{ id: it.id, label: t.allOf(it.label), href: it.href, external: it.external }] : [];
    return { id: it.id, label: it.label, rows: [...self, ...rows], seeAll: nav.mega?.seeAll };
  };
  const go = (id: string) => {
    onSelect?.(id);
    onClose();
  };

  const renderRow = (it: ShellNavItem) => {
    const on = activeTopId === it.id;
    const drill = levelOf(it);
    const icon = it.icon && <Icon name={it.icon} size="md" className={cn("icon-unset-5 text-muted shrink-0", it.iconHidden && "opacity-0")} />;
    // the drawer's root shows no sub-items: an item speaks for theirs
    const mark = <NavMark mark={navMark(it, it.children)} />;
    return (
      <li key={it.id}>
        {drill ? (
          <button type="button" data-drawer-row={it.id} className={cn(row, on && "bg-item-selected")} onClick={() => open(drill)} aria-current={on ? "page" : undefined}>
            {icon}
            <span className="flex-1 min-w-0 truncate semi-marks text-left">{it.label}</span>
            {mark}
            <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />
          </button>
        ) : it.href ? (
          <Link
            href={it.href}
            target={it.external ? "_blank" : undefined}
            rel={it.external ? "noopener noreferrer" : undefined}
            onClick={() => go(it.id)}
            className={cn(row, on && "bg-item-selected")}
            aria-current={on ? "page" : undefined}
          >
            {icon}
            <span className="flex-1 min-w-0 truncate semi-marks">{it.label}</span>
            {mark}
          </Link>
        ) : (
          <button
            type="button"
            className={cn(row, on && !it.onClick && "bg-item-selected")}
            onClick={() => (it.onClick ? it.onClick() : go(it.id))}
            aria-current={on && !it.onClick ? "page" : undefined}
          >
            {icon}
            <span className="flex-1 min-w-0 truncate semi-marks text-left">{it.label}</span>
            {mark}
          </button>
        )}
      </li>
    );
  };

  const menu = (
    <div ref={ref} data-control-size="regular" role="dialog" aria-modal="true" aria-labelledby={titleId} data-over-sheet={over ? "" : undefined} className={cn("md:hidden fixed inset-0 bg-panel flex flex-col pt-[env(safe-area-inset-top)]", over ? "z-modal text-body" : "z-drawer")}>
      <div className="flex items-center gap-2 h-14 px-2 shrink-0">
        {level ? (
          <button type="button" data-drawer-back="" onClick={back} className={cn("flex items-center gap-2 h-11 semi-touch:min-h-(--semi-touch-target) px-2 rounded-control text-ui font-semibold text-strong hover:bg-tint transition-hover cursor-pointer min-w-0", FOCUS_RING)}>
            <Icon name="back" size="sm" className="icon-unset-5 shrink-0" />
            <span id={titleId} className="truncate semi-marks">
              {level.label}
            </span>
            <span className="sr-only">, {t.back}</span>
          </button>
        ) : (
          <span className="flex items-center gap-2 px-2 min-w-0">
            {logoTile}
            <span id={titleId} className="truncate semi-marks text-ui font-semibold text-strong tracking-tight">
              {productName}
            </span>
          </span>
        )}
        <button type="button" onClick={onClose} aria-label={t.closeMenu} className={cn("ml-auto w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-strong hover:bg-tint transition-hover motion-safe:active:scale-(--motion-press-icon) cursor-pointer", FOCUS_RING)}>
          <Icon name="close" size="sm" className="icon-unset-5" />
        </button>
      </div>

      <div ref={scrollFade} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 pb-3 flex flex-col gap-4">
        {level ? (
          <ul className="flex flex-col gap-0.5">
            {level.rows.map((c) => {
              const on = !c.onSelect && c.id === activeId;
              const props = {
                "data-drawer-row-level": "",
                "aria-current": on ? ("page" as const) : undefined,
                className: cn(row, on && "bg-item-selected", "disabled:opacity-40"),
              };
              const body = (
                <>
                  {c.icon && <Icon name={c.icon} size="md" className="icon-unset-5 text-muted shrink-0" />}
                  <span className="flex-1 min-w-0 truncate semi-marks text-left">{c.label}</span>
                  <NavMark mark={navMark(c)} />
                  {c.checked && <Icon name="check" size="xs" className="icon-unset-4 text-strong shrink-0" />}
                </>
              );
              return (
                <li key={c.id}>
                  {c.href ? (
                    <Link href={c.href} target={c.external ? "_blank" : undefined} rel={c.external ? "noopener noreferrer" : undefined} onClick={() => go(c.id)} {...props}>
                      {body}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={c.disabled}
                      aria-pressed={c.checked}
                      onClick={() => {
                        if (!c.onSelect) return go(c.id);
                        onClose();
                        c.onSelect();
                      }}
                      {...props}
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
            {level.seeAll && (
              <li>
                <Link href={level.seeAll.href} onClick={onClose} className={cn(row, "text-strong")}>
                  <span className="flex-1">{level.seeAll.label ?? t.seeAll}</span>
                  <Icon name="arrowRight" size="md" className="shrink-0" />
                </Link>
              </li>
            )}
          </ul>
        ) : (
          <>
            {create &&
              (create.items?.length ? (
                // one accent row that opens what can be created as a level (tiles repeated the nav's own names)
                <button
                  type="button"
                  data-drawer-row="__create"
                  onClick={() =>
                    open({
                      id: "__create",
                      label: create.label,
                      rows: menuRows("__create", create.items!, "plus"),
                    })
                  }
                  className={cn("mx-1 flex items-center gap-2 h-11 semi-touch:min-h-(--semi-touch-target) px-3 rounded-control text-ui font-semibold transition-hover motion-safe:active:scale-(--motion-press) cursor-pointer", createFill(create), FOCUS_RING)}
                >
                  <Icon name={create.icon ?? "plus"} size="md" className="shrink-0" />
                  <span className="flex-1 text-left">{create.label}</span>
                  <Icon name="chevron" size="sm" className="icon-unset-4 shrink-0" />
                </button>
              ) : create.href ? (
                <Link
                  href={create.href}
                  target={create.external ? "_blank" : undefined}
                  rel={create.external ? "noopener noreferrer" : undefined}
                  onClick={onClose}
                  className={cn("mx-1 flex items-center justify-center gap-2 h-11 semi-touch:min-h-(--semi-touch-target) rounded-control text-ui font-semibold transition-hover motion-safe:active:scale-(--motion-press)", createFill(create), FOCUS_RING)}
                >
                  <Icon name={create.icon ?? "plus"} size="md" />
                  {create.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    create.onClick?.();
                  }}
                  className={cn("mx-1 flex items-center justify-center gap-2 h-11 semi-touch:min-h-(--semi-touch-target) rounded-control text-ui font-semibold transition-hover motion-safe:active:scale-(--motion-press) cursor-pointer", createFill(create), FOCUS_RING)}
                >
                  <Icon name={create.icon ?? "plus"} size="md" />
                  {create.label}
                </button>
              ))}
            {navSearch && <div ref={navSearchRef} className="relative px-1">{navSearch}</div>}
            {sections.map((s, idx) => {
              if (!s.items?.length) return null;
              const open = isSectionOpen(s, idx);
              const listId = `${drawerId}-sec-${idx}`;
              return (
                <nav key={s.label ?? idx} data-page-turn="" aria-label={s.label ?? (idx === 0 ? t.mainMenu : `Menu ${idx + 1}`)}>
                  {s.label && !s.hideLabel && (s.collapsible ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? listId : undefined}
                      onClick={() => onToggleSection(s, idx)}
                      className={cn("w-full flex items-center justify-between gap-2 semi-touch:min-h-(--semi-touch-target) px-3 py-2 rounded-control text-control font-medium text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {s.icon && <Icon name={s.icon} size="md-control" className="shrink-0" />}
                        <span className="truncate semi-marks">{s.label}</span>
                      </span>
                      <Icon name={open ? "chevronDown" : "chevron"} size="sm" className="shrink-0" />
                    </button>
                  ) : idx > 0 ? (
                    <div className="px-3 pb-1 text-chrome font-medium text-muted">{s.label}</div>
                  ) : null)}
                  {open && <ul id={s.collapsible ? listId : undefined} className="flex flex-col gap-0.5">{s.items.map(renderRow)}</ul>}
                </nav>
              );
            })}
            {pinned && pinned.items.length > 0 && (
              <nav data-page-turn="" aria-label={pinned.label}>
                <div className="px-3 pb-1 text-chrome font-medium text-muted">{pinned.label}</div>
                <ul className="flex flex-col gap-0.5">{pinned.items.map(renderRow)}</ul>
              </nav>
            )}
          </>
        )}
      </div>

      {!level && (navFooter || utilities.length > 0 || toolsMenu.length > 0) && (
        <div
          data-semi-nav-footer=""
          className="shrink-0 border-t border-divider p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col gap-2"
        >
          {navFooter && (
            <div
              role="presentation"
              className="px-1"
              onClick={(e) => {
                if ((e.target as HTMLElement | null)?.closest("a, button")) onClose();
              }}
            >
              {navFooter}
            </div>
          )}
          {(utilities.length > 0 || toolsMenu.length > 0) && (
            <ul className="grid grid-flow-col auto-cols-fr gap-1">
              {[...utilities, ...(toolsMenu.length ? [{ id: "__more", label: t.moreTools, icon: "more" as IconName, menu: toolsMenu }] : [])].map((u: ShellTool) => {
                const cls = cn("relative w-full flex flex-col items-center gap-1 py-2 rounded-control text-control text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING);
                // the name is the label, then the visible count ("Thông báo 12"), in reading order
                const body = (
                  <>
                    <Icon name={u.icon ?? "box"} size="md" className={cn("icon-unset-5", u.iconHidden && "opacity-0")} />
                    <span className="truncate semi-marks max-w-full">{u.label}</span>{" "}
                    {!!u.count && (
                      <span className="absolute top-1 left-1/2 ml-1.5 min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary text-badge leading-4 tabular-nums text-center">
                        {u.count > 99 ? "99+" : u.count}
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={u.id} className="min-w-0">
                    {u.href ? (
                      <Link href={u.href} onClick={() => go(u.id)} className={cls}>
                        {body}
                      </Link>
                    ) : u.menu ? (
                      <button type="button" data-drawer-row={u.id} onClick={() => open({ id: u.id, label: u.label, rows: menuRows(u.id, u.menu!) })} className={cls}>
                        {body}
                      </button>
                    ) : (
                      <button type="button" onClick={() => (u.onClick ? u.onClick() : go(u.id))} className={cls}>
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
  return over ? createPortal(menu, document.body) : menu;
}
