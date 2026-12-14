// FormActions: discarding a draft is a quiet button; a real delete stays solid red.
import { expect, test } from "@playwright/test";

test("discard of a draft is quiet (no red fill), undo brings it back; deleting a record stays solid red", async ({ page }) => {
  await page.goto("/components/form-actions/");
  const discard = page.locator('[data-form="discard"]').getByRole("button", { name: "Bỏ thư" });
  const remove = page.locator('[data-form="destructive"]').getByRole("button", { name: "Xoá máy in" });
  const fill = (l: typeof discard) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  const redFill = await fill(remove);
  expect(await fill(discard)).not.toBe(redFill);
  await expect(discard).not.toHaveClass(/danger/);

  const subject = page.locator('[data-form="discard"]').getByLabel("Tiêu đề");
  await discard.click();
  await expect(subject).toHaveValue("");
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(subject).toHaveValue("Báo giá bàn gỗ sồi");
});
