// A work title clamped at two lines (PageTitle, SubpageToolbar; C-187): no inline-block word masks under the line clamp,
// because WebKit counts the line in each mask and showed only the first line. Fixture: app/demo/work-title. Chromium does
// not show the bug itself: this pins the structure that avoids it.
import { expect, test } from "@playwright/test";

for (const [width, height, lines] of [[375, 667, 2], [820, 1180, 2]] as const) {
  test(`a long work title takes its two clamped lines, its words plain inline text · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/demo/work-title/");
    const titles = page.locator("h1[data-title-clamp]");
    await expect(titles).toHaveCount(2);
    for (const h1 of await titles.all()) {
      await expect(h1).toHaveCSS("-webkit-line-clamp", "2");
      expect(await h1.evaluate((el) => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)))).toBe(lines);
      const displays = await h1.locator("[data-title-word], [data-title-word] > span").evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).display))]);
      expect(displays).toEqual(["inline"]);
    }
  });
}

test("an expanded title has its word masks again", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/demo/work-title/");
  await page.locator("[data-title-toggle]").first().click();
  const word = page.locator("h1").first().locator("[data-title-word]").first();
  await expect(word).toHaveCSS("display", "inline-block");
});
