"use client";

// Internal (not exported from index.ts). The page header of a wide layout (md and up, docs/DESIGN_SYSTEM.md "Page header"):
// the page's title and its `actions` are drawn in AppShell's route header, on its one row, and the card has no title row.
// `Page` hands its `PageTitle` over: the title and the actions are portaled into two holders of the `RouteHeader`
// (`ShellTitleBridge`), and the header drops the trail's last crumb (the title is the current page). Below md, in a
// `PageTitle` outside `Page`, and before mount, the title row stays where it always was, so the server HTML has it.
// A third holder sits after the title: a `Page` whose SubNav has no room beside the content portals the SubNav's sheet
// trigger there (`subNavEl`) and claims it (`claimSubNav`), so the header's fold maths counts the trigger.
// A fourth holder is the search at the right end (`searchEl`, round 114c E3, 114d F1): the `SearchPill` of a page with one list
// and no other content panel portals itself there and claims it (`claimSearch`). It is an icon that opens the field; while it
// holds a query (`searchHolds`) the field stays, so the header's fold maths makes room for it (the actions into ⋯ first) and
// keeps the icon (`searchCompact`) when even that leaves no room for the title.
import React, { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";

export interface ShellTitleClaim {
  /** The page's title is drawn in the header (its last crumb is left out). */
  title: boolean;
  /** The page has actions of its own: the header shows them, or a ⋯ that opens them when it is narrow. */
  actions: boolean;
  /**
   * The title stays in the content (a tablet page with a parent, E9): the header draws the parents as an overline and, once the
   * title has scrolled under it, a copy of the title.
   */
  content?: boolean;
  /** The title's plain text, when it is one: a trail's last crumb that reads the same is the title, not a level the page shows elsewhere. */
  text?: string;
}

export interface ShellTitleBridge {
  titleEl: HTMLElement | null;
  setTitleEl: (el: HTMLElement | null) => void;
  actionsEl: HTMLElement | null;
  setActionsEl: (el: HTMLElement | null) => void;
  /** After the title in the left slot: the SubNav's dropdown trigger of a page that has no room for the card. */
  subNavEl: HTMLElement | null;
  setSubNavEl: (el: HTMLElement | null) => void;
  /** A page draws its SubNav trigger in `subNavEl`; the returned function takes it back (only if no later claim replaced it). */
  claimSubNav: () => () => void;
  subNavClaimed: boolean;
  /** At the right end of the header, after the page's actions: where a list page's `SearchPill` is drawn (E3). */
  searchEl: HTMLElement | null;
  setSearchEl: (el: HTMLElement | null) => void;
  /** A `SearchPill` draws itself in `searchEl`; the returned function takes it back (only if no later claim replaced it). */
  claimSearch: () => () => void;
  searchClaimed: boolean;
  /** The header's search holds a query: it stays open (the pill sets it). */
  searchHolds: boolean;
  setSearchHolds: (v: boolean) => void;
  /** The header has no room for the field with its query: it stays the icon button (the header sets it). */
  searchCompact: boolean;
  setSearchCompact: (v: boolean) => void;
  claimed: ShellTitleClaim;
  /** The page says what it hands over; the returned function takes it back (only if no later claim replaced it). */
  claim: (c: ShellTitleClaim) => () => void;
  /** The route has parents above the page (AppShell sets it from the trail): a tablet shows its title in the content then. */
  parent: boolean;
  /** Labels of the places the page already shows its path (the SubNav's active item, the active tab): the trail leaves them out. */
  shown: readonly string[];
  /** The page says what it shows; the returned function takes it back (only if no later claim replaced it). */
  claimShown: (labels: readonly string[]) => () => void;
}

export const ShellTitleContext = createContext<ShellTitleBridge | null>(null);

const NONE: ShellTitleClaim = { title: false, actions: false };
const NO_LABELS: readonly string[] = [];

/** AppShell's side: the holders' elements and the page's claim. */
export function useShellTitleBridge(): ShellTitleBridge {
  const [titleEl, setTitleEl] = useState<HTMLElement | null>(null);
  const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
  const [subNavEl, setSubNavEl] = useState<HTMLElement | null>(null);
  const [subNavClaimed, setSubNavClaimed] = useState(false);
  const [searchEl, setSearchEl] = useState<HTMLElement | null>(null);
  const [searchClaimed, setSearchClaimed] = useState(false);
  const [searchCompact, setSearchCompact] = useState(false);
  const [searchHolds, setSearchHolds] = useState(false);
  const [claimed, setClaimed] = useState<ShellTitleClaim>(NONE);
  const [shown, setShown] = useState<readonly string[]>(NO_LABELS);
  const shownToken = useRef(0);
  const token = useRef(0);
  const subToken = useRef(0);
  const searchToken = useRef(0);
  const claimSearch = useCallback(() => {
    const mine = ++searchToken.current;
    setSearchClaimed(true);
    return () => {
      if (searchToken.current !== mine) return;
      setSearchClaimed(false);
      setSearchHolds(false);
    };
  }, []);
  const claimSubNav = useCallback(() => {
    const mine = ++subToken.current;
    setSubNavClaimed(true);
    return () => {
      if (subToken.current === mine) setSubNavClaimed(false);
    };
  }, []);
  const claim = useCallback((c: ShellTitleClaim) => {
    const mine = ++token.current;
    setClaimed((p) => (p.title === c.title && p.actions === c.actions && !p.content === !c.content && p.text === c.text ? p : c));
    return () => {
      if (token.current === mine) setClaimed(NONE);
    };
  }, []);
  const claimShown = useCallback((labels: readonly string[]) => {
    const mine = ++shownToken.current;
    setShown((p) => (p.length === labels.length && p.every((l, i) => l === labels[i]) ? p : labels));
    return () => {
      if (shownToken.current === mine) setShown(NO_LABELS);
    };
  }, []);
  // `parent` is AppShell's to set (it knows the trail): `useBridgeWithParent` puts it in
  return useMemo(
    () => ({ titleEl, setTitleEl, actionsEl, setActionsEl, subNavEl, setSubNavEl, claimSubNav, subNavClaimed, searchEl, setSearchEl, claimSearch, searchClaimed, searchHolds, setSearchHolds, searchCompact, setSearchCompact, claimed, claim, parent: false, shown, claimShown }),
    [titleEl, actionsEl, subNavEl, claimSubNav, subNavClaimed, searchEl, claimSearch, searchClaimed, searchHolds, searchCompact, claimed, claim, shown, claimShown],
  );
}

/** AppShell's bridge with the route's parents: what a page needs to tell its title's place (E9). */
export function useBridgeWithParent(bridge: ShellTitleBridge, parent: boolean): ShellTitleBridge {
  return useMemo(() => (bridge.parent === parent ? bridge : { ...bridge, parent }), [bridge, parent]);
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

/** A tablet (E9): md up to below xl, both iPad orientations. Desktop and phone keep their title where it was. */
export const TABLET_QUERY = "(48rem <= width < 80rem)";
const subscribeTablet = (cb: () => void) => {
  const q = window.matchMedia(TABLET_QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
/** Whether the width is a tablet's (false on the server and in the first client render, so the hydrated HTML matches). */
export function useTabletShell(): boolean {
  return useSyncExternalStore(subscribeTablet, () => window.matchMedia(TABLET_QUERY).matches, () => false);
}
