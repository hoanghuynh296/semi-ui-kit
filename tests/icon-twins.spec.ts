// Filled twins on /icons/ (#417): both variants and their JSX, and a `more` as heavy as its neighbours.
import { expect, test } from "@playwright/test";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

test("every icon shows both drawings and copies either usage; the group filter is chips", async ({ page }) => {
  await page.goto(`${BASE}/icons/?q=horizontalRule`);
  const copy = page.getByRole("button", { name: 'Copy <Icon name="horizontalRule" filled />' });
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<Icon name="horizontalRule" filled />');
  await expect(page.getByTestId("real-size").locator("svg")).toHaveCount(3);
  await page.getByTitle('Copy <Icon name="horizontalRule" />').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<Icon name="horizontalRule" />');

  await page.getByRole("button", { name: "Brands & TMĐT VN" }).click();
  await expect(page.getByText("Không có icon nào khớp “horizontalRule”")).toBeVisible();
});

test("the more dots are at least a sixth of the box tall", async ({ page }) => {
  await page.goto(`${BASE}/icons/?q=more`);
  const dot = await page.getByTestId("real-size").locator("svg").last().evaluate((svg: SVGSVGElement) => {
    const path = svg.querySelector("path")!;
    // the computed stroke is a number of the 24 box, with or without "px" or a calc() around it
    return path.getBBox().height + Number(getComputedStyle(svg).strokeWidth.match(/[\d.]+/)?.[0]);
  });
  expect(dot).toBeGreaterThanOrEqual(3.5);
});
