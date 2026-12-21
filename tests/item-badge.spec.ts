// Item badge: inline right after the wrapped title's last word, the title keeping the full width.
import { expect, test, type Page } from "@playwright/test";

async function check(page: Page) {
  const rows = page.locator('[data-example="item/selection"] [data-semi=Item]');
  for (const i of [0, 1]) {
    const geo = await rows.nth(i).evaluate((row) => {
      const badge = row.querySelector("[data-item-badge]")!;
      const title = badge.parentElement!;
      const text = document.createRange();
      text.selectNodeContents(title.firstChild!);
      const lines = [...text.getClientRects()];
      const last = lines[lines.length - 1];
      const b = badge.getBoundingClientRect();
      const block = title.parentElement!.getBoundingClientRect(); // the title + description column
      return { lines: new Set(lines.map((r) => Math.round(r.top))).size, last: { right: last.right, top: last.top, bottom: last.bottom }, b: { left: b.left, top: b.top, bottom: b.bottom }, titleW: title.getBoundingClientRect().width, blockW: block.width };
    });
    // the title takes its column's full width: the badge does not narrow it
    expect(Math.abs(geo.titleW - geo.blockW)).toBeLessThan(1);
    // the badge sits on the title's last line, after its last word (or alone at the start of the next line)
    const sameLine = geo.b.top < geo.last.bottom && geo.b.bottom > geo.last.top;
    if (sameLine) expect(geo.b.left).toBeGreaterThanOrEqual(geo.last.right);
    else expect(geo.b.top).toBeGreaterThanOrEqual(geo.last.bottom - 2);
  }
}

test("Item badge follows the wrapped title's last word · 375", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/components/item/");
  await page.locator('[data-example="item/selection"]').scrollIntoViewIfNeeded();
  await check(page);
});

test("Item badge follows the wrapped title's last word · narrow list at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/item/");
  // a list column as narrow as a list + reader's (sm list width)
  await page.locator('[data-example="item/selection"] [data-item-list]').evaluate((el) => ((el as HTMLElement).style.width = "260px"));
  await check(page);
  const wrapped = await page.locator('[data-example="item/selection"] [data-semi=Item]').first().evaluate((row) => {
    const t = row.querySelector("[data-item-badge]")!.parentElement!;
    const r = document.createRange();
    r.selectNodeContents(t.firstChild!);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  });
  expect(wrapped).toBeGreaterThan(1); // the case under test: the title wraps
});
