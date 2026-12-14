// Internal (not exported from index.ts): a tap on the tab you are already on (MobileTabBar), as a native tab bar does it.
// On a screen over the tab's first one it goes back there; on the first screen it scrolls the page to the top. In order:
// a screen over the bar (DetailOverlay: a record, "Giao diện"), another route of the tab (the link goes to the tab's
// own), a two-column Page's item screen or a ListReader's reader (its own ‹), else the top of the page.

const screens: (() => void)[] = []; // top last

/** A screen over the tab's first one, the bar still under it: the tap runs `back`. Returns the removal (an effect's cleanup). */
export function pushTabScreen(back: () => void): () => void {
  screens.push(back);
  return () => {
    const i = screens.indexOf(back);
    if (i >= 0) screens.splice(i, 1);
  };
}

const path = (p: string) => p.replace(/\/+$/, "");

/** The URL is the tab's own screen: its path, and the query its link names (filters and `?sub=` beside it do not count). */
export function isTabScreen(link: string, current: string): boolean {
  const to = new URL(link, current);
  const at = new URL(current);
  let same = path(to.pathname) === path(at.pathname);
  to.searchParams.forEach((v, k) => {
    if (at.searchParams.get(k) !== v) same = false;
  });
  return same;
}

/** The page's own scrollers back to the top: the card and what scrolls in it at half its height or more, never a small box. */
function scrollToTop() {
  const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const card = document.querySelector<HTMLElement>("[data-shell-card]");
  if (card) {
    const min = card.clientHeight / 2;
    for (const el of [card, ...card.querySelectorAll<HTMLElement>("*")]) {
      // a hidden kept-alive route has no height: it keeps its place
      if (el.scrollTop > 0 && el.clientHeight >= min && el.tagName !== "TEXTAREA") el.scrollTo({ top: 0, behavior });
    }
  }
  window.scrollTo({ top: 0, behavior });
}

/**
 * A plain tap on the active tab; `link`: its href, when it is a link. True: used here, the link must not navigate.
 * False: the screen is another route of this tab, the link takes it to the tab's first screen.
 */
export function retapTab(link?: string): boolean {
  const over = screens[screens.length - 1];
  if (over) {
    over();
    return true;
  }
  if (link && !isTabScreen(link, window.location.href)) return false;
  // (a ‹ that is not on show, list and reader side by side, has no box)
  const own = '[data-page-column][data-sub-screen="item"] [data-page-subnav-back] button, [data-reader-open] [data-reader-back]';
  const back = [...document.querySelectorAll<HTMLElement>(own)].find((b) => b.getClientRects().length > 0);
  if (back) back.click();
  else scrollToTop();
  return true;
}
