"use client";

// Phones (< md): native-style bottom tab bar with up to 6 primary navigation items.
import React, { useLayoutEffect, useRef } from "react";
import { useSemiLocale } from "./locale";
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { sheetCovers, subscribeSheetInset } from "./sheetInset";
import { NavMark, navMark, type NavMarkData } from "./navMark";
import { retapTab } from "./tabRetap";
import { useSlideMark } from "./slideMark";

export interface MobileTabItem {
  id: string;
  icon: IconName;
  title: string;
  shortTitle?: string;
  href?: string;
  /** A number on the icon ("99+" above 99, nothing at 0), only when the app's owner asks for numbers: else `dot`. */
  count?: number;
  /** Something is new behind this tab: a dot on the icon (`count` wins). */
  dot?: boolean;
}

/** Height of the bar above the safe area; AppShell pads its main scroll area by this much. */
export const TAB_BAR_PAD = "max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]";

/**
 * The phone's bottom tab bar. A tap on the active tab goes back to that tab's first screen from a screen over it (a
 * deeper route with a `href`, a record in a `DetailOverlay`, a two-column Page's item screen, "Giao diện" among them), and on the
 * first screen scrolls the page to the top; `onSelect` still runs.
 */
export function MobileTabBar({
  tabs,
  active,
  onSelect,
  moreOpen = false,
  onToggleMore,
  moreLabel = "Menu",
  moreDot = false,
}: {
  tabs: MobileTabItem[];
  active: string;
  onSelect?: (id: string) => void;
  /** When the app has more routes than fit on the bottom bar, show a final "Menu" tab that opens a sheet. */
  moreOpen?: boolean;
  onToggleMore?: () => void;
  moreLabel?: string;
  /** A route behind the "Menu" tab has something new: a dot on it. */
  moreDot?: boolean;
}) {
  const t = useSemiLocale();
  // a non-modal sheet (Drawer nonModalAtMedium) lies over the bar: focus must not go under it. Not state: when the sheet
  // closes the bar must be usable before its focus trap gives focus back to a tab
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const set = () => void (el.inert = sheetCovers());
    if (sheetCovers()) set();
    return subscribeSheetInset(set);
  }, []);
  // the tap on the tab you are on; a modified click (a new tab) is the browser's
  const retap = (e: React.MouseEvent<HTMLElement>, link?: string) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (retapTab(link)) e.preventDefault();
  };
  // one pill under the selected tab's icon, sliding from the old tab to the new one (slideMark.tsx)
  const selMark = useSlideMark({ shape: "rounded-full" });
  const itemClass = (on: boolean) =>
    `relative flex-1 min-w-0 h-16 flex flex-col items-center justify-center gap-1 transition-hover cursor-pointer ${
      on ? "text-strong" : "text-muted"
    }`;

  // 11px under a text size (the table's tab bar label), as before (text-chrome) without one; leading-normal keeps stacked Vietnamese marks whole
  const renderInner = (icon: IconName, label: string, on: boolean, mark: NavMarkData | null = null) => (
    <>
      <span data-nav-on={on ? "" : undefined} className={`w-12 h-7 semi-touch:h-[2rem] rounded-full flex items-center justify-center transition ${on ? "bg-item-selected" : ""}`}>
        <Icon name={icon} filled={on} size="lg" />
      </span>
      <span className={`text-chrome semi-touch:text-badge semi-touch:leading-normal font-medium truncate semi-marks max-w-full px-1 ${on ? "text-strong" : "text-muted"}`}>
        {label}
      </span>
      {/* after the label in the name ("Đơn 3"); drawn on the icon's corner */}
      <NavMark mark={mark} className="absolute top-1 left-1/2 ml-1.5" />
    </>
  );

  return (
    <nav data-semi="MobileTabBar"
      data-semi-bottom-bar=""
      data-tab-bar=""
      ref={ref}
      aria-label={t.navigation}
      className="md:hidden fixed bottom-0 inset-x-0 z-drawer bg-app/95 backdrop-blur-xl border-t border-divider pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] select-none"
    >
      <div ref={selMark.ref as React.RefObject<HTMLDivElement>} {...selMark.hostProps} className="relative isolate flex items-stretch">
        {selMark.mark}
        {tabs.map((t) => {
          const on = !moreOpen && active === t.id;
          const label = t.shortTitle ?? t.title;
          if (t.href) {
            return (
              <Link
                key={t.id}
                href={t.href}
                onClick={(e) => {
                  onSelect?.(t.id);
                  if (on) retap(e, e.currentTarget.href);
                }}
                aria-current={on ? "page" : undefined}
                data-nav-item=""
                className={itemClass(on)}
              >
                {renderInner(t.icon, label, on, navMark(t))}
              </Link>
            );
          }
          return (
            <button
              key={t.id}
              type="button"
              onClick={(e) => {
                onSelect?.(t.id);
                if (on) retap(e);
              }}
              aria-current={on ? "page" : undefined}
              data-nav-item=""
                className={itemClass(on)}
            >
              {renderInner(t.icon, label, on, navMark(t))}
            </button>
          );
        })}
        {onToggleMore && (
          <button
            type="button"
            onClick={onToggleMore}
            aria-expanded={moreOpen}
            data-nav-item=""
            className={itemClass(moreOpen)}
          >
            {renderInner(moreOpen ? "close" : "menu", moreLabel, moreOpen, navMark({ dot: moreDot }))}
          </button>
        )}
      </div>
    </nav>
  );
}
