// The first content of every page sits the same distance below the route header: the page's 24px top padding, flowing page or
// fixed page, at every tablet width (round 114b, B3; the same idea as the A8 sweep of card rows). A fixed page used to hold its
// sticky toolbar inside its own padding, which cancelled the toolbar's negative margin: its search sat 34px below the header on
// mail and tickets, 24px on orders. The SubNav's sheet trigger (below the width where the card fits) is in the route header
// (B6), so a page with a SubNav starts at 24px too.
import { expect, test, type Page } from "@playwright/test";

const SIZES = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
];
// every docs page that draws a Page in AppShell's content card
const PAGES = [
  "/demo/showcase/",
  "/demo/showcase/orders/",
  "/demo/showcase/mail/",
  "/demo/showcase/email/",
  "/demo/showcase/settings/",
  "/demo/showcase/orders/new/",
  "/demo/sticky-fixed/",
  "/demo/sticky-list/",
  "/demo/sticky-tabs/",
  "/demo/sticky-reader/",
  "/demo/list-reader/",
  "/demo/settings-list/",
  "/demo/workspace/",
  "/demo/app-shell/",
];
const WANT = 24;

/** The top of the first thing drawn in the content card (a control, text, a heading, a table, a card or other painted box),
 * counted from the card's top, which is the route header's bottom. */
async function firstContent(page: Page) {
  return page.evaluate(() => {
    const card = document.querySelector<HTMLElement>("[data-shell-card]");
    if (!card) return null;
    const bg = getComputedStyle(card).backgroundColor;
    const base = card.getBoundingClientRect().top;
    const painted = (e: Element): number | null => {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      if (cs.visibility === "hidden" || cs.display === "none" || cs.position === "fixed" || r.width < 8 || r.height < 8) return null;
      if (e.closest("[aria-hidden=true],[hidden],[inert]") || (cs.pointerEvents === "none" && cs.position === "absolute")) return null;
      // a heading's `semi-marks` room above its text (padding-top, undone by a negative margin) is not part of its look
      if (e.matches("h1,h2,h3,h4")) return r.top + parseFloat(cs.paddingTop);
      if (e.matches("input,button,select,textarea,img,canvas,table,[role=tablist]")) return r.top;
      for (const n of Array.from(e.childNodes)) {
        if (n.nodeType !== 3 || !n.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        return range.getBoundingClientRect().top;
      }
      const ruled = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none";
      // a strip that paints the card's own colour (a sticky bar's) is not content
      if ((cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== bg) || ruled || cs.boxShadow !== "none") return r.top;
      return null;
    };
    for (const e of Array.from(card.querySelectorAll("*"))) {
      const top = painted(e);
      if (top !== null) return Math.round((top - base) * 10) / 10;
    }
    return null;
  });
}

for (const s of SIZES) {
  test(`${s.name} ${s.width}x${s.height}: the first content of every page is ${WANT}px below the header, fixed pages too (within 2px)`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    const off: string[] = [];
    for (const path of PAGES) {
      await page.goto(path);
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      await expect(page.locator("[data-shell-card]")).toBeVisible();
      const top = await firstContent(page);
      if (top === null || Math.abs(top - WANT) > 2) off.push(`${path}: ${top}`);
    }
    expect(off, "pages whose first content is not 24px below the header").toEqual([]);
  });
}
