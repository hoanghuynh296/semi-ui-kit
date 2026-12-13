// Behaviour of the showcase demo (app/demo/showcase, #371) in the docs export: what its legend promises.
import { expect, test, type Page } from "@playwright/test";

const ROOT = "/demo/showcase/";

async function open(page: Page, path: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${ROOT}${path}`);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

/** Deletes the order of one table row through its record, confirming the question. */
async function remove(page: Page, id: string) {
  await page.getByRole("cell", { name: id }).click();
  await page.getByRole("button", { name: /^Thao tác khác với/ }).click();
  await page.getByRole("menuitem", { name: "Xoá đơn" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xoá" }).click();
  await expect(page.getByRole("cell", { name: id })).toHaveCount(0);
}

test("showcase: a new order never takes a deleted order's id; Enter sends the form", async ({ page }) => {
  await open(page, "orders/");
  await remove(page, "KM-2080");
  await page.getByRole("button", { name: "Tạo đơn" }).click();
  const form = page.getByRole("dialog", { name: "Tạo đơn" });
  await form.getByRole("button", { name: /Khách hàng/ }).or(form.getByRole("combobox", { name: /Khách hàng/ })).first().click();
  await page.getByRole("option", { name: "Góc Hạt Dẻ" }).click();
  await form.getByRole("spinbutton", { name: /Số lượng/ }).fill("2");
  await form.getByRole("spinbutton", { name: /Số lượng/ }).press("Enter");
  await expect(page.getByRole("cell", { name: "KM-2081" })).toBeVisible();
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(page.getByRole("cell", { name: "KM-2080" })).toHaveCount(1);
  await expect(page.getByRole("cell", { name: "KM-2081" })).toHaveCount(1);
});

test("showcase: Undo brings back its own order only, not what changed afterwards", async ({ page }) => {
  await open(page, "orders/?view=all");
  await remove(page, "KM-2080");
  await remove(page, "KM-2079");
  await page.locator(`[data-semi="ToastHost.Toast"]`).filter({ hasText: "Đã xoá đơn KM-2080" }).getByRole("button", { name: "Hoàn tác" }).click();
  await expect(page.getByRole("cell", { name: "KM-2080" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "KM-2079" })).toHaveCount(0);
});

test("showcase: approving one assistant answer leaves the next one waiting", async ({ page }) => {
  await open(page, "");
  await page.getByRole("button", { name: "Trợ lý", exact: true }).click();
  await page.getByRole("button", { name: "Báo lịch giao cho Tiệm Lá Xanh" }).click();
  const send = page.getByRole("button", { name: "Gửi tin", exact: true });
  await send.click();
  await expect(send).toHaveCount(0);
  const box = page.getByRole("textbox").last();
  await box.fill("Báo lại lần nữa");
  await box.press("Enter");
  await expect(send).toHaveCount(1);
});

test("showcase: leaving unsaved settings from the command palette asks first", async ({ page }) => {
  await open(page, "settings/");
  await page.getByRole("textbox", { name: /Tên kho/ }).fill("Kho phụ");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("dialog", { name: "Tìm hoặc tạo" }).getByRole("option", { name: "Đơn hàng", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Ở lại" }).click();
  await expect(page).toHaveURL(/\/demo\/showcase\/settings\/$/);
  await expect(page.getByRole("textbox", { name: /Tên kho/ })).toHaveValue("Kho phụ");
});

test("showcase: a legend row points at its region", async ({ page }) => {
  for (const [path, row, n] of [["", "Một khối chính", 3], ["inbox/", "Danh sách và đọc", 3]] as const) {
    await open(page, path);
    await page.getByRole("button", { name: "Luật" }).click();
    await page.getByRole("dialog", { name: "Luật trên màn hình này" }).getByRole("button", { name: new RegExp(row) }).click();
    await expect(page.locator(`[data-region="${n}"]`)).toHaveClass(/outline-solid/);
  }
});

// #427: a plain <a> gets no basePath from Next. The Pages build (push to main and release) runs this under one.
test("showcase: ⌘↵ and middle-click on a palette item open it under the app's base path", async ({ page, context }) => {
  const orders = `${(process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "")}${ROOT}orders/`;
  await open(page, "");
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Tìm hoặc tạo" });
  const item = palette.getByRole("option", { name: "Đơn hàng", exact: true });
  const newTab = async (act: () => Promise<unknown>) => {
    const [tab] = await Promise.all([context.waitForEvent("page"), act()]);
    await tab.waitForURL((url) => url.pathname === orders);
    await tab.close();
  };
  await palette.getByRole("combobox").fill("Đơn hàng");
  await expect(item).toHaveAttribute("aria-selected", "true");
  await newTab(() => page.keyboard.press("ControlOrMeta+Enter"));
  await newTab(() => item.click({ button: "middle" }));
});
