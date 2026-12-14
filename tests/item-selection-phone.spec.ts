// Item selection on phones: boxes hidden until a long press, inside an ItemGroup and for bare rows alike.
import { expect, test, type Page } from "@playwright/test";

const rows = (page: Page) => page.locator('[data-example="item/selection"] [data-semi=Item]');
const boxVisible = (page: Page, i: number) =>
  rows(page).nth(i).locator("[data-item-check]").evaluate((el) => getComputedStyle(el).position !== "absolute" && el.getBoundingClientRect().width > 4);

async function longPress(page: Page, i: number) {
  const box = (await rows(page).nth(i).locator("[data-semi=Icon], span.font-medium").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

for (const bare of [false, true]) {
  test(`phone: checkboxes hidden until a long press · ${bare ? "bare rows" : "ItemGroup"}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/components/item/");
    if (bare) await page.locator('[data-example="item/selection"] [data-item-list]').evaluate((el) => el.removeAttribute("data-item-list"));
    await rows(page).first().scrollIntoViewIfNeeded();
    for (const i of [0, 1, 2]) expect(await boxVisible(page, i)).toBe(false);
    await longPress(page, 0);
    await expect(rows(page).nth(0).getByRole("checkbox")).toBeChecked();
    for (const i of [0, 1, 2]) await expect.poll(() => boxVisible(page, i)).toBe(true);
    // then a tap ticks; unticking the last one leaves selection
    await rows(page).nth(1).locator("span.font-medium").first().click();
    await expect(rows(page).nth(1).getByRole("checkbox")).toBeChecked();
    await rows(page).nth(1).locator("span.font-medium").first().click();
    await rows(page).nth(0).locator("span.font-medium").first().click();
    await expect(rows(page).nth(0).getByRole("checkbox")).not.toBeChecked();
    for (const i of [0, 1, 2]) await expect.poll(() => boxVisible(page, i)).toBe(false);
  });
}
