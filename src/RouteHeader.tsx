"use client";

// The row on top of AppShell's content column (#144, docs/DESIGN_SYSTEM.md §4): the breadcrumb on the left, an optional
// middle, the page's action icons and the account avatar menu on the right. AppShell renders it from its `header` prop;
// it is exported for a frame that composes its own column.
import React, { createContext, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LetterAvatar } from "./Feedback";
import { Menu, Tooltip, type MenuItem } from "./Overlay";
import { BarTitle, useLargeTitleBar, type LargeTitleState } from "./largeTitle";
import { useSemiLocale } from "./locale";
import { ShellHeaderContext } from "./shellPhone";
import { themeChoices, useOptionalTheme } from "./ThemeProvider";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";

/** One crumb of the route header. Every crumb is muted; the last is the current page and needs no `href`. */
export interface RouteCrumb {
  label: string;
  href?: string;
  icon?: IconName;
}

/** Who is signed in, for the account avatar menu. */
export interface ShellAccount {
  /** The person's name: the avatar shows its first letter, the menu header shows it whole. */
  name: string;
  /** One line under the name in the menu header: a role or an email. */
  detail?: string;
  /** A photo in place of the letter. */
  avatarSrc?: string;
  /** The app's own items (Tài khoản, Cài đặt…), between the theme choices and sign-out. */
  items?: MenuItem[];
  /** Adds the last item, "Đăng xuất" (locale `signOut`), after a divider. */
  onSignOut?: () => void;
  /**
   * Light / Dark / System as radio items at the top (default true), from Semi's `ThemeProvider`. `false`: no theme
   * choices and no theme read, so the menu also works without a ThemeProvider: an app that pins one theme, or owns its
   * theme (a cookie the server reads, next-themes) and puts its own radio items (`radio`, `checked`) in `items`.
   * `true` without a ThemeProvider shows no choices and warns in development.
   */
  theme?: boolean;
}

// ─── Record crumb ───────────────────────────────────────────────────────────────────────────────────────────────

type RecordCrumbState = { label: string | null; set: (label: string | null) => void };
/** The record a detail page shows (internal: AppShell provides it). */
export const RecordCrumbContext = createContext<RecordCrumbState>({ label: null, set: () => undefined });

/**
 * A detail page names its record ("DH-1042") for the route header's trail while it is on screen; the crumb goes away
 * when the page unmounts or the label becomes empty. Call it in the page, inside AppShell.
 */
export function useRecordCrumb(label: string | null | undefined) {
  const { set } = useContext(RecordCrumbContext);
  useEffect(() => {
    set(label || null);
    return () => set(null);
  }, [label, set]);
}

// ─── Account menu ───────────────────────────────────────────────────────────────────────────────────────────────

/** What both forms of the account menu share. */
function useAccountMenu({ name, items = [], onSignOut, theme = true, detail }: ShellAccount) {
  const t = useSemiLocale();
  // no hook depends on `theme`: the context is read either way (null without a provider), the choices only when asked
  const ctx = useOptionalTheme();
  const choices = theme && ctx ? themeChoices(ctx, t) : null;
  const missing = theme && !ctx;
  useEffect(() => {
    if (missing && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui AccountMenu: theme is on but there is no <ThemeProvider>, so the menu shows no theme choices. Wrap the app in ThemeProvider, or pass theme: false (and your own radio items in items).");
  }, [missing]);
  const all: MenuItem[] = [
    ...(choices ? choices.items.map((it) => ({ ...it, group: choices.label })) : []),
    ...items.map((it, i) => (i === 0 && choices ? { ...it, separator: true } : it)),
    ...(onSignOut ? [{ label: t.signOut, icon: "logout" as IconName, onSelect: onSignOut, separator: !!choices || items.length > 0 }] : []),
  ];
  return {
    label: `${t.account}: ${name}`,
    items: all,
    header: (
      <>
        <span className="block truncate semi-marks text-ui font-medium text-strong">{name}</span>
        {detail && <span className="block truncate semi-marks text-chrome text-muted">{detail}</span>}
      </>
    ),
  };
}

/**
 * The account avatar menu of the route header: a one-letter avatar (32px) whose Menu has a header (name, role or email),
 * then the theme (Light / Dark / System), the app's items and sign-out.
 */
export function AccountMenu(props: ShellAccount) {
  const menu = useAccountMenu(props);
  const { name, avatarSrc } = props;
  return (
    <Menu data-semi="AccountMenu"
      {...menu}
      trigger={
        <Tooltip content={name}>
          <button type="button" aria-label={menu.label} className={cn("semi-icon-btn w-control h-control max-sm:w-11 max-sm:h-11 semi-touch:size-(--semi-touch-target) shrink-0 rounded-full flex items-center justify-center cursor-pointer", FOCUS_RING)}>
            <span aria-hidden className="inline-flex">
              <LetterAvatar name={name} src={avatarSrc} size="md" />
            </span>
          </button>
        </Tooltip>
      }
    />
  );
}

/** The same menu as a row (avatar, name, detail): on top of Settings on a phone under the tab bar (internal: AppShell). */
export function AccountRow(props: ShellAccount) {
  const menu = useAccountMenu(props);
  const { name, detail, avatarSrc } = props;
  return (
    <Menu data-semi="AccountMenu"
      {...menu}
      align="left"
      trigger={
        <button type="button" aria-label={menu.label} className={cn("w-full min-w-0 min-h-16 px-4 py-3 flex items-center gap-3 rounded-card bg-card-field hover:bg-item-hover active:bg-item-hover text-left transition-hover cursor-pointer", FOCUS_RING)}>
          <span aria-hidden className="inline-flex shrink-0">
            <LetterAvatar name={name} src={avatarSrc} size="md" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block truncate semi-marks text-ui font-medium text-strong">{name}</span>
            {detail && <span className="block truncate semi-marks text-chrome text-muted">{detail}</span>}
          </span>
          <Icon name="chevron" size="sm" className="icon-unset-4 shrink-0 text-muted" />
        </button>
      }
    />
  );
}

// ─── Route header ───────────────────────────────────────────────────────────────────────────────────────────────

export interface RouteHeaderProps {
  /** The trail: group (a link), page, record. Every crumb is muted; the trail never wraps and long crumbs truncate. Below `sm` only the last crumb (the current page) shows. */
  crumbs?: RouteCrumb[];
  /** The left slot's content in place of the trail (`crumbs` is then unused). */
  left?: React.ReactNode;
  /**
   * The centre slot (default empty): a `RouteHeaderBanner`, a search field on a search page. Hidden below `md`; at most
   * 40% of the row, and it gives way first (a banner's text truncates before the trail or the right group shrink). In
   * its own Suspense.
   */
  middle?: React.ReactNode;
  /** The right slot's content in place of `actions` + `account`. */
  right?: React.ReactNode;
  /** The page's action icon buttons (32×32, ghost or outline); keep room for a future AI chat button. In its own Suspense. */
  actions?: React.ReactNode;
  /** The account avatar menu: the who-is-signed-in data, or your own element. */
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
function Trail({ crumbs, className, label, hidden, large = null }: { crumbs: RouteCrumb[]; className?: string; label: string; hidden?: boolean; large?: LargeTitleState }) {
  const fade = large && "motion-safe:[transition:opacity_var(--motion-hover)]";
  // the page's title is on screen: the current page's crumb is not repeated above it
  const titled = !!large && !large.collapsed;
  // the title has scrolled away and the bar draws its copy in the crumb's place
  const copied = !!large && large.collapsed && large.bar;
  const body = (
    <ol className={cn("flex flex-nowrap items-center gap-1 min-w-0 text-control font-normal text-muted", large && "group/trail")}>
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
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
              <Link href={c.href} tabIndex={hidden ? -1 : undefined} className={cn("inline-flex items-center gap-1 min-w-0 semi-touch:min-h-(--semi-touch-target) rounded-chip hover:text-strong transition-hover", FOCUS_RING)}>
                {inner}
              </Link>
            ) : (
              <span
                aria-current={last ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1 min-w-0",
                  last && fade,
                  last && (titled || copied) && "opacity-0",
                  last && copied && "@max-[28rem]/route-left:group-has-[:focus-visible]/trail:opacity-100",
                )}
              >
                {inner}
              </span>
            )}
            {!last && <Icon name="chevron" size="sm" className={cn("semi-touch:-mx-px shrink-0", fade, i === crumbs.length - 2 && titled && "opacity-0")} />}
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
 * The route header: h60 from `lg` (56 below), padding 0 16px (the content's inset, also on phones, #188), the column's
 * full width; below `sm` the trail shows only the current page. Three slot containers, always rendered (#192): left
 * (the trail), centre (empty by default) and right (actions + account), so emptying one, e.g. closing a banner, never
 * moves another: the right group stays at the row's right edge. Crumbs enter with
 * `motion-crumb-in` and leave with `motion-crumb-out` (opacity only under reduced motion); the row itself never moves.
 */
export function RouteHeader({ crumbs = [], left, middle, right, actions, account, onMenu, menuExpanded, className }: RouteHeaderProps) {
  const t = useSemiLocale();
  const key = crumbs.map((c) => c.label).join("\u203a");
  // a new trail: the old one fades out on top while the new one slides in (not on the first render). State updated
  // during render (React's pattern for state derived from props), so the new trail paints in the same frame.
  const [prev, setPrev] = useState({ key, crumbs });
  const [animate, setAnimate] = useState(false);
  const [leaving, setLeaving] = useState<{ key: string; crumbs: RouteCrumb[]; large: LargeTitleState } | null>(null);
  const { large, barRef } = useLargeTitleBar();
  // AppShell's header with the tab bar (C-105): hidden below md, its right group's nodes move into the page there
  const shell = useContext(ShellHeaderContext);
  const actionsRef = useCallback((el: HTMLDivElement | null) => shell?.node("actions")(el), [shell]);
  const accountRef = useCallback((el: HTMLDivElement | null) => shell?.node("account")(el), [shell]);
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
    <header ref={barRef} data-semi="RouteHeader" data-large-title={large?.bar ? (large.collapsed ? "bar" : "rest") : undefined} className={cn("group/route-header shrink-0 h-14 lg:h-15 px-4 flex items-center gap-3 min-w-0", shell && "max-md:hidden", className)}>
      {onMenu && (
        <button
          type="button"
          onClick={onMenu}
          aria-label={t.openMenu}
          aria-haspopup="dialog"
          aria-expanded={menuExpanded}
          className={cn("md:hidden -ml-3 w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-strong hover:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
        >
          <Icon name="menu" size="lg" />
        </button>
      )}
      {/* Three slots, always in the DOM (#192). Left and right share the space beside a centre that has content, so the
          centre stays in the middle; with an empty centre the right group takes only its own width. The right group is
          justified to the end either way, so its right edge never moves. */}
      <div data-route-slot="left" className={cn("relative flex-[1_1_0%] min-w-0 flex items-center", large && left === undefined ? "@container/route-left overflow-x-clip" : "overflow-hidden")}>
        {left !== undefined ? (
          <>
            {left}
            {/* the app's own left slot stays; the title takes what is left of it */}
            {large && large.bar && <BarTitle large={large} className="flex-1 *:pl-2" />}
          </>
        ) : (
          <>
            <Trail key={key} crumbs={crumbs} label={t.breadcrumb} large={large} className={cn("min-w-0", large && "flex-1", animate && "animate-crumb-in")} />
            {large && !crumbs.length && <BarTitle large={large} className="absolute inset-x-0" />}
            {leaving && <Trail key={`out-${leaving.key}`} crumbs={leaving.crumbs} label={t.breadcrumb} large={leaving.large} hidden className="semi-crumb-out absolute inset-y-0 left-0 flex items-center pointer-events-none" />}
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
        {shell ? (
          // each node alone in a holder of its own that stays here (shellPhone.tsx)
          <>
            <div className="contents">
              <div ref={actionsRef} className={cn("flex items-center gap-1 empty:hidden", TOUCH_ROW)}>{actionsNode}</div>
            </div>
            <div className="contents">
              <div ref={accountRef} className="flex items-center min-w-0 empty:hidden">{accountNode}</div>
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
