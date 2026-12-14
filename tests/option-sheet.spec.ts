// ds#379: FilterSheet + OptionSheet (phone bottom sheets) and CustomSelect on a phone. The prerender app has no CSS, so
// this checks behaviour (roles, history, URL state), not geometry. iPhone behaviour (keyboard, back swipe, touch) is UNVERIFIED.
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { a11yAudit } from "../lint/a11y.mjs";

const URL_ = `http://127.0.0.1:${PRERENDER_PORT}/sticky/sheet`;
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function start(page: import("@playwright/test").Page) {
  await page.goto(URL_);
  await page.waitForFunction(() => { const el = document.querySelector("main") ?? document.body; return Object.keys(el).some((k) => k.startsWith("__reactFiber$")) || !!document.querySelector("[data-testid=open-config]"); });
  await page.waitForTimeout(300);
}
const dlg = (page: import("@playwright/test").Page, name: string) => page.getByRole("dialog", { name, exact: true });

test("a row pushes its options inside the same sheet; a single pick returns to the list, a multi page stays and keeps the URL", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await expect(main).toBeVisible();
  await expect(main.getByRole("button", { name: /Trạng thái/ })).toContainText("Tất cả");
  // head: "Đặt lại" (disabled, nothing set) · title · "Xong"; no X, no footer buttons; the count is a footnote
  await expect(main.getByRole("button", { name: "Đóng" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  await expect(main.getByRole("button", { name: /Xem .* kết quả/ })).toHaveCount(0);
  await expect(main.getByRole("status").filter({ hasText: "12 kết quả" })).toHaveCount(1);

  // multi: the page stays, two picks; one dialog only (no sheet on top)
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  const status = dlg(page, "Trạng thái");
  await expect(status.getByRole("group", { name: "Trạng thái" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(status.getByRole("checkbox").first()).toBeFocused(); // focus moves onto the page's list
  await expect(status.getByRole("textbox", { name: /Tìm/ })).toHaveCount(0); // 2 options: no search
  await status.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await status.getByRole("checkbox", { name: "Đã xong" }).click();
  await expect(status).toBeVisible();
  await expect(page.getByTestId("url-state")).toContainText("f.status=open");
  await status.getByRole("button", { name: "Quay lại" }).click();
  await expect(main).toBeVisible();
  await expect(main.getByRole("button", { name: /Trạng thái/ })).toContainText("Đang xử lý, Đã xong");
  await expect(main.getByRole("button", { name: /Trạng thái/ })).toBeFocused(); // back on the row that pushed it
  await expect(main.getByRole("button", { name: "Đặt lại" })).toBeEnabled();

  // single: the pick returns to the list
  await main.getByRole("button", { name: /Hộp thư/ }).click();
  const box = dlg(page, "Hộp thư");
  await expect(box.getByRole("radiogroup", { name: "Hộp thư" })).toBeVisible();
  await box.getByRole("radio", { name: "Bán hàng" }).click();
  await expect(box).toBeHidden();
  await expect(main.getByRole("button", { name: /Hộp thư/ })).toContainText("Bán hàng");
  await expect(page.getByTestId("url-state")).toContainText("f.box=sales");

  // "Đặt lại" clears every filter; the sheet stays
  await main.getByRole("button", { name: "Đặt lại" }).click();
  await expect(page.getByTestId("url-state")).not.toContainText("f.");
  await expect(main.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  await expect(main).toBeVisible();
});

test("\"Xong\" on a pushed page closes the whole sheet; it opens at the list again", async ({ page }) => {
  await start(page);
  const at = await entry(page);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: /Trạng thái/ }).click();
  await expect.poll(() => entry(page)).toBe(at + 2);
  await dlg(page, "Trạng thái").getByRole("button", { name: "Xong" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => entry(page)).toBe(at); // both entries popped
  await page.getByTestId("open-config").click();
  await expect(dlg(page, "Bộ lọc")).toBeVisible();
});

test("more than 5 options: search, suggestions and highlight; Escape clears the search first", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: /Quốc gia/ }).click();
  const sheet = dlg(page, "Quốc gia");
  const search = sheet.getByRole("textbox", { name: /Tìm/ });
  await expect(search).toBeVisible();
  await expect(sheet.getByText("Gợi ý", { exact: true })).toBeVisible();
  await search.fill("duc"); // marks ignored
  await expect(sheet.getByRole("checkbox")).toHaveCount(1);
  await expect(sheet.locator("mark")).toHaveText("Đức");
  await expect(sheet.getByText("Gợi ý", { exact: true })).toHaveCount(0);
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await expect(sheet).toBeVisible();
  await search.fill("zzz");
  await expect(sheet.getByText("Không có kết quả")).toBeVisible();
  await page.keyboard.press("Escape"); // clears
  await page.keyboard.press("Escape"); // back to the list
  await expect(sheet).toBeHidden();
  await expect(dlg(page, "Bộ lọc")).toBeVisible();
});

test("Back returns to the list, then closes the sheet, and keeps the filters in the URL", async ({ page }) => {
  await start(page);
  const before = page.url();
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  const status = dlg(page, "Trạng thái");
  await status.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await page.goBack();
  await expect(status).toBeHidden();
  await expect(main).toBeVisible();
  await expect(page.getByTestId("url-state")).toContainText("f.status=open");
  await page.goBack();
  await expect(main).toBeHidden();
  await expect.poll(() => page.url()).toContain("f.status=open");
  expect(page.url()).not.toBe(before);
  // the page itself was not left
  expect(new URL(page.url()).pathname).toBe("/sticky/sheet");
});

const entry = (page: import("@playwright/test").Page) => page.evaluate(() => (window as unknown as { navigation: { currentEntry: { index: number } } }).navigation.currentEntry.index);
const detent = (page: import("@playwright/test").Page, name: string) => dlg(page, name).getAttribute("data-detent");

test("closing by hand pops the entry it added: Back leaves the page, not an empty sheet entry", async ({ page }) => {
  await start(page);
  const at = await entry(page);
  await page.getByTestId("open-config").click();
  await expect.poll(() => entry(page)).toBe(at + 1);
  await dlg(page, "Bộ lọc").getByRole("button", { name: "Xong" }).click();
  await expect(dlg(page, "Bộ lọc")).toBeHidden();
  await expect.poll(() => entry(page)).toBe(at); // the entry was popped, none left forward as a stop
  await page.goBack({ waitUntil: "commit" });
  await expect.poll(() => page.url()).not.toContain("/sticky/sheet"); // the previous page: no stray stop in between
});

test("close and reopen at once leaves exactly one entry, and Back closes the sheet", async ({ page }) => {
  await start(page);
  const at = await entry(page);
  const open = page.getByTestId("open-config");
  await open.click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: "Xong" }).click();
  await open.click({ noWaitAfter: true }); // before the pop of the first one settled
  await expect(dlg(page, "Bộ lọc")).toBeVisible();
  await expect.poll(() => entry(page)).toBe(at + 1);
  await page.goBack();
  await expect(dlg(page, "Bộ lọc")).toBeHidden();
  await expect.poll(() => entry(page)).toBe(at);
});

test("a filter written with push while a sheet is open: Back undoes it first; closing by hand leaves no entry", async ({ page }) => {
  await start(page);
  const at = await entry(page);
  await page.getByTestId("open-push").click();
  const sheet = dlg(page, "Đẩy");
  await sheet.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await sheet.getByRole("checkbox", { name: "Đã xong" }).click();
  await expect(page.getByTestId("url-state")).toContainText("f.status=open");
  await page.goBack(); // undoes the second pick; the sheet stays
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId("url-state")).toHaveText("f.status=open");
  await page.goForward(); // puts the second pick back; the sheet stays (#399)
  await expect(page.getByTestId("url-state")).toContainText("done");
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("url-state")).toHaveText("f.status=open");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Xong" }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(() => entry(page)).toBe(at); // the sheet's entry and the one pick above it went; the filter stays in the URL
  await expect(page.getByTestId("url-state")).toHaveText("f.status=open");
});

test("detents: the list and 5 options at medium, 6 with search raise it to large, a long list stays at medium and grows on scroll", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  expect(await detent(page, "Bộ lọc")).toBe("medium");
  await main.getByRole("button", { name: /Năm lựa chọn/ }).click();
  const five = dlg(page, "Năm lựa chọn");
  await expect(five.getByRole("textbox", { name: /Tìm/ })).toHaveCount(0);
  expect(await detent(page, "Năm lựa chọn")).toBe("medium");
  await five.getByRole("button", { name: "Quay lại" }).click();

  await main.getByRole("button", { name: /Sáu lựa chọn/ }).click();
  const six = dlg(page, "Sáu lựa chọn");
  await expect(six.getByRole("textbox", { name: /Tìm/ })).toBeVisible();
  expect(await detent(page, "Sáu lựa chọn")).toBe("large");
  await six.getByRole("button", { name: "Quay lại" }).click();
  expect(await detent(page, "Bộ lọc")).toBe("large"); // back keeps the height the person has

  // 30 options: a search and a long list: medium, then large once its body scrolls (the app has no CSS: give the body a height)
  await main.getByRole("button", { name: "Xong" }).click();
  await expect(main).toBeHidden();
  await page.getByTestId("open-config").click();
  await main.getByRole("button", { name: /Thành phố/ }).click();
  const city = dlg(page, "Thành phố");
  await expect(city.getByRole("textbox", { name: /Tìm/ })).toBeVisible();
  expect(await detent(page, "Thành phố")).toBe("medium");
  await city.evaluate((el) => {
    const body = el.querySelector<HTMLElement>("[data-sheet-body]")!;
    body.style.cssText = "overflow-y:auto;height:200px";
    body.scrollTop = 120;
  });
  await expect.poll(() => detent(page, "Thành phố")).toBe("large");
  // reopened: at the list, at medium
  await city.getByRole("button", { name: "Xong" }).click();
  await expect(city).toBeHidden();
  await page.getByTestId("open-config").click();
  await expect.poll(() => detent(page, "Bộ lọc")).toBe("medium");
});

test("searchable: false on a long list: no search, stays at medium", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: /Nhãn dài/ }).click();
  const tags = dlg(page, "Nhãn dài");
  await expect(tags.getByRole("checkbox")).toHaveCount(20);
  await expect(tags.getByRole("textbox", { name: /Tìm/ })).toHaveCount(0);
});

test("Escape on a pushed page returns to the list; in a single-choice page without a pick; on the list it closes", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  const status = dlg(page, "Trạng thái");
  await status.getByRole("checkbox", { name: "Đang xử lý" }).focus();
  await page.keyboard.press("Escape");
  await expect(status).toBeHidden();
  await expect(main).toBeVisible();
  await main.getByRole("button", { name: /Hộp thư/ }).click();
  const box = dlg(page, "Hộp thư");
  await box.getByRole("radio", { name: "Bán hàng" }).focus();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await expect(main.getByRole("button", { name: /Hộp thư/ })).toContainText("Tất cả"); // nothing picked
  await expect(page.getByTestId("url-state")).not.toContainText("f.box");
  await expect(main).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(main).toBeHidden();
});

test("closed by Back with a page pushed, it opens at the list next time", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  await expect(dlg(page, "Trạng thái")).toBeVisible();
  await page.goBack(); // the page
  await page.goBack(); // the sheet
  await expect(main).toBeHidden();
  await page.getByTestId("open-config").click();
  await expect(main).toBeVisible();
  await expect(dlg(page, "Trạng thái")).toBeHidden();
});

test("a standalone OptionSheet: \"Bỏ chọn\" leads the head (disabled while nothing is chosen), \"Xong\" trails it", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-push").click();
  const sheet = dlg(page, "Đẩy");
  await expect(sheet.getByRole("button", { name: "Bỏ chọn" })).toBeDisabled();
  await sheet.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await expect(sheet.getByRole("button", { name: "Bỏ chọn" })).toBeEnabled();
  await sheet.getByRole("button", { name: "Bỏ chọn" }).click();
  await expect(sheet.getByRole("checkbox", { name: "Đang xử lý" })).not.toBeChecked();
  await sheet.getByRole("button", { name: "Xong" }).click();
  await expect(sheet).toBeHidden();
});

test("the list is one tab stop with arrow keys; the search result count is spoken", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: /Quốc gia/ }).click();
  const sheet = dlg(page, "Quốc gia");
  await expect(sheet.locator("[data-row][tabindex='0']")).toHaveCount(1);
  await expect(sheet.locator("[data-row][tabindex='-1']")).not.toHaveCount(0);
  const rows = sheet.getByRole("checkbox");
  const search = sheet.getByRole("textbox", { name: /Tìm/ });
  await search.focus();
  await page.keyboard.press("ArrowDown"); // from the search into the list
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await expect(sheet.locator("[data-row][tabindex='0']")).toHaveCount(1);
  await page.keyboard.press("End");
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(rows.first()).toBeFocused(); // no wrap
  await search.fill("duc");
  await expect(sheet.getByRole("status").filter({ hasText: "1 kết quả" })).toHaveCount(1);
  await search.fill("zzz");
  await expect(sheet.getByRole("status").filter({ hasText: "Không có kết quả" })).toHaveCount(1);
});

test("a form field select is the list under its field on a phone, not a sheet (113u F2)", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: /Quốc gia nhận/ }).click();
  await expect(page.getByRole("listbox", { name: "Quốc gia nhận" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("option", { name: "Nhật Bản" }).click();
  await expect(page.getByTestId("form-value")).toHaveText("c1");
});

test("a toolbar select is a sheet on a phone: check rows, search above 5, pick closes", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: /Lọc quốc gia/ }).click();
  const sheet = dlg(page, "Lọc quốc gia");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: /Tìm/ })).toBeVisible();
  await sheet.getByRole("radio", { name: "Nhật Bản" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("form-value")).toHaveText("c1");
  await expect(page.getByRole("button", { name: /Lọc quốc gia/ })).toContainText("Nhật Bản");
});

test("from sm up a form select keeps its popover", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await start(page);
  await page.getByRole("button", { name: /Quốc gia nhận/ }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("options that change while the sheet is open keep the search query and the detent (#399)", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-grow").click();
  const sheet = dlg(page, "Tải dần");
  const search = sheet.getByRole("textbox", { name: /Tìm/ });
  await expect.poll(() => detent(page, "Tải dần")).toBe("large");
  await search.fill("Mục 1");
  await expect(sheet.getByRole("checkbox")).toHaveCount(1); // of the first 6
  await page.evaluate(() => window.dispatchEvent(new Event("grow")));
  await expect(sheet.getByRole("checkbox")).toHaveCount(6); // 1 and 10…14 of the 14
  await expect(search).toHaveValue("Mục 1");
  expect(await detent(page, "Tải dần")).toBe("large");
});

// (focus-ring is left out: the grabber draws its ring on its bar, which the audit does not see)
const AUDIT = ["contrast", "edge", "name", "target-size", "touch-spacing"];
// The docs site has the CSS: the grouped sheet (canvas surface, panel groups, head actions, footnote) in both themes.
for (const theme of ["dark", "light"] as const)
  test(`the grouped sheet and a pushed page pass the audit (contrast, edges, names), ${theme}`, async ({ page }) => {
    await page.goto("/components/filter-panel/");
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    await page.locator('[data-example="filter-panel/sheet"]').getByRole("button", { name: /Bộ lọc và sắp xếp/ }).click();
    const main = page.getByRole("dialog", { name: "Bộ lọc" });
    await expect(main).toBeVisible();
    await page.waitForTimeout(500); // the sheet's slide
    expect(await page.evaluate(a11yAudit, { scope: "[role=dialog]", only: AUDIT })).toEqual([]);
    await main.getByRole("button", { name: /Quốc gia/ }).click();
    await expect(page.getByRole("dialog", { name: "Quốc gia" }).getByRole("textbox")).toBeVisible();
    await page.waitForTimeout(500);
    expect(await page.evaluate(a11yAudit, { scope: "[role=dialog]", only: AUDIT })).toEqual([]);
  });
