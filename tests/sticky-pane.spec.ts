// The stuck state of a bar above a pane that scrolls (round 114a, A1, A2): a fixed page (AppShell page="fixed", Page fixed,
// ListReaderLayout) keeps its card still and scrolls its list pane, so the StickyContextBar is not in what scrolls.
// /demo/sticky-fixed/ is that page; ?lazy=1 loads 20 rows more each time the list nears its end (a feed).
import { expect, test, type Page } from "@playwright/test";

const SIZES = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "small tablet / split view (664px up, below 768px)", width: 700, height: 900 },
];

const bar = (page: Page) => page.locator("[data-sticky-bar]");
const listTop = (page: Page) => page.evaluate(() => document.querySelector<HTMLElement>("[data-reader-list]")!.scrollTop);
async function overList(page: Page) {
  // a slow load has no box yet (CI), and the page may mount its list again on hydration between the two calls: wait for a box
  const list = page.locator("[data-reader-list]");
  await expect.poll(async () => (await list.boundingBox())?.height ?? 0).toBeGreaterThan(0);
  const box = (await list.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(200, box.height / 2));
}

for (const s of SIZES) {
  test(`fixed two-pane page, ${s.name}: the bar is stuck while the list pane is scrolled, not at its top`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto("/demo/sticky-fixed/");
    await expect(page.locator("[data-reader-list]")).toBeVisible();
    // the card does not scroll: the bar is not in a scroller
    expect(await page.evaluate(() => document.getElementById("main")!.scrollHeight - document.getElementById("main")!.clientHeight)).toBeLessThanOrEqual(1);
    await expect(bar(page)).not.toHaveAttribute("data-stuck", "");
    await overList(page);

    await page.mouse.wheel(0, 400);
    await expect.poll(() => listTop(page)).toBeGreaterThan(300);
    await expect(bar(page)).toHaveAttribute("data-stuck", "");
    // the page's actions are still on its title row, so the bar adds none of its own
    await expect(bar(page)).toHaveAttribute("data-stuck-pane", "");
    await expect(bar(page).locator(".semi-bar-actions")).toBeHidden();

    // a pixel or two of wobble near the top changes nothing; back at the top the bar is not stuck
    await page.evaluate(() => { document.querySelector<HTMLElement>("[data-reader-list]")!.scrollTop = 3; });
    await expect(bar(page)).toHaveAttribute("data-stuck", "");
    await page.evaluate(() => { document.querySelector<HTMLElement>("[data-reader-list]")!.scrollTop = 0; });
    await expect(bar(page)).not.toHaveAttribute("data-stuck", "");
    await expect(bar(page)).not.toHaveAttribute("data-stuck-pane", "");
  });
}

test("fixed two-pane page: opening a record keeps the stuck state of the list, and the reader's own scroll never sets it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/sticky-fixed/");
  await overList(page);
  await page.mouse.wheel(0, 400);
  await expect(bar(page)).toHaveAttribute("data-stuck", "");
  await page.getByRole("button", { name: /Thư trao đổi #10 / }).click();
  await expect(page.locator("[data-reader-pane] [data-reader-header]")).toBeVisible();
  await expect(bar(page)).toHaveAttribute("data-stuck", "");
  // scrolling the list back to the top clears it; the reader is not what the bar follows
  await page.evaluate(() => { document.querySelector<HTMLElement>("[data-reader-list]")!.scrollTop = 0; });
  await expect(bar(page)).not.toHaveAttribute("data-stuck", "");
});

test("fixed two-pane page: rows appended while scrolling change nothing at the threshold (no flip, no write, no reversal)", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __flips: number; __writes: string[]; __scrolling: number };
    w.__flips = 0;
    w.__writes = [];
    // the page may render the bar again on hydration: count on the document, not on one element
    new MutationObserver((m) => {
      for (const r of m) if ((r.target as Element).hasAttribute?.("data-sticky-bar")) w.__flips++;
    }).observe(document, { attributes: true, attributeFilter: ["data-stuck"], subtree: true });
    w.__scrolling = -1e9;
    addEventListener("wheel", () => (w.__scrolling = performance.now()), { capture: true, passive: true });
    const d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!;
    Object.defineProperty(Element.prototype, "scrollTop", {
      ...d,
      set(v: number) {
        if (performance.now() - w.__scrolling < 600) w.__writes.push(`scrollTop=${v}`);
        d.set!.call(this, v);
      },
    });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/sticky-fixed/?lazy=1");
  const rows = () => page.locator("[data-reader-list] [data-semi=Item], [data-reader-list] a, [data-reader-list] button").count();
  const before = await rows();
  await overList(page);
  let last = 0;
  for (let i = 0; i < 120; i++) {
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(8);
    const now = await listTop(page);
    expect(now, "a scroll down never goes back").toBeGreaterThanOrEqual(last - 0.5);
    last = now;
  }
  await expect.poll(rows, { message: "rows were appended while scrolling" }).toBeGreaterThan(before);
  await expect(bar(page)).toHaveAttribute("data-stuck", "");
  const w = await page.evaluate(() => {
    const x = window as unknown as { __flips: number; __writes: string[] };
    return { flips: x.__flips, writes: x.__writes };
  });
  expect(w.flips, "data-stuck changed once, on the way down").toBe(1);
  expect(w.writes, "no scroll position written while scrolling").toEqual([]);
});

test("fixed two-pane page, phone: the card is the one scroller and the bar sticks in it as before (375x667)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/demo/sticky-fixed/");
  await expect(bar(page)).toBeVisible();
  const box = (await page.locator("[data-reader-list]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, Math.min(600, box.y + 60));
  await page.mouse.wheel(0, 500);
  await expect.poll(() => page.evaluate(() => document.getElementById("main")!.scrollTop)).toBeGreaterThan(200);
  await expect(bar(page)).toHaveAttribute("data-stuck", "");
  await expect(bar(page)).not.toHaveAttribute("data-stuck-pane", "");
});

test("a page that scrolls as a whole keeps its bar in its own scroller (no pane mode)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/demo/sticky-list/");
  await page.locator("[data-sticky-bar]").waitFor();
  await expect(bar(page)).not.toHaveAttribute("data-stuck-pane", "");
  await page.mouse.move(640, 450);
  await page.mouse.wheel(0, 600);
  await expect(bar(page)).toHaveAttribute("data-stuck", "");
  await expect(bar(page)).not.toHaveAttribute("data-stuck-pane", "");
});
