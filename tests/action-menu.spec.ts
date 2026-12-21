// A list that acts at once has no mark column (#353); the column exists only for items that hold a state.
import { expect, test } from "@playwright/test";

test("an action menu has no mark column: no menu item reserves room for a check", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/menu/");
  await page.getByRole("button", { name: "Thao tác máy in" }).first().click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveCount(4);
  await expect(menu.locator("[role='menuitemcheckbox'], [role='menuitemradio']")).toHaveCount(0);
  // each row starts with its icon: nothing before it, nothing hidden that only holds space
  const lead = await menu.getByRole("menuitem").evaluateAll((items) => items.map((i) => i.firstElementChild?.tagName.toLowerCase()));
  expect(lead).toEqual(["svg", "svg", "svg", "svg"]);
  await expect(menu.locator(".invisible")).toHaveCount(0);
});

test("in a menu with a state item, a command still reserves no mark column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/menu/");
  await page.getByRole("button", { name: /^Thao tác$/ }).first().click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemcheckbox")).toHaveCount(1);
  for (const item of await menu.getByRole("menuitem").all()) await expect(item.locator(".invisible")).toHaveCount(0);
});

// Round 114c, E7: `leading` (a node) and `meta` (text) on items; a menu with a `leading` item draws its checks at the end of the row.
test("Menu items with leading and meta: the mark stays, the count is before the check at the end, the check marks the chosen one, arrows and type-ahead work", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/components/menu/");
  const trigger = page.getByRole("button", { name: /^Hộp thư/ }).first();
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Hộp thư" });
  await expect(menu).toBeVisible();
  const inbox = menu.getByRole("menuitemradio", { name: /Hộp thư đến/ });
  await expect(inbox).toHaveAttribute("aria-checked", "true");
  await expect(inbox).toBeFocused(); // opens on the chosen one
  // the row: the mark first, then the label, the count, and the check last (visible only on the chosen one)
  const parts = await inbox.evaluate((el) => [...el.children].map((c) => c.getAttribute("data-menu-leading") !== null ? "leading" : c.getAttribute("data-menu-meta") !== null ? "meta" : c.hasAttribute("data-label") || c.querySelector("[data-label]") ? "label" : "check"));
  expect(parts).toEqual(["leading", "label", "meta", "check"]);
  await expect(inbox.locator("[data-menu-meta]")).toHaveText("12");
  await expect(inbox.locator("[data-menu-leading]")).toHaveAttribute("aria-hidden", "true");
  await expect(inbox.locator("[data-menu-leading] svg")).toBeVisible();
  const zalo = menu.getByRole("menuitemradio", { name: /Zalo OA/ });
  await expect(zalo.locator("[data-menu-leading] img, [data-menu-leading] svg").first()).toBeVisible();
  await expect(zalo.locator(".invisible")).toHaveCount(1); // an unchosen row keeps the check's room, so the counts line up
  // headings of the groups, roving keys and type-ahead
  await expect(menu.getByRole("group", { name: "Nguồn" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitemradio", { name: "Đã gửi" })).toBeFocused();
  await page.keyboard.type("z");
  await expect(zalo).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemradio", { name: /Zalo OA/ })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
