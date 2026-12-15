"use client";

// Internal (not exported from index.ts). The page header of a wide layout (md and up, docs/DESIGN_SYSTEM.md "Page header"):
// the page's title and its `actions` are drawn in AppShell's route header, on its one row, and the card has no title row.
// `Page` hands its `PageTitle` over: the title and the actions are portaled into two holders of the `RouteHeader`
// (`ShellTitleBridge`), and the header drops the trail's last crumb (the title is the current page). Below md, in a
// `PageTitle` outside `Page`, and before mount, the title row stays where it always was, so the server HTML has it.
// A third holder sits after the title: a `Page` whose SubNav has no room beside the content portals the SubNav's sheet
// trigger there (`subNavEl`) and claims it (`claimSubNav`), so the header's fold maths counts the trigger.
import React, { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";

export interface ShellTitleClaim {
  /** The page's title is drawn in the header (its last crumb is left out). */
  title: boolean;
  /** The page has actions of its own: the header shows them, or a ⋯ that opens them when it is narrow. */
  actions: boolean;
}

export interface ShellTitleBridge {
  titleEl: HTMLElement | null;
  setTitleEl: (el: HTMLElement | null) => void;
  actionsEl: HTMLElement | null;
  setActionsEl: (el: HTMLElement | null) => void;
  /** After the title in the left slot: the SubNav's sheet trigger of a page that has no room for the card. */
  subNavEl: HTMLElement | null;
  setSubNavEl: (el: HTMLElement | null) => void;
  /** A page draws its SubNav trigger in `subNavEl`; the returned function takes it back (only if no later claim replaced it). */
  claimSubNav: () => () => void;
  subNavClaimed: boolean;
  claimed: ShellTitleClaim;
  /** The page says what it hands over; the returned function takes it back (only if no later claim replaced it). */
  claim: (c: ShellTitleClaim) => () => void;
}

export const ShellTitleContext = createContext<ShellTitleBridge | null>(null);

const NONE: ShellTitleClaim = { title: false, actions: false };

/** AppShell's side: the holders' elements and the page's claim. */
export function useShellTitleBridge(): ShellTitleBridge {
  const [titleEl, setTitleEl] = useState<HTMLElement | null>(null);
  const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
  const [subNavEl, setSubNavEl] = useState<HTMLElement | null>(null);
  const [subNavClaimed, setSubNavClaimed] = useState(false);
  const [claimed, setClaimed] = useState<ShellTitleClaim>(NONE);
  const token = useRef(0);
  const subToken = useRef(0);
  const claimSubNav = useCallback(() => {
    const mine = ++subToken.current;
    setSubNavClaimed(true);
    return () => {
      if (subToken.current === mine) setSubNavClaimed(false);
    };
  }, []);
  const claim = useCallback((c: ShellTitleClaim) => {
    const mine = ++token.current;
    setClaimed((p) => (p.title === c.title && p.actions === c.actions ? p : c));
    return () => {
      if (token.current === mine) setClaimed(NONE);
    };
  }, []);
  return useMemo(
    () => ({ titleEl, setTitleEl, actionsEl, setActionsEl, subNavEl, setSubNavEl, claimSubNav, subNavClaimed, claimed, claim }),
    [titleEl, actionsEl, subNavEl, claimSubNav, subNavClaimed, claimed, claim],
  );
}

const QUERY = "(min-width: 48rem)";
const subscribe = (cb: () => void) => {
  const q = window.matchMedia(QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
/** md and up (false on the server and in the first client render, so the hydrated HTML matches). */
export function useWideShell(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
