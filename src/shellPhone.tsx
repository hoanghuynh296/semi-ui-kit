"use client";

// A phone under the bottom tab bar has no route header (owner decision, C-105, docs/DECISIONS.md). What the header did
// is in the page: the way back and the header's actions in the title row, the account on top of Settings, "Giao diện"
// (theme and the app's preferences) as an item of its own there, and a thin bar with the title once it has scrolled away.
// Internal: nothing here is exported.
//
// On a phone nothing renders above a main page's title (C-116, docs/DECISIONS.md): what AppShell or a page draws there
// (the banner, a `PageActions` slot, a `MinimalHeader`) moves the same way to under the title row (`BelowTitle`).
// A page with a back button has ‹ and its actions on top and the title large under them (base-global.css); once that
// title has scrolled away, the thin bar holds ‹, its copy and the same actions, their DOM node moved.
//
// The header's `actions` and `account` are not rendered a second time. Their DOM nodes move between the (hidden) header
// and the place in the page, so a slot keeps one instance: its state, its effects, its hotkeys, across a route change and
// a resize over md. React keeps owning them; each sits alone in a holder that stays in the header.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useAccountMenu } from "./accountMenu";
import { RadioGroup, Switch } from "./Choice";
import { LetterAvatar } from "./Feedback";
import { Icon } from "./Icon";
import { Menu } from "./Overlay";
import type { ShellAccount } from "./RouteHeader";
import { BarTitle, LargeTitleContext, useHasStickyRow, useLargeTitleBar } from "./largeTitle";
import { useSemiLocale } from "./locale";
import { usePageMotionSetting } from "./pageMotion";
import { FullscreenRow } from "./FullscreenRow";
import { isPhone, PHONE, subscribePhone } from "./phoneQuery";
import { themeChoices, useOptionalTheme } from "./ThemeProvider";
import type { Theme } from "./ThemeScript";
import { SubHeading } from "./subTitle";
import { PanelTitle } from "./panelTitle";
import { APPEARANCE_STEP, APPEARANCE_SUB, currentSearch, isStep, LIST_STEP, patchSearch, popEntry, SUB_PARAM, subscribeUrl, viewParams } from "./urlState";

viewParams.add(SUB_PARAM);
import { CARD, CARD_ROW, PANEL_COLUMN } from "../styles/surfaces";
import { cn, FOCUS_RING } from "../styles/utils";

export type ShellPart = "actions" | "account" | "record-actions" | BelowPart;
/** What moves under the title only while it would be above it. */
type BelowPart = "banner" | "page-actions" | "page-header";
const BELOW: ShellPart[] = ["banner", "page-actions", "page-header"];

type Slot = { el: HTMLElement; parts: ShellPart[]; fallback: boolean };

type ItemBack = { label: string; back: () => void };

/** Where the header's nodes are: a place in the page on a phone, else their holder in the header. */
export class ShellPhoneStore {
  private nodes = new Map<HTMLElement, { part: ShellPart; holder: HTMLElement; inHeader: boolean }>();
  /** The strip of the nav (AppShell, from md) where the header's app-wide nodes (actions, account) are drawn. */
  private strips = new Map<ShellPart, HTMLElement>();
  private slots = new Set<Slot>();

  /** A two-column Page's item screen: its way back to the list, for the thin bar. */
  private item: ItemBack | null = null;
  private itemSubs = new Set<() => void>();
  subscribeItem = (fn: () => void) => {
    this.itemSubs.add(fn);
    return () => void this.itemSubs.delete(fn);
  };
  getItem = () => this.item;
  setItem = (item: ItemBack | null) => {
    this.item = item;
    this.itemSubs.forEach((fn) => fn());
    return () => {
      if (this.item === item) this.setItem(null);
    };
  };

  /** A two-column Page that shows "Giao diện" as one of its own items (its list row, its item pane), else AppShell does. */
  private hosts = 0;
  private hostSubs = new Set<() => void>();
  subscribeHost = (fn: () => void) => {
    this.hostSubs.add(fn);
    return () => void this.hostSubs.delete(fn);
  };
  hasHost = () => this.hosts > 0;
  hostAppearance = () => {
    this.hosts++;
    this.hostSubs.forEach((fn) => fn());
    return () => {
      this.hosts--;
      this.hostSubs.forEach((fn) => fn());
    };
  };

  place = () => {
    const phone = isPhone();
    for (const [node, { part, holder, inHeader }] of this.nodes) {
      // never into a dialog (a title inside one); a page's own place before AppShell's fallback; the first in the document
      const below = BELOW.includes(part);
      // what moves below a title: only from above it, and never out of a dialog
      const above = (el: HTMLElement) => !holder.closest('[role="dialog"]') && Boolean(holder.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      // a page's own actions leave only the title row of a page with a back button, and only the one on screen
      const stays = part === "record-actions" && !holder.closest("[data-title-deeper]")?.getClientRects().length;
      const takes = phone && !stays ? [...this.slots].filter((s) => s.parts.includes(part) && !s.el.closest('[role="dialog"]') && (!below || above(s.el))) : [];
      takes.sort((a, b) => Number(a.fallback) - Number(b.fallback) || (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      // from md the app-wide nodes sit in the nav's strip (B1), unless the app put its own content in the header's `right`
      const to = takes[0]?.el ?? (!phone && !inHeader ? this.strips.get(part) : undefined) ?? holder;
      if (node.parentElement === to) continue;
      // a moved node loses the focus inside it
      const focused = node.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
      to.appendChild(node);
      focused?.focus({ preventScroll: true });
    }
  };

  /** Ref of a movable node; its parent at that moment is its holder. */
  node = (part: ShellPart, inHeader = false) => (node: HTMLElement | null) => {
    const holder = node?.parentElement;
    if (!node || !holder) return;
    this.nodes.set(node, { part, holder, inHeader });
    this.place();
    return () => {
      this.nodes.delete(node);
      holder.appendChild(node); // home before React removes anything
    };
  };

  /** Ref of the strip's place for a part (from md the node is drawn there, not in the header). */
  strip = (part: ShellPart) => (el: HTMLElement | null) => {
    if (!el) return;
    this.strips.set(part, el);
    this.place();
    return () => {
      if (this.strips.get(part) === el) this.strips.delete(part);
      this.place(); // the node goes home before its place leaves the document
    };
  };

  /** Ref of a place in the page that takes these parts. */
  slot = (parts: ShellPart[], fallback: boolean) => (el: HTMLElement | null) => {
    if (!el) return;
    const slot = { el, parts, fallback };
    this.slots.add(slot);
    this.place();
    return () => {
      this.slots.delete(slot);
      this.place(); // runs before the place leaves the document
    };
  };
}

export interface ShellPhone {
  store: ShellPhoneStore;
  /** The parent crumb, on a screen deeper than a nav item. */
  back: { href: string; label: string } | null;
  /** This screen's title row takes these of the header (the home screen); null elsewhere. */
  take: ShellPart[] | null;
  /** This screen has the account row on top (Settings). `fallback`: the copy for a page that is not a `<Page>`. */
  account: ((fallback: boolean) => React.ReactNode) | null;
}

/** What the "Giao diện" screen holds: the theme and the app's `preferences` (the page change switch is added while one is offered). */
export type AppearanceConfig = Pick<ShellAccount, "theme" | "preferences">;
/**
 * Set by AppShell on every device: on Settings, "Giao diện" is an item of it (the account menu has no theme, preferences
 * or page change switch then). Null elsewhere. Not set with the phone's context: a desktop and a drawer phone have it too.
 */
export const AppearanceContext = createContext<AppearanceConfig | null>(null);

/** Set by AppShell for its pages, only with the tab bar and a header. */
export const ShellPhoneContext = createContext<ShellPhone | null>(null);
/** Set by AppShell around its content, in both phone navigations. */
export const BelowTitleContext = createContext<ShellPhoneStore | null>(null);
/** The account card of Settings without the tab bar (the header keeps its avatar menu): on a `SubNav`'s list screen only. */
export const DrawerAccountContext = createContext<React.ReactNode>(null);
/**
 * Set by AppShell around its own route header only: the store that moves its nodes (the header's actions and account go to the nav's
 * strip from md, to a phone's page below it). `hidden`: the header hides on phones (the tab bar), else a drawer phone keeps them in the bar.
 */
export const ShellHeaderContext = createContext<{ store: ShellPhoneStore; hidden: boolean } | null>(null);

/**
 * Whether a title row is laid out for the shell (the way back, the header's actions). The same for every screen of an
 * app, so a title is not mounted anew when a record opens.
 */
export function useShellTitle() {
  return useContext(ShellPhoneContext) !== null;
}

/** Whether this screen has a back button: a phone's screen deeper than a nav item. */
export function useShellDeeper() {
  return Boolean(useContext(ShellPhoneContext)?.back);
}

/** Whether this screen's title row takes the header's actions (the home screen). */
export function useShellActions() {
  return Boolean(useContext(ShellPhoneContext)?.take);
}

/** Wraps what may stand above a title (on a phone its node moves under the title row), and a title row's actions (they
 * move into the thin bar). Outside AppShell: nothing added. */
export function MovesBelowTitle({ part, children }: { part: BelowPart | "record-actions"; children: React.ReactNode }) {
  const store = useContext(BelowTitleContext);
  const ref = useCallback((el: HTMLDivElement | null) => store?.node(part)(el), [store, part]);
  if (!store) return children;
  return (
    <div data-title-holder={part} className="contents">
      <div ref={ref} className="contents">{children}</div>
    </div>
  );
}

/** The place under a title row for them: a line of its own, there only while it holds something (base-global.css). */
export function BelowTitle() {
  const store = useContext(BelowTitleContext);
  const ref = useCallback((el: HTMLDivElement | null) => store?.slot(BELOW, false)(el), [store]);
  if (!store) return null;
  return <div ref={ref} data-below-title="" />;
}

function BackLink({ className, mark }: { className?: string; mark?: boolean }) {
  const shell = useContext(ShellPhoneContext);
  const t = useSemiLocale();
  if (!shell?.back) return null;
  return (
    <Link
      href={shell.back.href}
      data-shell-back=""
      data-shell-mark={mark ? "" : undefined}
      aria-label={`${t.back}: ${shell.back.label}`}
      className={cn("md:hidden shrink-0 size-11 rounded-full flex items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover", FOCUS_RING, className)}
    >
      <Icon name="back" size="lg" />
    </Link>
  );
}

/**
 * The way back, at the start of a title row. `line`: in a row that aligns its items at the top (PageTitle without
 * actions), centre the button on the title's first line (`page-title-back`), not on the row's top.
 */
export function ShellBack({ line = false }: { line?: boolean }) {
  return <BackLink mark className={cn("-ml-2", line ? "page-title-back" : "-my-1")} />;
}

/** The home screen's place for the header's actions: on the title's row, before the page's own action. */
export function ShellActionsSlot({ fallback = false }: { fallback?: boolean }) {
  const shell = useContext(ShellPhoneContext);
  const store = shell?.store;
  const parts = shell?.take?.join(" ") ?? "";
  const ref = useCallback((el: HTMLDivElement | null) => store?.slot(parts.split(" ") as ShellPart[], fallback)(el), [store, parts, fallback]);
  if (!parts) return null;
  return <div ref={ref} data-shell-actions="" data-shell-mark={fallback ? undefined : ""} className="md:hidden ml-auto flex shrink-0 items-center justify-end gap-1 empty:hidden" />;
}

/** The account row on top of the Settings list. `page`: in a `<Page>`, under its title; `fallback`: any other page.
 * `list`: a two-column page with a `SubNav`, whose list screen has the card also without the tab bar. */
export function ShellAccountRow({ where, list = false }: { where: "page" | "fallback"; list?: boolean }) {
  const account = useContext(ShellPhoneContext)?.account;
  const drawer = useContext(DrawerAccountContext);
  const appearance = useContext(AppearanceContext);
  if (!account) {
    if (list && drawer) return <div data-shell-account={where} className="hidden max-md:in-data-[sub-screen=list]:flex shrink-0 min-w-0 mb-4 flex-col">{drawer}</div>;
    // Settings without a SubNav (a wide screen, the drawer phone): "Giao diện" is a card of its own, the way to its screen
    return appearance && !list ? (
      <div data-shell-account={where} className="shrink-0 min-w-0 mb-4 flex flex-col">
        <AppearanceRow card />
      </div>
    ) : null;
  }
  // a SubNav that lists it (`list`) has the item: the card is for a Settings page without one
  const card = Boolean(appearance) && !list;
  return (
    <div data-shell-account={where} className={cn("shrink-0 min-w-0 mb-4 flex flex-col gap-2", card ? PANEL_COLUMN : "md:hidden")}>
      <div className="md:hidden flex flex-col">{account(where === "fallback")}</div>
      {card && <AppearanceRow card />}
    </div>
  );
}

/** Whether the "Giao diện" screen is shown: `?sub=appearance` (only where the shell lists it). */
export function useAppearanceOpen() {
  const on = Boolean(useContext(AppearanceContext));
  const search = useSyncExternalStore(on ? subscribeUrl : noSub, currentSearch, () => "");
  return on && new URLSearchParams(search).get(SUB_PARAM) === APPEARANCE_SUB;
}

/** True inside a `SubNav` while its "Giao diện" item is the open one (no other item is current then). */
export const AppearanceOpenContext = createContext(false);
/** Set by the SubNav's sheet: what the "Giao diện" item does after it opened its screen (closes the sheet). */
export const AppearancePickContext = createContext<(() => void) | null>(null);

/** The item of Settings that opens the "Giao diện" screen: a card under the account row, or the SubNav's last row. */
export function AppearanceRow({ card = false, className }: { card?: boolean; className?: string }) {
  const config = useContext(AppearanceContext);
  const on = useContext(AppearanceOpenContext);
  const picked = useContext(AppearancePickContext);
  const t = useSemiLocale();
  if (!config) return null;
  // a phone: the same as a tap on an item of the list, its own history entry, so ‹ and Back return to the list. A wide
  // screen's SubNav item replaces the entry, like every other item of the SubNav
  const open = () => {
    if (!card && !isPhone()) patchSearch({ [SUB_PARAM]: APPEARANCE_SUB }, "replace");
    else patchSearch({ [SUB_PARAM]: APPEARANCE_SUB }, "push", card ? APPEARANCE_STEP : LIST_STEP);
    picked?.();
  };
  return (
    <button
      type="button"
      data-appearance-row={card ? "card" : "subnav"}
      data-nav-on={!card && on ? "" : undefined}
      aria-current={!card && on ? "true" : undefined}
      onClick={open}
      className={cn(
        "w-full min-w-0 flex items-center text-left font-medium hover:bg-item-hover active:bg-item-hover cursor-pointer",
        card
          ? "transition-hover min-h-12 px-4 gap-3 rounded-card bg-card shadow-card text-ui text-strong"
          : cn("transition-nav h-control semi-touch:min-h-(--semi-touch-target) py-1 px-4 gap-2 rounded-control text-control whitespace-nowrap", on ? "bg-item-selected text-strong" : "text-muted hover:text-strong"),
        FOCUS_RING,
        className,
      )}
    >
      {card ? (
        <span className="w-8 shrink-0 flex justify-center text-muted"><Icon name="palette" size="md" /></span>
      ) : (
        <span data-subnav-icon="" className="contents">
          <Icon name="palette" size="md-control" className="shrink-0" />
        </span>
      )}
      <span className="flex-1 min-w-0 truncate semi-marks">{t.appearance}</span>
      {/* a SubNav item opens a screen only on a phone's list, as its siblings' chevrons do */}
      <Icon name="chevron" size="sm" className={cn("icon-unset-4 shrink-0 text-muted", !card && "hidden max-md:in-data-[sub-screen=list]:block")} />
    </button>
  );
}

/**
 * What the "Giao diện" screen holds: the theme and the app's `preferences`, as radios. It is the content of an item
 * screen like any other: a `Page`'s item pane (shown by `data-sub-appearance`, set by Page from `?sub=appearance`), or
 * AppearanceFlat's.
 */
export function AppearancePane({ className, heading = true }: { className?: string; /** The panel title row a wide screen shows (default); off where a title row has it (a dialog, AppearanceFlat). */ heading?: boolean }) {
  const config = useContext(AppearanceContext);
  const t = useSemiLocale();
  const ctx = useOptionalTheme();
  // the page change animation: one switch, shown while a page uses it (pageMotion.ts)
  const pageMotion = usePageMotionSetting();
  if (!config) return null;
  const mode = config.theme !== false && ctx ? themeChoices(ctx, t) : null;
  const groups = [
    ...(mode
      ? [
          {
            label: t.themeMode,
            value: mode.mounted ? ctx!.theme : "",
            onChange: (v: string) => ctx!.setTheme(v as Theme),
            options: (["light", "dark", "system"] as const).map((value, i) => ({ value, label: mode.items[i].label, icon: mode.items[i].icon })),
          },
        ]
      : []),
    ...(config.preferences ?? []),
  ];
  return (
    <div data-page-appearance="" className={cn("flex flex-col min-w-0", className)}>
      {/* the panel title row of this item, as every other's (a phone's is the ‹ row) */}
      {heading && <PanelTitle label={t.appearance} />}
      <div className="flex flex-col gap-6 min-w-0">
      {groups.map((g) => (
        <section key={g.label} className="flex flex-col gap-2 min-w-0">
          <h3 aria-hidden className="px-4 text-ui font-medium text-muted">{g.label}</h3>
          <RadioGroup
            aria-label={g.label}
            value={g.value}
            onChange={g.onChange}
            options={g.options.map((o) => ({
              value: o.value,
              label: (
                <span className="flex items-center gap-2">
                  {o.icon && <Icon name={o.icon} size="md" className="shrink-0 text-muted" />}
                  {o.label}
                </span>
              ),
            }))}
            className={cn(CARD, CARD_ROW)}
          />
        </section>
      ))}
      <FullscreenRow />
      {pageMotion && (
        <section className="flex flex-col gap-2 min-w-0">
          <div className={cn(CARD, CARD_ROW)}>
            <Switch label={t.pageMotion} description={t.pageMotionHint} checked={pageMotion.on} onChange={pageMotion.set} />
          </div>
        </section>
      )}
      </div>
    </div>
  );
}

/**
 * "Giao diện" on a screen with no two-column `Page` that lists it (a Settings page without a `SubNav`): the screen of an
 * item like any other, drawn by the shell in place of the page: one title row (‹ + "Giao diện", the same `SubHeading`),
 * the tab bar kept, `?sub=appearance` for its URL. Mounted once by AppShell; a `Page` that lists it takes its place.
 */
export function AppearanceFlat() {
  const store = useContext(BelowTitleContext) ?? undefined;
  const t = useSemiLocale();
  const hosted = useSyncExternalStore(store?.subscribeHost ?? noSub, store?.hasHost ?? (() => false), () => false);
  const shown = useAppearanceOpen() && !hosted;
  const back = useCallback(() => (isStep(APPEARANCE_STEP) ? popEntry() : patchSearch({ [SUB_PARAM]: null }, "replace")), []);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shown) return;
    const release = store?.setItem({ label: t.appearance, back });
    ref.current?.querySelector<HTMLElement>("[data-page-subnav-back] button")?.focus();
    return () => {
      release?.();
      // the row that opened it: back on screen once this is gone
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body && active.getClientRects().length) return; // the focus is somewhere on screen
        [...document.querySelectorAll<HTMLElement>('[data-appearance-row="card"]')].find((r) => r.getClientRects().length)?.focus();
      });
    };
  }, [shown, store, back, t.appearance]);
  if (!shown) return null;
  return (
    <div ref={ref} data-appearance-flat="" data-sub-screen="item" data-sub-appearance="" className={cn("@container flex flex-col min-w-0", PANEL_COLUMN)}>
      <SubHeading label={t.appearance} back={back} always className="shrink-0 mb-4" />
      <AppearancePane heading={false} />
    </div>
  );
}

/** A Page that lists "Giao diện" as its own item says so: AppShell then draws no screen of its own. */
export function useHostAppearance(on: boolean) {
  const store = useContext(BelowTitleContext);
  useLayoutEffect(() => (on ? store?.hostAppearance() : undefined), [on, store]);
}

const pathOf = (href: string) => href.split(/[?#]/)[0].replace(/\/+$/, "");

/**
 * The account menu as a row (avatar, name, detail): what a data account draws on top of Settings. It is a menu, not a way
 * to a screen: an item that links into Settings is left out here, the Settings list under the row has that screen. So are
 * the theme and the preferences: "Giao diện" has them.
 */
export function AccountRow({ settingsHref, ...props }: ShellAccount & { settingsHref?: string }) {
  const here = settingsHref === undefined ? null : pathOf(settingsHref);
  const items = props.items?.filter((i) => !i.href || here === null || pathOf(i.href) !== here && !(here && pathOf(i.href).startsWith(`${here}/`)));
  // the theme and the preferences have their own item screen (AppearancePane): the row keeps account things only
  const menu = useAccountMenu({ ...props, items, theme: false, preferences: [] }, { motion: false });
  const { name, detail, avatarSrc } = props;
  // the name holds every word the row shows (WCAG 2.5.3, label in name)
  const label = detail ? `${menu.label}, ${detail}` : menu.label;
  // The avatar lies over the button, not in it: its initial would be visible text that the name lacks (axe
  // label-content-name-mismatch, aria-hidden or not). An empty box of its size keeps the place.
  // data-account-box: on a list screen it is as white as the groups under it (base-global.css)
  const box = "w-full min-w-0 min-h-21 px-4 py-2.5 flex items-center gap-3 rounded-card bg-card shadow-card text-left";
  const who = (
    <>
      <span aria-hidden className="w-16 shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block truncate semi-marks text-lead font-semibold text-strong">{name}</span>
        {/* the space keeps the two lines two words in what a tool reads as the row's text */}
        {detail && <>{" "}<span className="block truncate semi-marks text-chrome text-muted">{detail}</span></>}
      </span>
    </>
  );
  return (
    <div className="relative">
      {menu.items.length ? (
        <Menu data-semi="AccountMenu"
          {...menu}
          align="left"
          trigger={
            <button type="button" data-account-box="" aria-label={label} className={cn(box, "hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}>
              {who}
              {/* a menu, not a row that opens a screen */}
              <Icon name="chevronDown" size="sm" className="icon-unset-4 shrink-0 text-muted" />
            </button>
          }
        />
      ) : (
        // nothing of the account to choose (the theme has its own item): only who is signed in
        <div data-semi="AccountMenu" data-account-box="" className={box}>{who}</div>
      )}
      <span aria-hidden className="absolute left-4 inset-y-0 flex items-center pointer-events-none">
        <LetterAvatar name={name} src={avatarSrc} size="xl" />
      </span>
    </div>
  );
}

/** The account row of an app's own account slot: its node moves in here. */
export function ShellAccountSlot({ fallback }: { fallback: boolean }) {
  const store = useContext(ShellPhoneContext)?.store;
  const ref = useCallback((el: HTMLDivElement | null) => store?.slot(["account"], fallback)(el), [store, fallback]);
  return <div ref={ref} data-account-box="" className="min-h-16 px-4 flex items-center rounded-card bg-card shadow-card" />;
}

/** What a page with no title row of its own gets at its top (hidden by CSS where a title row has it). */
export function ShellFallback() {
  const shell = useContext(ShellPhoneContext);
  return (
    <>
      {shell && (shell.back || shell.take) && (
        <div data-shell-fallback="" className="md:hidden shrink-0 flex items-center gap-2 min-w-0 mb-2">
          <BackLink className="-ml-2" />
          <ShellActionsSlot fallback />
        </div>
      )}
      <ShellAccountRow where="fallback" />
    </>
  );
}

const noSub = () => () => {};
const noItem = () => null;

/**
 * The thin bar a title collapses into (over the top of the content card, so nothing moves when it comes): the way back,
 * one line of the title and, with a back button, the page's actions, once the heading has scrolled away. Only where there is a way back, or for a `largeTitle`: any
 * other title just scrolls away with the page. Never on a page with a sticky row (search, tabs): that row
 * is what stays at the top, with the way back at its start (stickyRow.tsx).
 */
export function ShellBar() {
  const shell = useContext(ShellPhoneContext);
  const scope = useContext(LargeTitleContext);
  const { large } = useLargeTitleBar();
  const bar = useRef<HTMLDivElement | null>(null);
  const t = useSemiLocale();
  const item = useSyncExternalStore(shell?.store.subscribeItem ?? noSub, shell?.store.getItem ?? noItem, noItem);
  const row = useHasStickyRow();
  const shown = Boolean(large?.collapsed) && !row && Boolean(large?.bar || item || shell?.back);
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      bar.current = el;
      scope?.setPhoneBar(el);
    },
    [scope],
  );
  const store = shell?.store;
  const actionsSlot = useCallback((el: HTMLDivElement | null) => store?.slot(["record-actions"], false)(el), [store]);
  useEffect(() => {
    const card = bar.current?.parentElement?.querySelector<HTMLElement>(":scope > [data-shell-card]");
    if (!shown || !card || !window.matchMedia?.(PHONE).matches) return;
    // its own height: taller while it holds a page's actions (base-global.css)
    const height = `${bar.current!.offsetHeight}px`;
    card.style.setProperty("--semi-bar-top", height);
    card.style.scrollPaddingTop = height;
    return () => {
      card.style.removeProperty("--semi-bar-top");
      card.style.scrollPaddingTop = "";
    };
  }, [shown]);
  if (!shell) return null;
  return (
    <div
      ref={ref}
      data-shell-bar=""
      className={cn(
        "md:hidden absolute inset-x-0 top-[env(safe-area-inset-top)] z-sticky h-11 px-2 flex items-center bg-panel/95 backdrop-blur-xl border-b border-divider",
        // visible at once when it comes: a focused action moved into it keeps the focus
        shown ? "motion-safe:[transition:opacity_var(--motion-hover)]" : "invisible opacity-0 motion-safe:[transition:opacity_var(--motion-hover),visibility_var(--motion-hover)]",
      )}
    >
      <div className="w-11 shrink-0">
        {item ? (
          <button type="button" onClick={item.back} aria-label={`${t.backToList}: ${item.label}`} className={cn("size-11 rounded-full flex items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}>
            <Icon name="back" size="lg" />
          </button>
        ) : (
          <BackLink />
        )}
      </div>
      {large && <BarTitle large={{ ...large, bar: true }} className="flex-1 min-w-0 justify-center" />}
      {/* there only while the bar shows: the actions are back in the title row otherwise */}
      {shown && shell.back && !item ? (
        <div ref={actionsSlot} data-bar-actions="" className="semi-touch-row ml-auto min-w-11 shrink-0 flex items-center justify-end gap-2" />
      ) : (
        <div className="w-11 shrink-0" />
      )}
    </div>
  );
}
