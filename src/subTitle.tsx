"use client";

// A two-column page's item screen on a phone has one title row, as a pushed screen on iOS does: ‹ + the item's name in
// place of the page title, the page's actions at its end (Page provides it, PageTitle draws it). Internal.
// CSS shows it from `data-sub-screen` of the page column, so the server HTML is exact (styles/base-global.css).
import React, { createContext, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { WorkTitle } from "./workTitle";
import { cn, FOCUS_RING } from "../styles/utils";

export interface SubTitle {
  /** The item's name: the screen's heading. */
  label: string;
  /** Back to the list. */
  back: () => void;
}

export const SubTitleContext = createContext<SubTitle | null>(null);

/** The title row heads a phone's list of screens (two-column Page): its heading is a large title, as on iOS. */
export const SubListContext = createContext(false);

/**
 * For the item screen's title row: marks it `data-nav-compact` when the labelled actions do not leave the item's name
 * its one line (or its own room in the row), so their labels give way only then (navLabel.ts). Measured with the labels
 * on, at every render and size change.
 */
export function useNavFit(on: boolean) {
  const row = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    const el = row.current;
    if (!el) return;
    el.removeAttribute("data-nav-compact");
    const name = el.querySelector<HTMLElement>("[data-page-subnav-back] h1");
    if (!name?.getClientRects().length) return; // not a phone's item screen
    const css = getComputedStyle(name);
    const box = name.getBoundingClientRect();
    const lines = (box.height - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)) / parseFloat(css.lineHeight);
    const actions = el.querySelector("[data-page-actions]")?.getBoundingClientRect();
    const wrapped = Boolean(actions?.width && actions.top >= box.bottom - 1);
    if (lines > 1.5 || name.scrollWidth > name.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1 || wrapped) el.setAttribute("data-nav-compact", "");
  }, []);
  useLayoutEffect(() => {
    if (on) fit();
  });
  useEffect(() => {
    const el = row.current;
    if (!on || !el || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(fit);
    sizes.observe(el);
    const actions = el.querySelector("[data-page-actions]");
    if (actions) sizes.observe(actions);
    void document.fonts?.ready.then(fit);
    return () => sizes.disconnect();
  }, [on, fit]);
  return row;
}

/** The page's own heading gives way to the item's. */
export const PAGE_HEADING_GIVES_WAY = "max-md:in-data-[sub-screen=item]:hidden";

/** ‹ + the item's name. `basis-0`: the name takes what the actions leave and never pushes them to a line of their own. */
export function SubHeading({ label, back, largeTitle, className }: SubTitle & { largeTitle?: boolean; className?: string }) {
  const t = useSemiLocale();
  return (
    <div data-page-subnav-back="" className={cn("hidden max-md:in-data-[sub-screen=item]:flex flex-1 basis-0 items-start gap-2 min-w-0", className)}>
      <button
        type="button"
        onClick={back}
        aria-label={`${t.backToList}: ${label}`}
        className={cn("page-title-back -ml-2 shrink-0 size-11 rounded-full flex items-center justify-center text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING)}
      >
        <Icon name="back" size="lg" />
      </button>
      <WorkTitle title={label} className="min-w-0 flex-1" large={largeTitle} row />
    </div>
  );
}
