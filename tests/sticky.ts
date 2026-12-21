// Helpers of the sticky specs: a StickyContextBar is native `position: sticky` (round 114b, B2), so the scroll position at
// which it sticks is read from where it sits, never from a number Semi writes.
import type { Page } from "@playwright/test";

/** The hook of StickyContextBar has run on the page's scroller. */
export const pinReady = (page: Page) => page.waitForFunction(() => document.getElementById("main")?.hasAttribute("data-sticky-host"));

/** The scroll position at which the bar sticks: where it sits in the page, less the offset it sticks at. Read at the top. */
export const stickAt = (page: Page) =>
  page.evaluate(() => {
    const m = document.getElementById("main")!;
    const bar = document.querySelector<HTMLElement>("[data-sticky-bar]")!;
    const edge = m.getBoundingClientRect().top + m.clientTop + (parseFloat(getComputedStyle(m).paddingTop) || 0);
    return Math.max(0, Math.round(bar.getBoundingClientRect().top - edge + m.scrollTop - (parseFloat(getComputedStyle(bar).top) || 0)));
  });
