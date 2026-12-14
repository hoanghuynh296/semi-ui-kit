// IconTile: decorative by default, named by `title`.
import { expect, test } from "@playwright/test";

test("IconTile: title gives role img and a name; without it the tile is hidden from assistive tech", async ({ page }) => {
  await page.goto("/components/icon/");
  const box = page.locator('[data-example="icon/basic"]');
  await expect(box.getByRole("img", { name: "Kênh: email" })).toHaveAttribute("title", "Kênh: email");
  await expect(box.locator("[data-semi=IconTile]:not([title])").first()).toHaveAttribute("aria-hidden", "true");
});
