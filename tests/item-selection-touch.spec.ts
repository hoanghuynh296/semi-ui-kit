// Selection by long press (round 114c, E2 / C-171): the one touch definition (`(pointer: coarse)`, src/touch.ts) decides, not
// the width. Every phone and iPad (both orientations) hides the checks until a 500ms press; a mouse shows them at any width.
import { expect, test, type Browser, type Page } from "@playwright/test";

const ITEM = '[data-example="item/selection"] [data-semi=Item]';
const rows = (page: Page) => page.locator(ITEM);
const boxVisible = (page: Page, i: number) =>
  rows(page).nth(i).locator("[data-item-check]").evaluate((el) => getComputedStyle(el).position !== "absolute" && el.getBoundingClientRect().width > 4);

async function press(page: Page, i: number, { hold = 700, drift = 0 }: { hold?: number; drift?: number } = {}) {
  const box = (await rows(page).nth(i).locator("span.font-medium").first().boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (drift) await page.mouse.move(x, y + drift, { steps: 4 });
  await page.waitForTimeout(hold);
  await page.mouse.up();
}

async function open(browser: Browser, width: number, height: number, touch: boolean, bare = false) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && width < 768 });
  const page = await context.newPage();
  await page.goto("/components/item/");
  if (bare) await page.locator('[data-example="item/selection"] [data-item-list]').evaluate((el) => el.removeAttribute("data-item-list"));
  await rows(page).first().scrollIntoViewIfNeeded();
  return { page, context };
}

const TOUCH_SIZES = [
  [375, 667],
  [820, 1180],
  [1180, 820],
] as const;

for (const [w, h] of TOUCH_SIZES) {
  for (const bare of [false, true]) {
    test(`touch ${w}x${h}: checkboxes hidden until a long press, a tap then ticks, the last untick leaves · ${bare ? "bare rows" : "ItemGroup"}`, async ({ browser }) => {
      const { page, context } = await open(browser, w, h, true, bare);
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
      for (const i of [0, 1, 2]) expect(await boxVisible(page, i)).toBe(false);
      await press(page, 0);
      await expect(rows(page).nth(0).getByRole("checkbox")).toBeChecked();
      for (const i of [0, 1, 2]) await expect.poll(() => boxVisible(page, i)).toBe(true);
      // then a tap ticks; unticking the last one leaves selection
      await rows(page).nth(1).locator("span.font-medium").first().click();
      await expect(rows(page).nth(1).getByRole("checkbox")).toBeChecked();
      await rows(page).nth(1).locator("span.font-medium").first().click();
      await rows(page).nth(0).locator("span.font-medium").first().click();
      await expect(rows(page).nth(0).getByRole("checkbox")).not.toBeChecked();
      for (const i of [0, 1, 2]) await expect.poll(() => boxVisible(page, i)).toBe(false);
      await context.close();
    });
  }
}

test("touch 820x1180: a short press, or one that moves more than 10px, does not start selection", async ({ browser }) => {
  const { page, context } = await open(browser, 820, 1180, true);
  await press(page, 0, { hold: 200 });
  await press(page, 1, { hold: 700, drift: 14 });
  for (const i of [0, 1, 2]) expect(await boxVisible(page, i)).toBe(false);
  await expect(page.locator(`${ITEM} input:checked`)).toHaveCount(0);
  await context.close();
});

test("touch 820x1180: while a long press is held, a keyboard or script click (detail 0) is not swallowed; the release click is", async ({ browser }) => {
  const { page, context } = await open(browser, 820, 1180, true);
  const box = (await rows(page).nth(0).locator("span.font-medium").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700); // selection mode is on, the swallow is armed
  await rows(page).nth(1).getByRole("checkbox").evaluate((el) => (el as HTMLInputElement).click());
  await expect(rows(page).nth(1).getByRole("checkbox")).toBeChecked();
  await page.mouse.up(); // the release click lands on row 0: swallowed, row 0 stays as the long press made it
  await expect(rows(page).nth(0).getByRole("checkbox")).toBeChecked();
  await context.close();
});

test("touch 820x1180: a press held 1.5 s still swallows its release click (the swallow starts on release)", async ({ browser }) => {
  const { page, context } = await open(browser, 820, 1180, true);
  await press(page, 0, { hold: 1500 });
  await expect(rows(page).nth(0).getByRole("checkbox")).toBeChecked();
  await expect(page).toHaveURL(/\/components\/item\/$/);
  await context.close();
});

test("touch 820x1180: the keyboard still reaches a hidden check and ticks the row (it shows while focused)", async ({ browser }) => {
  const { page, context } = await open(browser, 820, 1180, true);
  const box = rows(page).nth(0).getByRole("checkbox");
  await box.focus();
  expect(await boxVisible(page, 0)).toBe(true);
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect.poll(() => boxVisible(page, 2)).toBe(true);
  await context.close();
});

for (const [w, h] of [
  [1280, 800],
  [820, 1180],
  [375, 667],
] as const) {
  test(`mouse ${w}x${h}: checkboxes are always shown, a long press does not select`, async ({ browser }) => {
    const { page, context } = await open(browser, w, h, false);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(false);
    for (const i of [0, 1, 2]) expect(await boxVisible(page, i)).toBe(true);
    await press(page, 0);
    await expect(page.locator(`${ITEM} input:checked`)).toHaveCount(0);
    await rows(page).nth(1).getByRole("checkbox").click();
    await expect(rows(page).nth(1).getByRole("checkbox")).toBeChecked();
    await context.close();
  });
}

const TABLE = '[data-example="data-table/orders"]';
for (const [w, h] of [
  [820, 1180],
  [1180, 820],
] as const) {
  test(`DataTable touch ${w}x${h}: the check column is hidden until a long press on a row`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    const page = await context.newPage();
    await page.goto("/components/data-table/");
    const row = page.locator(`${TABLE} tbody tr`).first();
    await row.scrollIntoViewIfNeeded();
    expect(await row.locator("td[data-check]").evaluate((td) => td.getBoundingClientRect().width)).toBeLessThan(4);
    const cell = row.locator("td").nth(1);
    const b = (await cell.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(row.getByRole("checkbox")).toBeChecked();
    expect(await row.locator("td[data-check]").evaluate((td) => td.getBoundingClientRect().width)).toBeGreaterThan(20);
    await context.close();
  });
}

test("DataTable mouse 1280x800: the check column is shown and a long press does not select", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto("/components/data-table/");
  const row = page.locator(`${TABLE} tbody tr`).first();
  await row.scrollIntoViewIfNeeded();
  expect(await row.locator("td[data-check]").evaluate((td) => td.getBoundingClientRect().width)).toBeGreaterThan(20);
  const b = (await row.locator("td").nth(1).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(row.getByRole("checkbox")).not.toBeChecked();
  await context.close();
});
