"use client";

// Internal (not exported from index): the account menu's items and header, shared by the route header's avatar menu
// (AccountMenu) and the account row on top of Settings on a phone (shellPhone.tsx). Inside AppShell the menu keeps
// account things: the theme, the app's preferences and the page change switch are "Giao diện", an item of Settings.
import React, { createContext, useContext, useEffect } from "react";
import type { IconName } from "./Icon";
import type { MenuItem } from "./Overlay";
import type { ShellAccount } from "./RouteHeader";
import { useSemiLocale } from "./locale";
import { themeChoices, useOptionalTheme } from "./ThemeProvider";
import { usePageMotionSetting } from "./pageMotion";

/**
 * Set by AppShell around its header: where "Giao diện" went. `settings`: an item of Settings (the avatar menu leaves it out);
 * else an app with no Settings keeps one item "Giao diện" in the avatar menu, which calls `open` (a dialog with the same screen).
 * Null outside AppShell: a standalone `AccountMenu` lists the theme and preferences itself.
 */
export const AppearanceHomeContext = createContext<{ settings: boolean; open: () => void } | null>(null);
/**
 * Set by AppShell: where the account avatar is drawn from md, the strip at the bottom of the nav (B1): `rail` in a vertical
 * column (its tooltip and menu open to the right), `row` in the expanded nav (menu above). Null elsewhere (a phone's page, the header).
 */
export const AccountPlaceContext = createContext<"rail" | "row" | null>(null);
/** What both forms of the account menu share. */
/**
 * Inside AppShell (`AppearanceHomeContext`) the menu has no theme choices, preferences or page change switch: they are "Giao diện",
 * an item of Settings; an app with no Settings keeps one item "Giao diện" here that opens the same screen in a dialog.
 * Outside AppShell (a standalone `AccountMenu`) it lists them itself.
 * `motion: false`: leave the page change setting out.
 */
export function useAccountMenu({ name, items = [], onSignOut, theme = true, detail, preferences = [] }: ShellAccount, { motion = true }: { motion?: boolean } = {}) {
  const t = useSemiLocale();
  const home = useContext(AppearanceHomeContext);
  // no hook depends on `theme`: the context is read either way (null without a provider), the choices only when asked
  const ctx = useOptionalTheme();
  const choices = !home && theme && ctx ? themeChoices(ctx, t) : null;
  const missing = theme && !ctx;
  useEffect(() => {
    if (missing && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui AccountMenu: theme is on but there is no <ThemeProvider>, so the menu shows no theme choices. Wrap the app in ThemeProvider, or pass theme: false (and your own radio items in items).");
  }, [missing]);
  // the page change animation: a switch of its own, added while a page uses it (pageMotion.ts), next to the theme
  const pageMotion = usePageMotionSetting();
  const looks: MenuItem[] = home
    ? home.settings
      ? []
      : [{ label: t.appearance, icon: "palette" as IconName, onSelect: home.open }]
    : [
    ...(choices ? choices.items.map((it) => ({ ...it, group: choices.label })) : []),
    ...(motion && pageMotion ? [{ label: t.pageMotion, icon: "play" as IconName, checked: pageMotion.on, onSelect: () => pageMotion.set(!pageMotion.on), group: choices?.label ?? t.theme }] : []),
    ...preferences.flatMap((p) => p.options.map((o) => ({ label: o.label, icon: o.icon, radio: true, checked: p.value === o.value, onSelect: () => p.onChange(o.value), group: p.label }))),
  ];
  const all: MenuItem[] = [
    ...looks,
    ...items.map((it, i) => (i === 0 && looks.length ? { ...it, separator: true } : it)),
    ...(onSignOut ? [{ label: t.signOut, icon: "logout" as IconName, onSelect: onSignOut, separator: looks.length > 0 || items.length > 0 }] : []),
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
