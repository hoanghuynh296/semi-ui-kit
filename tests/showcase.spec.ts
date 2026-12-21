// Behaviour of the showcase demo (app/demo/showcase, #371) in the docs export: what its legend promises.
import { expect, test, type Page } from "@playwright/test";

const ROOT = "/demo/showcase/";

async function open(page: Page, path: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${ROOT}${path}`);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

/** Cancels the order of one table row through its record, confirming the question; the order stays in the list as "Đã huỷ". */
async function cancel(page: Page, id: string) {
  await page.getByRole("button", { name: id, exact: true }).click();
  await page.getByRole("button", { name: /^Thao tác khác với/ }).click();
  await page.getByRole("menuitem", { name: "Huỷ đơn" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Huỷ đơn" }).click();
  await expect(page.getByRole("row").filter({ has: page.getByRole("button", { name: id, exact: true }) })).toContainText("Đã huỷ");
}

test("showcase: a new order never takes a cancelled order's id; Enter sends the form", async ({ page }) => {
  await open(page, "orders/");
  await cancel(page, "GM-2318");
  await page.goto(`${ROOT}orders/new/`);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await page.getByRole("combobox", { name: /Thêm sản phẩm/ }).or(page.getByRole("button", { name: /Thêm sản phẩm/ })).first().click();
  await page.getByRole("option").first().click();
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: /Tên khách/ }).fill("Góc Hạt Dẻ");
  await page.getByRole("textbox", { name: /Số điện thoại/ }).fill("0901234567");
  await page.getByRole("textbox", { name: /Địa chỉ/ }).fill("12 Lê Lợi, Quận 1");
  await page.getByRole("textbox", { name: /Số điện thoại/ }).press("Enter");
  await expect(page).toHaveURL(/\/orders\/\?open=GM-2319$/);
  await expect(page.getByRole("dialog", { name: "Đơn GM-2319" })).toBeVisible();
});

test("showcase: Undo brings back its own order only, not what changed afterwards", async ({ page }) => {
  await open(page, "orders/");
  await cancel(page, "GM-2318");
  await page.keyboard.press("Escape");
  await cancel(page, "GM-2317");
  await page.locator(`[data-semi="ToastHost.Toast"]`).filter({ hasText: "Đã huỷ đơn GM-2318" }).getByRole("button", { name: "Hoàn tác" }).click();
  const status = (id: string) => page.getByRole("row").filter({ has: page.getByRole("button", { name: id, exact: true }) });
  await expect(status("GM-2318")).toContainText("Chờ xác nhận");
  await expect(status("GM-2317")).toContainText("Đã huỷ");
});

test("showcase: confirming the assistant's orders moves them for good; the next answer no longer offers them", async ({ page }) => {
  await open(page, "");
  await page.getByRole("button", { name: "Trợ lý", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận giúp các đơn đang chờ" }).click();
  const approve = page.getByRole("button", { name: "Xác nhận đơn", exact: true });
  await approve.click();
  await expect(approve).toHaveCount(0);
  const box = page.getByRole("textbox").last();
  await box.fill("Đơn nào chờ xác nhận?");
  await box.press("Enter");
  await expect(page.getByRole("log", { name: "Trợ lý" }).getByText("Không còn đơn nào chờ xác nhận.")).toBeVisible();
  await expect(approve).toHaveCount(0);
});

test("showcase: leaving unsaved settings through a link asks first", async ({ page }) => {
  await open(page, "settings/");
  await page.getByRole("textbox", { name: /Tên cửa hàng/ }).fill("Gốm Mộc 2");
  await page.getByRole("link", { name: /Đơn hàng/ }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Ở lại" }).click();
  await expect(page).toHaveURL(/\/demo\/showcase\/settings\/(\?.*)?$/);
  await expect(page.getByRole("textbox", { name: /Tên cửa hàng/ })).toHaveValue("Gốm Mộc 2");
});

// Found while replacing this spec for 1.13: the shop's ⌘K "Đơn hàng" is a router.push with no guard, so it leaves the unsaved form without asking
// (the 1.12 showcase asked through its own leaveGuard). Left failing on purpose until the shell asks again.
test.fixme("showcase: leaving unsaved settings from the command palette asks first", async ({ page }) => {
  await open(page, "settings/");
  await page.getByRole("textbox", { name: /Tên cửa hàng/ }).fill("Gốm Mộc 2");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("dialog", { name: "Tìm hoặc tạo" }).getByRole("option", { name: "Đơn hàng", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Ở lại" }).click();
  await expect(page).toHaveURL(/\/demo\/showcase\/settings\/(\?.*)?$/);
});

test("showcase: the command palette goes to each screen of the shop", async ({ page }) => {
  await open(page, "");
  for (const [label, path] of [["Đơn hàng", "orders/"], ["Thư khách", "mail/"], ["Email", "email/"], ["Cài đặt", "settings/"]] as const) {
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("dialog", { name: "Tìm hoặc tạo" }).getByRole("option", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${ROOT}${path}`));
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

// A form select on a phone (a short list opens as a listbox, not a sheet): it is named by the Field label, not the placeholder,
// and reopens on the chosen option.
test("showcase phone: a select's list takes the Field label and keeps the chosen option", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${ROOT}orders/new/`);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const pick = page.getByRole("button", { name: /Kênh/ }).first();
  await pick.click();
  const list = page.getByRole("listbox", { name: "Kênh", exact: true });
  await expect(list).toBeVisible();
  await list.getByRole("option", { name: /Shopee/ }).click();
  await expect(list).toBeHidden();
  await pick.click();
  await expect(page.getByRole("listbox", { name: "Kênh", exact: true }).getByRole("option", { name: /Shopee/ })).toHaveAttribute("aria-selected", "true");
});
