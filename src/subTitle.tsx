"use client";

// A two-column page's item screen on a phone has one title row, as a pushed screen on iOS does: ‹ + the item's name in
// place of the page title, the page's actions at its end (Page provides it, PageTitle draws it). Internal.
// CSS shows it from `data-sub-screen` of the page column, so the server HTML is exact (styles/base-global.css).
import React, { createContext } from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { WorkTitle } from "./workTitle";
import { cn, FOCUS_RING } from "../styles/utils";

export interface SubTitle {
  /** The item's name: the screen's heading. */
  label: string;
  /** Back to the list. */
  back: () => void;
  /** The row also holds actions of the page's own (not only the sub-nav toggle of wide screens). */
  actions: boolean;
}

export const SubTitleContext = createContext<SubTitle | null>(null);

/** The page's own heading gives way to the item's. */
export const PAGE_HEADING_GIVES_WAY = "max-md:in-data-[sub-screen=item]:hidden";

/** ‹ + the item's name. `basis-0`: the name takes what the actions leave and never pushes them to a line of their own. */
export function SubHeading({ label, back, largeTitle, className }: Omit<SubTitle, "actions"> & { largeTitle?: boolean; className?: string }) {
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
