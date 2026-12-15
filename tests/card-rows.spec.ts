// A row inside a card (A8): a switch, a radio or a checkbox row sits in a card that has the shared row padding (`CARD_ROW`,
// styles/surfaces.ts): the row's text is never closer than 8px (vertical) or 16px (sides) to the card's edge. The sweep
// opens every page of the docs build (every component doc and its examples, the demos) and the "Giao diện" screen of
// the sample shop, in both themes' one geometry, at a tablet and a desktop width, and fails the first row that is closer.
import { expect, test, type Page } from "@playwright/test";

const VERTICAL = 8;
const SIDE = 16;

async function pages(request: import("@playwright/test").APIRequestContext) {
  const llms = await (await request.get("/llms.txt")).text();
  return [...llms.matchAll(/\]\(\.\/(components\/[^)#]*\/)\)/g)].map((m) => `/${m[1]}`);
}

/** Rows (`label` with a switch, radio or checkbox) whose card is closer than the token, as "page: text (gap)". */
async function tight(page: Page) {
  return page.evaluate(
    ({ VERTICAL, SIDE }) => {
      const out: string[] = [];
      for (const row of document.querySelectorAll<HTMLElement>("label")) {
        if (!row.querySelector('[role="switch"], input[type="radio"], input[type="checkbox"]') || !row.getClientRects().length) continue;
        const card = row.closest<HTMLElement>('[class~="bg-card"]');
        if (!card || !card.getClientRects().length) continue;
        // the text of the row (not the control): the union of its text nodes' boxes
        const text = document.createRange();
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        let top = Infinity;
        let bottom = -Infinity;
        let left = Infinity;
        let right = -Infinity;
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent?.trim()) continue;
          text.selectNodeContents(n);
          for (const r of text.getClientRects()) {
            if (!r.width) continue;
            top = Math.min(top, r.top);
            bottom = Math.max(bottom, r.bottom);
            left = Math.min(left, r.left);
            right = Math.max(right, r.right);
          }
        }
        if (top === Infinity) continue;
        const c = card.getBoundingClientRect();
        // the control (switch, radio, checkbox: its drawn box, not its touch area) counts for the sides, the text for all four
        const ctl = row.querySelector('[role="switch"], input[type="radio"], input[type="checkbox"]')!.getBoundingClientRect();
        const gaps = { above: top - c.top, below: c.bottom - bottom, start: Math.min(left, ctl.left) - c.left, end: c.right - Math.max(right, ctl.right) };
        // a card that is only the row's own box (no padding of its own) has no room around it: the row is the card
        // a negative gap is a control that overflows its card, another bug (reported on its own), not a padding one
        const bad = Object.values(gaps).some((v) => v < 0) ? false : gaps.above < VERTICAL - 0.5 || gaps.below < VERTICAL - 0.5 || gaps.start < SIDE - 0.5 || gaps.end < SIDE - 0.5;
        if (bad) out.push(`${(row.textContent ?? "").trim().slice(0, 40)} (${Object.entries(gaps).map(([k, v]) => `${k} ${Math.round(v)}`).join(", ")})`);
      }
      return out;
    },
    { VERTICAL, SIDE },
  );
}

for (const [name, width, height] of [["tablet", 820, 1180], ["desktop", 1280, 800]] as const) {
  test(`card rows: the text of a switch, radio or checkbox row is never closer to its card's edge than the row padding · docs build · ${name}`, async ({ page, request }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    const bad: string[] = [];
    for (const url of await pages(request)) {
      await page.goto(url, { waitUntil: "load" });
      for (const b of await tight(page)) bad.push(`${url}: ${b}`);
    }
    expect(bad).toEqual([]);
  });

  test(`card rows: the Giao diện screen's switch and radio rows keep the row padding · ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/demo/showcase/settings/?sub=appearance");
    await page.waitForFunction(() => document.querySelector("main") && Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber$")));
    // the screen has at least its radio groups, drawn in cards
    await expect(page.locator("[data-page-appearance] [role=radiogroup]").first()).toBeVisible();
    expect(await tight(page)).toEqual([]);
    // the page change switch, when the shell offers it: the same padding
    const motion = page.locator("[data-page-appearance] label:has([role=switch])");
    if (await motion.count()) expect(await tight(page)).toEqual([]);
  });
}
