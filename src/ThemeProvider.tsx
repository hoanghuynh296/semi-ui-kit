"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSemiLocale } from "./locale";
import { bindHistory } from "./historyLayer";
import { syncStatusBarColor } from "./statusBarColor";
import { Icon, type IconName } from "./Icon";
import { Menu, Tooltip, type MenuItem } from "./Overlay";
import { BTN_ICON, BTN_SUBTLE } from "../styles/buttons";
import { cn, FOCUS_RING } from "../styles/utils";
import type { Theme, ThemeOptions } from "./ThemeScript";
import type { ShellNavItem } from "./AppShell";

// every app loads this module before the router's effects: Back's listener has to be in place first
bindHistory();

export type ResolvedTheme = "dark" | "light";

export interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  /** False during SSR and the first client render: theme / resolvedTheme still show defaultTheme, so hide theme-dependent UI state until it turns true. */
  mounted: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

/** Internal (not in index.ts): the provider's context. tests/prerender-app clears it to render a screen as an app without ThemeProvider. */
export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export interface ThemeProviderProps extends ThemeOptions {
  children: React.ReactNode;
}

const isTheme = (v: unknown): v is Theme => v === "dark" || v === "light" || v === "system";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia?.("(prefers-color-scheme: light)")?.matches ? "light" : "dark"; // no matchMedia in jsdom: dark
}

function readStoredTheme(storageKey: string): Theme | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return isTheme(saved) ? saved : null;
  } catch {
    return null; // localStorage may be disabled
  }
}

function applyTheme(resolved: ResolvedTheme, attribute: string) {
  const root = document.documentElement;
  root.setAttribute(attribute, resolved);
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");
  root.style.colorScheme = resolved;
}

export function ThemeProvider({
  children,
  defaultTheme = "dark",
  storageKey = "semi-theme",
  attribute = "data-theme",
}: ThemeProviderProps) {
  // The server cannot know the stored theme, so the first render uses defaultTheme (matches the server HTML);
  // ThemeScript has already painted the right theme, and the effect below syncs state without touching <html>.
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("dark");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setThemeState(readStoredTheme(storageKey) ?? defaultTheme);
    setSystemTheme(getSystemTheme());
    setReady(true);
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!media) return;
    const onChange = () => setSystemTheme(getSystemTheme());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [storageKey, defaultTheme]);

  const resolvedTheme: ResolvedTheme = theme === "system" ? systemTheme : theme;

  useEffect(() => {
    // Skip until the stored theme is read, so mount never overwrites what ThemeScript applied.
    if (ready) {
      applyTheme(resolvedTheme, attribute);
      syncStatusBarColor(); // an installed app: the system bar follows the theme
    }
  }, [ready, resolvedTheme, attribute]);

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);
      try {
        localStorage.setItem(storageKey, next);
      } catch {
        // localStorage may be disabled
      }
    },
    [storageKey],
  );

  const toggleTheme = useCallback(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"), [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({
      theme: ready ? theme : defaultTheme,
      resolvedTheme: ready ? resolvedTheme : defaultTheme === "system" ? "dark" : defaultTheme,
      mounted: ready,
      setTheme,
      toggleTheme,
    }),
    [ready, theme, resolvedTheme, defaultTheme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a <ThemeProvider>");
  }
  return context;
}

/**
 * Internal (not in index.ts): the theme, or null outside a ThemeProvider. For a component whose theme part is optional
 * (AccountMenu's `theme`), so an app that owns its theme can still render it (ds#215).
 */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext) ?? null;
}

export interface ThemeToggleProps {
  className?: string;
  size?: "sm" | "md";
}

/** Theme toggle button: seamlessly switches between Dark and Light mode. */
export function ThemeToggle({ className = "", size = "md" }: ThemeToggleProps) {
  const t = useSemiLocale();
  const { resolvedTheme, mounted, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const sizeClasses = size === "sm" ? "w-7 h-7" : "w-control h-control";

  return (
    <button data-semi="ThemeToggle"
      type="button"
      onClick={toggleTheme}
      title={isDark ? t.toLight : t.toDark}
      aria-label={isDark ? t.toLight : t.toDark}
      className={cn(sizeClasses, "rounded-control bg-raised hover:bg-raised-2 active:bg-raised-2 text-muted hover:text-strong flex items-center justify-center transition-hover motion-safe:active:scale-(--motion-press-icon) cursor-pointer shrink-0", FOCUS_RING, className)}
    >
      <Icon name={isDark ? "sun" : "moon"} size={size === "sm" ? "md-control" : "lg"} className={`${size === "sm" ? "icon-unset-3.5" : "icon-unset-4"} transition-opacity ${mounted ? "" : "opacity-0"}`} />
    </button>
  );
}

const THEME_OPTIONS = [
  { key: "light", icon: "sun" },
  { key: "dark", icon: "moon" },
  { key: "system", icon: "monitor" },
] as const;

/** The theme choices of a given theme context (pure, so a component may skip them without a conditional hook call). */
export function themeChoices({ theme, mounted, setTheme }: ThemeContextValue, t: ReturnType<typeof useSemiLocale>, labelsProp?: Record<Theme, string>) {
  const labels = labelsProp ?? { light: t.themeLight, dark: t.themeDark, system: t.themeSystem };
  const items: MenuItem[] = THEME_OPTIONS.map(({ key, icon }) => ({ label: labels[key], icon, radio: true, checked: mounted && theme === key, onSelect: () => setTheme(key) }));
  // the chosen mode's icon; hidden until the stored theme is read, so it never swaps after hydration
  const icon: IconName = THEME_OPTIONS.find((o) => o.key === theme)?.icon ?? "sun";
  return { items, icon, label: t.theme, mounted };
}

/** The three choices as Menu radio items (`menuitemradio`; the menu opens on the current one), the current one `checked` (none until the stored theme is known). Needs a ThemeProvider. */
export function useThemeChoices(labelsProp?: Record<Theme, string>) {
  const t = useSemiLocale();
  return themeChoices(useTheme(), t, labelsProp);
}

/**
 * The theme as an AppShell `tools` item, only for an app with neither an avatar menu nor a settings page (the route
 * header's account menu holds the theme; with no avatar menu, a `ThemeSwitcher` in the settings page): an icon that opens a Menu of Light / Dark / System with the current one checked; a level of the
 * phone drawer. Keeps "system", unlike a `toggleTheme` item.
 *
 * ```tsx
 * const theme = useThemeUtility();
 * <AppShell tools={[theme, help]} … />
 * ```
 */
export function useThemeUtility({ id = "theme", label, labels }: { id?: string; label?: string; labels?: Record<Theme, string> } = {}): ShellNavItem {
  const choices = useThemeChoices(labels);
  return { id, label: label ?? choices.label, icon: choices.icon, iconHidden: !choices.mounted, menu: choices.items };
}

export interface ThemeSwitcherProps {
  /**
   * `segmented` (default): the three choices side by side, for the settings page of an app with no avatar menu. `menu`:
   * one icon button (the chosen mode's icon) whose Menu lists the three with the current one checked, for the header
   * of a screen outside an app (docs, marketing). In an app the route header's account avatar menu holds the theme.
   * @default "segmented"
   */
  variant?: "segmented" | "menu";
  /** Show the text label next to each icon (default: icons only, label in the tooltip). `segmented` only. */
  showLabels?: boolean;
  /** Stretch to the container width (sidebar footers, settings rows). `segmented` only. */
  fullWidth?: boolean;
  /** Override the labels (default: the SemiLocaleProvider strings). */
  labels?: Record<Theme, string>;
  className?: string;
}

/** Three-way theme picker (Sáng · Tối · Hệ thống): segmented for settings pages and sidebar footers, `variant="menu"` as one icon button. ThemeToggle is the one-tap dark/light flip. */
export function ThemeSwitcher({ variant = "segmented", ...props }: ThemeSwitcherProps) {
  return variant === "menu" ? <ThemeMenuButton labels={props.labels} className={props.className} /> : <ThemeSegments {...props} />;
}

function ThemeMenuButton({ labels, className = "" }: { labels?: Record<Theme, string>; className?: string }) {
  const { items, icon, label, mounted } = useThemeChoices(labels);
  return (
    <Menu
      label={label}
      items={items}
      trigger={
        <Tooltip content={label}>
          <button data-semi="ThemeSwitcher" type="button" aria-label={label} className={cn(BTN_SUBTLE, BTN_ICON, className)}>
            <Icon name={icon} size="lg" className={cn("icon-unset-4 transition-opacity", !mounted && "opacity-0")} />
          </button>
        </Tooltip>
      }
    />
  );
}

function ThemeSegments({ showLabels = false, fullWidth = false, labels: labelsProp, className = "" }: Omit<ThemeSwitcherProps, "variant">) {
  const t = useSemiLocale();
  const labels = labelsProp ?? { light: t.themeLight, dark: t.themeDark, system: t.themeSystem };
  const { theme, mounted, setTheme } = useTheme();
  return (
    <div
      data-semi="ThemeSwitcher"
      role="radiogroup"
      aria-label={t.theme}
      className={`${fullWidth ? "flex w-full" : "inline-flex"} items-center gap-0.5 bg-raised p-1 h-control pointer-coarse:max-sm:h-auto semi-touch:h-auto rounded-control shrink-0 ${className}`}
    >
      {THEME_OPTIONS.map(({ key, icon }) => {
        // Nothing is selected until the stored theme is known (avoids flashing defaultTheme as selected).
        const on = mounted && theme === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={labels[key]}
            title={labels[key]}
            onClick={() => setTheme(key)}
            className={`${fullWidth ? "flex-1" : ""} ${showLabels ? "px-2.5" : "w-control"} h-full motion-safe:active:scale-(--motion-press) transition-hover pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control inline-flex items-center justify-center gap-1.5 text-control font-medium whitespace-nowrap transition-hover cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid ${
              on ? "bg-raised-2 text-strong" : "text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover"
            }`}
          >
            <Icon name={icon} size={showLabels ? "md-control" : "lg"} className="icon-unset-3.5 shrink-0" />
            {showLabels && <span>{labels[key]}</span>}
          </button>
        );
      })}
    </div>
  );
}
