// #311: MultiCombobox `single` mode: strict searchable single pick.
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, theme: "dark" | "light" = "dark") {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto("/components/multi-combobox/");
  await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
}
const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);

async function openPicker(page: Page, trigger: ReturnType<Page["locator"]>) {
  const search = page.getByRole("combobox", { name: /Tìm/ });
  await expect(async () => {
    if (!(await search.isVisible())) await trigger.click();
    await expect(search).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await expect(search).toBeFocused(); // the popover moves focus after it opens: key presses before that go nowhere (CI flake)
  return search;
}

test("single: trigger, ARIA, pick replaces and closes, Space types, Escape keeps value", async ({ page }) => {
  await open(page);
  const box = example(page, "multi-combobox/single");
  const trigger = box.locator("button[aria-haspopup='dialog']");
  await expect(trigger).toContainText("Việt Nam (VN)");
  await expect(box.getByRole("button", { name: /Thêm/ })).toHaveCount(0); // no add button
  await expect(box.locator("[data-semi=MultiCombobox] span.rounded-full")).toHaveCount(0); // no chips

  const search = await openPicker(page, trigger);
  const listbox = page.getByRole("listbox");
  await expect(listbox).not.toHaveAttribute("aria-multiselectable", /.*/);
  await expect(listbox.getByRole("option", { name: /Việt Nam/ })).toHaveAttribute("aria-selected", "true");
  await expect(listbox.getByRole("option", { name: /Đức/ })).toHaveAttribute("aria-selected", "false");
  await expect(listbox.locator("svg")).toHaveCount(1); // only the chosen option's check icon, no checkboxes

  // Space types a space in the search, never picks
  await search.fill("nhat");
  await page.keyboard.press("ArrowDown");
  await search.press(" ");
  await expect(search).toHaveValue("nhat ");
  await expect(trigger).toContainText("Việt Nam (VN)");

  // Escape closes without change and returns focus
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText("Việt Nam (VN)");

  // Pick replaces (diacritic-insensitive search), closes, returns focus
  const search2 = await openPicker(page, trigger);
  await search2.fill("nhat");
  await page.keyboard.press("Enter");
  await expect(listbox).toBeHidden();
  await expect(trigger).toContainText("Nhật Bản (JP)");
  await expect(trigger).toBeFocused();

  // IME composition Enter does not pick
  const search3 = await openPicker(page, trigger);
  await search3.fill("phap");
  await search3.evaluate((el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true })));
  await expect(trigger).toContainText("Nhật Bản (JP)");
  await page.keyboard.press("Escape");
});

test("single: a new position while the list is open leaves the focus where it is", async ({ page }) => {
  await open(page);
  const trigger = example(page, "multi-combobox/single").locator("button[aria-haspopup='dialog']");
  await openPicker(page, trigger);
  await trigger.focus();
  const before = await page.getByRole("dialog").boundingBox();
  await page.setViewportSize({ width: 900, height: 700 });
  await expect.poll(async () => (await page.getByRole("dialog").boundingBox())?.x).not.toBe(before!.x);
  await expect(trigger).toBeFocused();
});

test("single: clearable clears with onChange([]), placeholder returns; strict (no free text)", async ({ page }) => {
  await open(page);
  const box = example(page, "multi-combobox/single");
  const trigger = box.locator("button[aria-haspopup='dialog']");
  await box.getByRole("button", { name: /Bỏ chọn/ }).click();
  await expect(trigger).toContainText("Chọn quốc gia");
  await expect(box.getByRole("button", { name: /Bỏ chọn/ })).toHaveCount(0);
  const search = await openPicker(page, trigger);
  await search.fill("zzz");
  await page.keyboard.press("Enter"); // nothing matches: nothing is picked
  await expect(trigger).toContainText("Chọn quốc gia");
  await expect(page.getByText("Không có kết quả")).toBeVisible();
});

test("single: emptyOption is a first option meaning no value; no clear control", async ({ page }) => {
  await open(page);
  const box = example(page, "multi-combobox/single-filter");
  const trigger = box.locator("button[aria-haspopup='dialog']");
  await expect(trigger).toContainText("Mọi quốc gia");
  await expect(box.getByRole("button", { name: /Bỏ chọn/ })).toHaveCount(0);
  await openPicker(page, trigger);
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.first()).toHaveText(/Mọi quốc gia/);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await options.nth(2).click();
  await expect(trigger).toContainText("Nhật Bản (JP)");
  await openPicker(page, trigger);
  await page.getByRole("listbox").getByRole("option").first().click();
  await expect(trigger).toContainText("Mọi quốc gia");
});

test("multi mode unchanged: chips, add button, aria-multiselectable", async ({ page }) => {
  await open(page);
  const box = example(page, "multi-combobox/basic");
  await expect(box.getByRole("button", { name: /Bỏ chọn Hạt tiêu đen/ })).toBeVisible();
  const addBtn = box.locator("button", { hasText: "Thêm" });
  await openPicker(page, addBtn);
  await expect(page.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
});

for (const theme of ["dark", "light"] as const) {
  test(`single: 375px has no overflow, trigger is touch-sized (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await open(page, theme);
    const box = example(page, "multi-combobox/single");
    const trigger = box.locator("button[aria-haspopup='dialog']");
    const r = await trigger.boundingBox();
    expect(r!.height).toBeGreaterThanOrEqual(40);
    expect(r!.x + r!.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await openPicker(page, trigger);
    const pop = await page.getByRole("dialog").boundingBox();
    expect(pop!.x + pop!.width).toBeLessThanOrEqual(375);
    expect(pop!.x).toBeGreaterThanOrEqual(0);
  });
}
