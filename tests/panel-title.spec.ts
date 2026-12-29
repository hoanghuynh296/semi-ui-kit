// A sub nav page with one content panel (round 114e, C-183, C-184, C-186): from md the panel opens with one title row
// (the item's name, its actions at the right), the page header keeps the page's own, and every item's column is 672px.
// A split content (list + reader, panels side by side, `split`) has neither. tests/prerender-app /panel-title/[start].
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}`;
const SIZES = [
  { width: 820, height: 1180, touch: true },
  { width: 1180, height: 820, touch: true },
  { width: 1280, height: 800, touch: false },
  { width: 1440, height: 900, touch: false },
  { width: 2560, height: 1440, touch: false },
];
const open = async (browser: Browser, url: string, size: { width: number; height: number; touch: boolean }, js = true) => {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.touch, javaScriptEnabled: js });
  const page = await context.newPage();
  await page.goto(`${APP}${url}`);
  if (js) await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelector("[data-page-column][data-sub-screen]") && document.querySelector("[data-header-title]"));
  if (js) await waitStreamSwapped(page);
  return page;
};
const pick = (page: Page, name: string) => page.locator("[data-page-subnav]").getByRole("button", { name, exact: true }).click();
const row = (page: Page) => page.locator("[data-page-panel-title]").filter({ visible: true });
const header = (page: Page) => page.locator("[data-route-header], [data-shell-header], header").filter({ has: page.locator("[data-header-title]") }).first();

/** The boxes of the panel: the column, its title row, the sub-nav card, the content's first box, and the room beside them. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const box = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getClientRects().length)?.getBoundingClientRect();
    const card = box("[data-shell-card]")!;
    const nav = box("[data-subnav]")!;
    const columns = box("[data-page-columns]")!;
    const column = box("[data-page-main]") ?? box("[data-page-appearance]")!;
    const title = box("[data-page-panel-title]");
    const h2 = box("[data-page-panel-title] h2");
    const actions = box("[data-page-panel-actions]");
    const body = box("[data-testid=content]");
    return {
      column: Math.round(column.width),
      room: Math.round(columns.right - column.left),
      fromHeader: title ? Math.round(title.top - card.top) : null,
      offCard: title ? Math.abs(title.top - nav.top) : null,
      height: title ? Math.round(title.height) : null,
      actionsEnd: actions ? Math.abs(actions.right - column.right) : null,
      nameCut: h2 ? (() => { const e = document.querySelector<HTMLElement>("[data-page-panel-title] h2")!; return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1; })() : null,
      cutLabels: [...document.querySelectorAll<HTMLElement>("[data-page-panel-actions] button, [data-page-panel-actions] button span")].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).length,
      spill: title && actions ? Math.max(0, actions.right - title.right) : 0,
      bodyTop: body ? Math.round(body.top - card.top) : null,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

for (const size of SIZES) {
  test(`${size.width}x${size.height}: one title row on the panel, the item's actions on it, one 672px column`, async ({ browser }) => {
    const page = await open(browser, "/panel-title/profile", size);
    await expect(row(page).getByRole("heading", { level: 2 })).toHaveText("Hồ sơ");
    const plain = await boxes(page);
    expect(plain).toMatchObject({ column: Math.min(672, plain.room), fromHeader: 24, nameCut: false, overflow: 0 });
    expect(plain.offCard).toBeLessThan(1);

    await pick(page, "Nhân viên");
    await expect(row(page).getByRole("button", { name: "Thêm nhân viên" })).toBeVisible();
    // the header: the page's own title and action, never the item's
    await expect(header(page).getByRole("button", { name: "Xem cửa hàng" })).toBeVisible();
    await expect(header(page).getByRole("button", { name: "Thêm nhân viên" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Thêm nhân viên" })).toHaveCount(1);
    const team = await boxes(page);
    expect(team).toMatchObject({ column: plain.column, fromHeader: 24, nameCut: false, cutLabels: 0, spill: 0, overflow: 0 });
    expect(team.actionsEnd).toBeLessThan(1);
    // an item without actions has a row as tall: the content does not jump
    expect(team.height).toBe(plain.height);
    expect(team.bodyTop).toBe(plain.bodyTop);

    // a long name and long labels: wrapped, never cut
    await pick(page, "Phân quyền nhân viên theo chi nhánh và ca làm việc của cửa hàng");
    await expect(row(page).getByRole("button", { name: "Thêm vai trò mới cho chi nhánh" })).toBeVisible();
    expect(await boxes(page)).toMatchObject({ column: plain.column, nameCut: false, cutLabels: 0, spill: 0, overflow: 0 });

    // wide content: the whole room, the same title row, the actions at its end
    await pick(page, "Kho hàng");
    await expect(row(page).getByRole("button", { name: "Nhập hàng" })).toBeVisible();
    const wide = await boxes(page);
    expect(wide.column).toBe(wide.room);
    expect(wide.actionsEnd).toBeLessThan(1);

    // the rail SubNav: the same row, the same column
    await pick(page, "Nhân viên");
    await page.keyboard.press("Alt+BracketLeft");
    await expect(page.locator("[data-page-column]")).toHaveAttribute("data-subnav-rail", "");
    await expect.poll(async () => (await page.locator("[data-subnav]").boundingBox())!.width).toBeLessThanOrEqual(64);
    const rail = await boxes(page);
    expect(rail).toMatchObject({ column: Math.min(672, rail.room), fromHeader: 24, spill: 0 });
    await page.keyboard.press("Alt+BracketLeft");

    // the shell's own item: one title, the same row and column
    await pick(page, "Giao diện");
    await expect(row(page).getByRole("heading", { level: 2 })).toHaveText("Giao diện");
    await expect(page.getByRole("heading", { name: "Giao diện" }).filter({ visible: true })).toHaveCount(1);
    const appearance = await boxes(page);
    expect(appearance).toMatchObject({ column: plain.column, fromHeader: 24, height: plain.height });
    await page.context().close();
  });
}

test("a split content has no panel title and no column: a list + reader, panels side by side, a workspace, `split`", async ({ browser }) => {
  const page = await open(browser, "/panel-title/profile", SIZES[3]);
  for (const [item, action] of [["Thư mẫu", "Soạn mẫu"], ["So sánh", "Thêm cột"], ["Công cụ", "Thêm mẫu"], ["Bảng điều phối", "Thêm thẻ"]]) {
    await pick(page, item);
    await expect(header(page).getByRole("button", { name: action })).toBeVisible();
    await expect(page.getByRole("button", { name: action })).toHaveCount(1);
    await expect(row(page)).toHaveCount(0);
    await expect.poll(async () => { const b = await boxes(page); return b.room - b.column; }).toBe(0);
  }
  // and back: the row returns
  await pick(page, "Nhân viên");
  await expect(row(page).getByRole("button", { name: "Thêm nhân viên" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Thêm thẻ" })).toHaveCount(0);
  await page.context().close();
});

test("under Giao diện the header keeps nothing of the item left behind: no action of a split content, no list search", async ({ browser }) => {
  const page = await open(browser, "/panel-title/profile", SIZES[3]);
  // where each sub view's own thing sits: an action of a split content in the header, a list's search on the title row
  for (const [item, own, where] of [["Bảng điều phối", "Thêm thẻ", header], ["Khách hàng", "Tìm khách hàng", row]] as const) {
    await pick(page, item);
    await expect(where(page).getByRole("button", { name: own })).toBeVisible();
    await pick(page, "Giao diện");
    await expect(row(page).getByRole("heading", { level: 2 })).toHaveText("Giao diện");
    await expect(page.getByRole("button", { name: own }).filter({ visible: true })).toHaveCount(0);
    await page.keyboard.press("/");
    await expect(page.getByRole("searchbox").filter({ visible: true })).toHaveCount(0);
    await expect(header(page).getByRole("button", { name: "Xem cửa hàng" })).toBeVisible();
    await pick(page, item);
    await expect(where(page).getByRole("button", { name: own })).toBeVisible();
  }
  await page.context().close();
});

// the header's user beside everything else the header takes: nothing over anything, its own text never cut
for (const size of SIZES)
  test(`${size.width}x${size.height}: the header's user beside page actions, a list search, a middle and a banner`, async ({ browser }) => {
    const page = await open(browser, "/panel-title/profile?who=long&head=banner", size);
    await expect(page.locator("[data-page-panel-title]").filter({ visible: true })).toBeVisible();
    const header = page.locator("header[data-semi=RouteHeader]");
    await expect(header.locator("[data-route-account]")).toBeVisible();
    const state = () =>
      header.evaluate((h) => {
        const boxes = [...h.querySelectorAll<HTMLElement>("[data-route-title], [data-route-slot=center] > *, [data-route-page-actions], [data-route-search], [data-route-account]")]
          .filter((e) => e.getClientRects().length)
          .map((e) => e.getBoundingClientRect());
        const over = boxes.filter((a, i) => boxes.some((b, j) => j > i && a.right > b.left + 0.5 && b.right > a.left + 0.5)).length;
        const past = boxes.filter((b) => b.right > h.getBoundingClientRect().right + 0.5).length;
        const cut = [...h.querySelectorAll<HTMLElement>("[data-account-name], [data-account-detail], [data-route-page-actions] button")].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).length;
        return { drawn: boxes.length, over, past, cut };
      });
    await expect.poll(state).toEqual({ drawn: 4, over: 0, past: 0, cut: 0 });
    await page.context().close();
  });

test("the server's HTML already has the row and the column, and neither over a list + reader", async ({ browser }) => {
  const one = await open(browser, "/panel-title/profile", SIZES[3], false);
  await expect(row(one).getByRole("heading", { level: 2 })).toHaveText("Hồ sơ");
  expect((await one.locator("[data-page-main]").boundingBox())!.width).toBe(672);
  await one.context().close();
  const split = await open(browser, "/panel-title/mail", SIZES[3], false);
  await expect(split.locator("[data-list-reader]")).toBeVisible();
  await expect(row(split)).toHaveCount(0);
  expect((await split.locator("[data-page-main]").boundingBox())!.width).toBeGreaterThan(672);
  await split.context().close();
});

test("375x667: no second title, the item's actions on the ‹ row", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  await phone.goto(`${APP}/panel-title/profile?sub=team`);
  const heading = phone.locator("[data-page-subnav-back] h1");
  await expect(heading).toHaveText("Nhân viên");
  await expect(phone.getByRole("button", { name: "Thêm nhân viên" })).toHaveCount(1);
  await expect(phone.locator("[data-page-title-row] [data-item-screen-actions] button")).toBeVisible();
  await expect(phone.locator("[data-page-panel-title]").filter({ visible: true })).toHaveCount(0);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await context.close();
});

test("Settings with no SubNav: the Giao diện card and its screen are as wide as a form column", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${APP}/phone/flat/report`);
  const card = page.locator('[data-appearance-row="card"]').filter({ visible: true });
  await expect(card).toBeVisible();
  expect((await card.boundingBox())!.width).toBe(672);
  await card.click();
  const flat = page.locator("[data-appearance-flat]");
  await expect(flat).toBeVisible();
  expect((await flat.boundingBox())!.width).toBe(672);
  await context.close();
});

// C-188: a sub view's own list search is on its panel's title row, within the column, never in the page header
const search = (page: Page) =>
  page.evaluate(() => {
    const box = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getClientRects().length)?.getBoundingClientRect();
    const row = box("[data-page-panel-title]")!;
    const column = box("[data-page-main]")!;
    const holder = box("[data-panel-search]")!;
    const h2 = document.querySelector<HTMLElement>("[data-page-panel-title] h2")!;
    const hit = [...document.querySelectorAll<HTMLElement>("[data-page-panel-actions] button")].map((b) => b.getBoundingClientRect());
    return {
      spill: hit.filter((b) => b.left < column.left - 0.5 || b.right > column.right + 0.5).length,
      end: Math.round(Math.abs(holder.right - column.right)),
      inRow: holder.top >= row.top - 1 && holder.bottom <= row.bottom + 1,
      width: Math.round(holder.width),
      over: hit.filter((b) => b.right > holder.left + 0.5 && b.bottom > holder.top && b.top < holder.bottom).length,
      cut: h2.scrollWidth > h2.clientWidth + 1 || h2.scrollHeight > h2.clientHeight + 1 || [...document.querySelectorAll<HTMLElement>("[data-page-panel-actions] button span")].some((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1),
      row: Math.round(row.height),
      content: Math.round(document.querySelector<HTMLElement>("[data-page-body]")!.getBoundingClientRect().top),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
const field = (page: Page) => page.getByRole("searchbox").filter({ visible: true });

for (const size of SIZES)
  test(`${size.width}x${size.height}: a sub view's search is an icon on the title row; "/" opens it; a query moves nothing under the row`, async ({ browser }) => {
    const page = await open(browser, "/panel-title/profile?who=long", size);
    for (const [item, name] of [["Khách hàng", "Tìm khách hàng"], ["Phân quyền nhân viên theo chi nhánh và ca làm việc của cửa hàng", "Tìm vai trò"]]) {
      await pick(page, item);
      const icon = row(page).getByRole("button", { name });
      await expect(icon).toBeVisible();
      await expect(page.locator("[data-route-header]").getByRole("button", { name })).toHaveCount(0);
      const rest = await search(page);
      expect(rest).toMatchObject({ end: 0, inRow: true, over: 0, spill: 0, cut: false, overflow: 0 });
      expect(rest.width).toBeLessThanOrEqual(44);
      await page.keyboard.press("/");
      await expect(field(page)).toBeFocused();
      await expect.poll(async () => Math.round((await page.locator("[data-panel-search-pill]").boundingBox())!.width)).toBe(320);
      expect(await search(page)).toMatchObject({ row: rest.row, content: rest.content });
      // a query: the row is as tall, the content where it was, focused or not
      await field(page).pressSequentially("an");
      expect(await search(page)).toMatchObject({ row: rest.row, content: rest.content, spill: 0, overflow: 0 });
      await field(page).blur();
      await expect.poll(async () => (await search(page)).row).toBe(rest.row);
      expect(await search(page)).toMatchObject({ end: 0, content: rest.content, over: 0, spill: 0, cut: false, overflow: 0 });
      // another sub view and back: no field, no query of the one left
      await pick(page, "Nhân viên");
      await expect(row(page).getByRole("button", { name })).toHaveCount(0);
      await expect(field(page)).toHaveCount(0);
      await pick(page, item);
      await expect(row(page).getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
      await expect(field(page)).toHaveCount(0);
    }
    await page.context().close();
  });

test("a search kept mounted across two sub views forgets the open field; the page's own search stays in the header", async ({ browser }) => {
  const page = await open(browser, "/panel-title/suppliers?head=toolbar", SIZES[3]);
  const header = page.locator("header[data-semi=RouteHeader]");
  await expect(header.getByRole("button", { name: "Tìm trong cài đặt" })).toBeVisible();
  await row(page).getByRole("button", { name: "Tìm nhà cung cấp" }).click();
  await expect(row(page).getByRole("searchbox")).toBeFocused();
  // picked without the field losing focus first, as a key or a script does
  await page.locator("[data-page-subnav]").getByRole("button", { name: "Đại lý", exact: true }).dispatchEvent("click");
  await expect(row(page).getByRole("button", { name: "Tìm đại lý" })).toHaveAttribute("aria-expanded", "false");
  await expect(field(page)).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Tìm trong cài đặt" })).toBeVisible();
  await page.context().close();
});

test("375x667: a sub view's search stays in its bar over the list", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  await phone.goto(`${APP}/panel-title/profile?sub=list`);
  await expect(phone.locator("[data-sticky-bar] [data-field-frame]")).toBeVisible();
  await expect(phone.locator("[data-panel-search-pill]")).toHaveCount(0);
  await expect(phone.locator("[data-page-panel-title]").filter({ visible: true })).toHaveCount(0);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await context.close();
});
