"use client";

// Page-level actions (Thêm máy in, Thêm automation…) live in the top-right corner of the page header.
// The page renders <PageActionsSlot /> in its header; a tab renders its buttons inside <PageActions>, which portals them there.
import React, { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import { cn, TOUCH_ROW } from "../styles/utils";

const SlotContext = createContext<{ el: HTMLElement | null; setEl: (el: HTMLElement | null) => void } | null>(null);

export function PageActionsProvider({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  return <SlotContext.Provider value={{ el, setEl }}>{children}</SlotContext.Provider>;
}

/** Where the actions appear: the right end of the page header row. */
export function PageActionsSlot({ className = "" }: { className?: string }) {
  const ctx = useContext(SlotContext);
  return <div data-semi="PageActionsSlot" data-page-actions-slot="" data-sticky-toolbar="" ref={ctx?.setEl} className={cn("flex items-center gap-2 shrink-0 empty:hidden", TOUCH_ROW, className)} />;
}

/** Renders its children in the page header slot (inline when the page has no slot). */
export function PageActions({ children }: { children: React.ReactNode }) {
  const ctx = useContext(SlotContext);
  if (!ctx?.el) return ctx ? null : <div data-semi="PageActions" className={cn("flex items-center justify-end gap-2", TOUCH_ROW)}>{children}</div>;
  return createPortal(children, ctx.el);
}
