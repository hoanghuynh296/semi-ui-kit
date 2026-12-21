// A window without `matchMedia` (jsdom in an app's jest / vitest): @semi/ui imports, and Modal, a dismissed Toast,
// PageTitle and Page draw and close without an error (round 4, findings 1, 4, 5). Server-rendered regression app.
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

test("no matchMedia: import, Modal, a dismissed Toast, PageTitle and Page throw nothing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/no-matchmedia`);
  expect(await page.evaluate(() => typeof window.matchMedia)).toBe("undefined");
  expect(errors).toEqual([]);
  await expect(page.getByRole("heading", { name: "Không có matchMedia" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Mở hộp thoại" }).click();
  const dialog = page.getByRole("dialog", { name: "Hộp thoại" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Báo" }).click();
  const toastEl = page.locator('[data-semi="ToastHost.Toast"]');
  await expect(toastEl).toBeVisible();
  await toastEl.getByRole("button", { name: /Bỏ qua/ }).click();
  await expect(toastEl).toBeHidden();
  expect(errors).toEqual([]);
});
