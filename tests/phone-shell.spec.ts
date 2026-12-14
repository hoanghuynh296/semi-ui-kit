// A phone under the bottom tab bar has no header bar (C-105): the way back and the header's actions are in the title row,
// the account is on top of Settings, a title that scrolls away collapses into a thin bar. tests/prerender-app (phone).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone`;
const phone = (browser: Browser) => browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  // hydrated, and the streamed segment swapped in (until then a second copy of the shell sits in a hidden box)
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1);
};
const header = (page: Page) => page.locator("header[data-semi=RouteHeader]");
const assistant = (page: Page) => page.getByRole("button", { name: /^Trợ lý/ });
const bar = (page: Page) => page.locator("[data-shell-bar]");
const shown = (page: Page) => page.locator("[data-shell-container]");
const tab = (page: Page, name: string) => page.locator("nav[data-semi=MobileTabBar]").getByRole("link", { name });
const scrollDown = (page: Page) => page.locator("#main").evaluate((el) => (el.scrollTop = 600));

test("home: no header bar, its actions end the title row, and they keep their state across screens and widths", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  await expect(header(page)).toBeHidden();
  const title = page.locator("[data-page-title-row]");
  await expect(title.getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  await expect(title.getByRole("button", { name: "Tạo đơn" })).toBeVisible();
  // the account is not here, and no way back
  await expect(page.getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeHidden();
  await expect(page.locator("[data-shell-back]")).toHaveCount(0);
  await expect(page.locator("[data-shell-fallback]")).toBeHidden();

  // by keyboard
  await assistant(page).focus();
  await page.keyboard.press("Enter");
  await expect(assistant(page)).toHaveAccessibleName("Trợ lý 1");
  // another tab: not there; home again: the same instance
  await tab(page, "Đơn hàng").click();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await expect(assistant(page)).toHaveCount(0);
  await tab(page, "Trang chủ").click();
  await expect(assistant(page)).toHaveAccessibleName("Trợ lý 1");
  // wide: back in the route header, one instance
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(header(page).getByRole("button", { name: "Trợ lý 1" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(title.getByRole("button", { name: "Trợ lý 1" })).toBeVisible();
  await expect(header(page)).toBeHidden();
});

test("settings: the account row on top of the list, not on an item's screen", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/settings`);
  const row = page.getByRole("button", { name: "Tài khoản: Lan Anh" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("lan@semi.vn");
  // under the title, above the list
  const [title, box, list] = await Promise.all([page.getByRole("heading", { level: 1 }).boundingBox(), row.boundingBox(), page.locator("[data-page-subnav]").boundingBox()]);
  expect(box!.y).toBeGreaterThan(title!.y);
  expect(box!.y + box!.height).toBeLessThan(list!.y);
  expect(box!.width).toBeGreaterThan(340);
  await expect(assistant(page)).toHaveCount(0);
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await page.getByRole("button", { name: "Bảo mật" }).click();
  await expect(row).toBeHidden();
});

test("a deeper page: the parent crumb is the way back, and the title collapses into a thin bar", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/orders/dh-1042`);
  const back = page.locator("[data-page-title-row] [data-shell-back]");
  await expect(back).toHaveAccessibleName("Quay lại: Đơn hàng");
  const [b, h] = await Promise.all([back.boundingBox(), page.getByRole("heading", { level: 1, name: "DH-1042" }).boundingBox()]);
  expect(b!.width).toBeGreaterThanOrEqual(44);
  expect(b!.x + b!.width).toBeLessThanOrEqual(h!.x);
  // the back button's centre is on the centre of the title's first line, on touch and with a mouse in a narrow window
  const offCentre = (p: Page) =>
    p.evaluate(() => {
      const h1 = document.querySelector("[data-page-title-row] h1")!;
      const b = document.querySelector("[data-page-title-row] [data-shell-back]")!.getBoundingClientRect();
      const css = getComputedStyle(h1);
      return Math.abs(b.y + b.height / 2 - (h1.getBoundingClientRect().y + parseFloat(css.paddingTop) + parseFloat(css.lineHeight) / 2));
    });
  expect(await offCentre(page)).toBeLessThan(0.6);
  const mouse = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await ready(mouse, `${APP}/data/orders/dh-1042`);
  expect(await offCentre(mouse)).toBeLessThan(0.6);
  await mouse.close();
  await expect(bar(page)).toBeHidden();
  await scrollDown(page);
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).locator("[data-bar-title]")).toHaveText("DH-1042");
  await expect(bar(page).locator("[data-bar-title]")).toHaveCSS("opacity", "1");
  expect((await bar(page).boundingBox())!.height).toBe(44);
  await bar(page).getByRole("link", { name: "Quay lại: Đơn hàng" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/phone\/data\/orders\/?$/);
  await expect(bar(page)).toBeHidden();
  // a nav item's own screen has no way back, whatever group it is in
  await expect(page.locator("[data-shell-back]")).toHaveCount(0);
});

test("a route that names its record covers the tab bar; a nav item's screen scrolls its title away, with no bar", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const tabs = page.locator("[data-tab-bar]");
  await ready(page, `${APP}/data/orders/dh-1042`);
  await expect(tabs).toBeHidden();
  expect(await page.locator("[data-shell-card]").evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(667);
  await ready(page, `${APP}/data`);
  await expect(tabs).toBeVisible();
  // a dashboard: no search, no tab row, no way back
  await page.locator("[data-shell-container]").evaluate((el) => (el.style.minHeight = "1600px"));
  await scrollDown(page);
  await expect(page.getByRole("heading", { level: 1, name: "Tổng quan" })).not.toBeInViewport();
  await expect(bar(page)).toBeHidden();
  await page.close();
});

test("a create screen covers the tab bar; the same form marked as neither keeps it", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  await ready(page, `${APP}/data`);
  const column = page.locator("[data-shell-column]");
  // the marks FormActions puts on a page's create bar
  await column.locator("[data-shell-container]").evaluate((el) => el.insertAdjacentHTML("beforeend", '<div data-form-actions="page"></div>'));
  await expect(page.locator("[data-tab-bar]")).toBeVisible();
  await column.locator('[data-form-actions="page"]').evaluate((el) => el.setAttribute("data-form-screen", ""));
  await expect(page.locator("[data-tab-bar]")).toBeHidden();
  await page.close();
});

test("sticky tabs stick at the top with no thin bar; a SubpageToolbar scrolls away", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/report`);
  await scrollDown(page);
  await expect.poll(async () => Math.round((await page.locator("[data-sticky-tabs]").boundingBox())!.y)).toBe(0);
  await expect(page.locator("[data-sticky-tabs]")).toHaveAttribute("data-stuck", "");
  await expect(bar(page)).toBeHidden();
  await ready(page, `${APP}/data/toolbar`);
  await scrollDown(page);
  await expect(bar(page).locator("[data-bar-title]")).toHaveText("Sản phẩm");
  await expect.poll(async () => (await page.locator("[data-semi=SubpageToolbar]").boundingBox())!.y).toBeLessThan(0);
});

test("a page with no title of Semi's: the actions come at its top", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  await assistant(page).click();
  // the app's own home without a title row
  await ready(page, `${APP}/data/plain`);
  await expect(page.locator("[data-shell-fallback]")).toHaveCount(0);
  await ready(page, `${APP}/slot/plain`);
  await expect(shown(page).locator("[data-shell-account]")).toHaveCount(0);
});

test("no dashboard (homeId false): the actions and the app's own account are on Settings", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/slot`);
  await expect(assistant(page)).toHaveCount(0);
  await tab(page, "Cài đặt").click();
  await expect(page.locator("[data-page-title-row]").getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  const own = page.locator("[data-shell-account]").getByRole("button", { name: "Tài khoản riêng 0" });
  await own.click();
  await expect(page.getByRole("button", { name: "Tài khoản riêng 1" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(header(page).getByRole("button", { name: "Tài khoản riêng 1" })).toBeVisible();
});

test("no Settings item: the account stays with the actions on home", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/bare`);
  const title = page.locator("[data-page-title-row]");
  await expect(title.getByRole("button", { name: "Trợ lý 0" })).toBeVisible();
  await expect(title.getByRole("button", { name: "Tài khoản: Lan Anh" })).toBeVisible();
});

test("an open record over the list has the screen: no title row, one way back", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/inbox`);
  await page.getByRole("button", { name: "Thư đầu" }).click();
  await expect(page.getByText("Nội dung thư")).toBeVisible();
  await expect(page.getByRole("button", { name: "Soạn" })).toBeHidden();
  await expect(page.locator("[data-shell-back]:visible")).toHaveCount(0);
  await expect(bar(page)).toBeHidden();
});

test("big tabs as the title hold the same, and from md nothing of this shows", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  for (const path of ["data", "data/orders/dh-1042", "data/settings", "data/views", "data/plain"]) {
    await ready(page, `${APP}/${path}`);
    await expect(header(page)).toBeVisible();
    await expect(page.locator("[data-shell-back]:visible, [data-shell-account]:visible, [data-shell-fallback]:visible, [data-shell-bar]:visible, [data-shell-actions]:visible")).toHaveCount(0);
  }
});

test("home with a page action: one row (title, the header's actions, the page's action); what does not fit goes under the title", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data`);
  const row = page.locator("[data-page-title-row]");
  const heading = row.getByRole("heading", { level: 1 });
  const search = row.getByRole("button", { name: "Tìm kiếm" });
  const action = row.getByRole("button", { name: "Tạo đơn" });
  const boxes = async () => Promise.all([heading.boundingBox(), search.boundingBox(), assistant(page).boundingBox(), action.boundingBox()]).then((b) => b.map((x) => x!));
  const mid = (b: { y: number; height: number }) => b.y + b.height / 2;
  for (const width of [375, 390, 430]) {
    await page.setViewportSize({ width, height: 667 });
    const [title, a, b, c] = await boxes();
    for (const box of [a, b, c]) expect(Math.abs(mid(box) - mid(title))).toBeLessThan(2);
    expect(title.x + title.width).toBeLessThanOrEqual(a.x);
    expect(a.x + a.width).toBeLessThanOrEqual(b.x);
    expect(b.x + b.width).toBeLessThanOrEqual(c.x);
    expect(Math.abs(c.x + c.width - (width - 16))).toBeLessThan(2);
  }
  // no room: under the title, at the right, and the title keeps all its words
  await page.setViewportSize({ width: 320, height: 667 });
  const [title, a, b, c] = await boxes();
  for (const box of [a, b, c]) expect(box.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
  expect(Math.abs(c.x + c.width - 304)).toBeLessThan(2);
  expect(await heading.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

// every control, line of text and banner on the screen starts on the title's line or under it
const above = (page: Page) =>
  page.evaluate(() => {
    const column = document.querySelector("[data-shell-column]")!;
    const seen = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    const title = [...column.querySelectorAll("h1")].find(seen)!.getBoundingClientRect();
    return [...column.querySelectorAll("button, a, input, p, nav, header, [role=status], [role=radiogroup], [role=tablist]")]
      .filter((el) => seen(el) && !el.closest("[inert], .sr-only"))
      .filter((el) => el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2 < title.y)
      .map((el) => el.outerHTML.slice(0, 120));
  });

for (const width of [375, 320]) {
  test(`nothing stands above a page title at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 667 }, isMobile: true, hasTouch: true });
    for (const path of ["data", "data/orders", "data/orders/dh-1042", "data/settings", "data/views", "data/report", "data/toolbar", "data/above", "data/tool"]) {
      await ready(page, `${APP}/${path}`);
      await expect(page.locator("[data-shell-container] h1").first()).toBeVisible();
      expect(await above(page), path).toEqual([]);
    }
    await page.close();
  });
}

test("what a page writes above its title is under it on a phone, and back where it was from md", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/above`);
  const under = page.locator("[data-page-title-row] [data-below-title]");
  await expect(under.getByRole("button", { name: "Xuất file" })).toBeVisible();
  await expect(under.getByRole("button", { name: "Nhập file" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(under).toBeHidden();
  const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  for (const name of ["Xuất file", "Nhập file"]) await expect.poll(async () => (await page.getByRole("button", { name }).boundingBox())!.y, { message: name }).toBeLessThan(title.y);
});

test("a workspace's parts are under its title on a phone, and the screen has one way back or none", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/data/tool`);
  const [title, tabs] = await Promise.all([page.getByRole("heading", { level: 1 }).boundingBox(), page.getByRole("radiogroup", { name: "Phần" }).boundingBox()]);
  expect(tabs!.y).toBeGreaterThanOrEqual(title!.y + title!.height - 1);
  await expect(page.locator("[data-shell-fallback]")).toBeHidden();
});

// the colour a screen is painted (the first painted box behind its title), and the theme's panel, the content card's ground
const ground = async (page: Page, theme: "light" | "dark") => {
  await page.locator("[data-shell-card] h1:visible").first().waitFor();
  return page.evaluate((theme) => {
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    const h1 = [...document.querySelectorAll("[data-shell-card] h1")].find((el) => el.getClientRects().length)!;
    let screen = "";
    for (let el: Element | null = h1; el && !screen; el = el.parentElement) {
      const color = getComputedStyle(el).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") screen = color;
    }
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.backgroundColor = "var(--semi-panel)";
    const panel = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { screen, panel };
  }, theme);
};

for (const theme of ["light", "dark"] as const) {
  test(`every phone screen has one ground, lists of screens too (${theme})`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
    const lists = [`${APP}/data/settings`, APP.replace(/phone$/, "subnav-settings"), "/demo/list-reader/"];
    for (const url of [`${APP}/data`, `${APP}/data/orders`, ...lists]) {
      await page.goto(url);
      if (lists.includes(url)) await expect(page.locator("[data-page-column][data-sub-screen=list]:visible")).toBeVisible();
      await expect(async () => {
        const { screen, panel } = await ground(page, theme);
        expect(screen, url).toBe(panel);
      }).toPass();
      // a group is a card on it, so it is still seen
      if (lists.includes(url)) {
        const group = page.locator("[data-page-column]:visible [data-subnav] nav").first();
        expect(await group.evaluate((el) => getComputedStyle(el).backgroundColor), url).not.toBe((await ground(page, theme)).panel);
      }
    }
    await page.close();
  });
}
