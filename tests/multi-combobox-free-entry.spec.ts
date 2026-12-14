// MultiCombobox `freeEntry`: typed values (mail recipients), paste, invalid chips, IME, keyboard.
import { expect, test } from "@playwright/test";

test("freeEntry: Enter / comma / blur add, paste splits, invalid marked, IME safe, Backspace removes", async ({ page }) => {
  await page.goto("/components/multi-combobox/");
  const box = page.locator('[data-example="multi-combobox/free-entry"]');
  const to = box.getByRole("combobox", { name: "Đến" });
  const chips = box.locator("[data-semi=MultiCombobox]").first().locator("span.rounded-full");
  await expect(chips).toHaveCount(1);

  // Enter adds the typed address
  await to.click();
  await to.pressSequentially("an@lamson.vn");
  await to.press("Enter");
  await expect(chips).toHaveCount(2);
  await expect(to).toHaveValue("");
  await expect(to).toBeFocused();

  // comma adds; a duplicate (any case) is ignored
  await to.pressSequentially("AN@lamson.vn,");
  await expect(chips).toHaveCount(2);
  await expect(to).toHaveValue("");

  // IME composition Enter (keyCode 229) does not add
  await to.pressSequentially("Nguyễn");
  await to.evaluate((el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true })));
  await expect(chips).toHaveCount(2);
  await expect(to).toHaveValue("Nguyễn");

  // leaving the field adds it; it is invalid: danger chip, read as invalid, input aria-invalid, Field error
  await page.keyboard.press("Tab");
  await expect(chips).toHaveCount(3);
  const bad = chips.nth(2);
  await expect(bad).toHaveAttribute("data-invalid", "true");
  await expect(bad).toContainText("Nguyễn, không hợp lệ");
  await expect(to).toHaveAttribute("aria-invalid", "true");
  await expect(box.getByText("Có địa chỉ không hợp lệ")).toBeVisible();

  // Backspace in the empty input removes the last chip
  await to.focus();
  await to.press("Backspace");
  await expect(chips).toHaveCount(2);
  await expect(to).not.toHaveAttribute("aria-invalid", "true");

  // paste of several: commas, semicolons, line breaks, and spaces when every part is valid
  await to.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "a@x.vn; b@x.vn\nc@x.vn d@x.vn");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(chips).toHaveCount(6);

  // suggestions: typing filters contacts (diacritic-insensitive), ↓ + Enter picks, the chip shows the name
  await to.pressSequentially("ke toan");
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option")).toHaveCount(1);
  await to.press("ArrowDown");
  await expect(to).toHaveAttribute("aria-activedescendant", /opt-0/);
  await to.press("Enter");
  await expect(chips).toHaveCount(7);
  await expect(chips.nth(6)).toContainText("Kế toán Lam Sơn");
  await expect(list).toBeHidden();

  // a chip's remove button is named and works
  await box.getByRole("button", { name: "Bỏ chọn Kế toán Lam Sơn" }).click();
  await expect(chips).toHaveCount(6);
});
