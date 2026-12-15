"use client";

// Internal (not exported from index): the account menu's items and header, shared by the route header's avatar menu
// (AccountMenu) and the account row on top of Settings on a phone (shellPhone.tsx).
import React, { useEffect } from "react";
import type { IconName } from "./Icon";
import type { MenuItem } from "./Overlay";
import type { ShellAccount } from "./RouteHeader";
import { useSemiLocale } from "./locale";
import { themeChoices, useOptionalTheme } from "./ThemeProvider";
import { usePageMotionSetting } from "./pageMotion";

/** What both forms of the account menu share. */
/** `motion: false`: leave the page change setting out (the phone's account row: "Giao diện" has it). */
export function useAccountMenu({ name, items = [], onSignOut, theme = true, detail, preferences = [] }: ShellAccount, { motion = true }: { motion?: boolean } = {}) {
  const t = useSemiLocale();
  // no hook depends on `theme`: the context is read either way (null without a provider), the choices only when asked
  const ctx = useOptionalTheme();
  const choices = theme && ctx ? themeChoices(ctx, t) : null;
  const missing = theme && !ctx;
  useEffect(() => {
    if (missing && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn("@semi/ui AccountMenu: theme is on but there is no <ThemeProvider>, so the menu shows no theme choices. Wrap the app in ThemeProvider, or pass theme: false (and your own radio items in items).");
  }, [missing]);
  // the page change animation: a switch of its own, added while a page uses it (pageMotion.ts), next to the theme
  const pageMotion = usePageMotionSetting();
  const looks: MenuItem[] = [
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
