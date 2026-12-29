// The float buttons of a phone: AppShell `header.floatAction` and a minimised chat (tests/prerender-app (float)).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { waitStreamSwapped } from "./streamed";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/float`;
const PHONES = [
  { width: 375, height: 667 },
  { width: 320, height: 568 },
];
const phone = async (browser: Browser, viewport = PHONES[0]) => (await browser.newContext({ viewport, isMobile: true, hasTouch: true })).newPage();
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("[data-app-shell]").length === 1);
  await waitStreamSwapped(page);
};
const floats = (page: Page) => page.locator("[data-float-button]:visible");
const assistant = (page: Page) => page.locator("[data-float-button][aria-label='Trợ lý']");
const chat = (page: Page) => page.locator("aside[data-semi-chat]");
const tab = (page: Page, name: string) => page.locator("nav[data-semi=MobileTabBar]").getByRole("link", { name });
const toEnd = (page: Page) => page.locator("#main").evaluate((el) => el.scrollTo(0, el.scrollHeight));
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
/** A phone's chat has × only: it is minimised in a window wider than a phone's, which then narrows. */
async function minimise(page: Page, panel = chat(page), how: "click" | "keys" = "click") {
  const size = page.viewportSize()!;
  await expect(panel.getByRole("button", { name: "Thu nhỏ" })).toHaveCount(0);
  await page.setViewportSize({ width: 900, height: size.height });
  const button = panel.getByRole("button", { name: "Thu nhỏ" });
  if (how === "keys") {
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("button", { name: "Mở rộng" })).toBeVisible();
  } else await button.click();
  await page.setViewportSize(size);
}

for (const size of PHONES) {
  test(`${size.width}: one button at the bottom right above the tab bar, on every screen that keeps it`, async ({ browser }) => {
    const page = await phone(browser, size);
    await ready(page, `${APP}/tabs`);
    await expect(floats(page)).toHaveCount(1);
    await expect(assistant(page)).toBeVisible();
    // not in the title row, and the header is not there
    await expect(page.locator("[data-page-title-row]").getByRole("button", { name: "Trợ lý" })).toHaveCount(0);
    await expect(page.locator("[data-page-title-row]").getByRole("button", { name: "Tìm kiếm" })).toBeVisible();
    const [fab, bar] = [(await assistant(page).boundingBox())!, await box(page, "[data-tab-bar]")];
    expect(fab.width).toBe(56);
    expect(fab.x + fab.width).toBeCloseTo(size.width - 16, 0);
    expect(fab.y + fab.height).toBeCloseTo(bar.y - 16, 0);
    // the end of the page scrolls clear of it
    await toEnd(page);
    const last = (await page.getByRole("button", { name: "Cuối trang" }).boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(fab.y);

    await tab(page, "Đơn hàng").click();
    await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
    await expect(floats(page)).toHaveCount(1);
  });
}

test("a settings sub-screen keeps it, above the page's action bar", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/tabs/settings?sub=profile`);
  await expect(page.locator("[data-page-column][data-sub-screen=item]")).toBeVisible();
  await expect(assistant(page)).toBeVisible();
  await expect
    .poll(async () => {
      const [fab, actions] = [(await assistant(page).boundingBox())!, await box(page, "[data-form-actions=page]")];
      return fab.y + fab.height <= actions.y;
    })
    .toBe(true);
  await toEnd(page);
  // at the end neither the last row nor the action bar is under it
  await expect
    .poll(async () => {
      const fab = (await assistant(page).boundingBox())!;
      const under = [await box(page, "[data-form-actions=page]"), (await page.getByText("Mục 30", { exact: true }).boundingBox())!];
      return under.every((b) => b.y + b.height <= fab.y || b.y >= fab.y + fab.height);
    })
    .toBe(true);
});

test("by keyboard: it opens the chat, stands for it minimised, and brings it back with the draft", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/tabs`);
  await assistant(page).focus();
  await page.keyboard.press("Enter");
  await expect(chat(page)).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await chat(page).getByRole("textbox").fill("Đơn nào đang chờ?");
  await minimise(page, chat(page), "keys");
  await expect(chat(page)).toBeHidden();
  // one button for the one thing
  await expect(floats(page)).toHaveCount(1);
  await assistant(page).focus();
  await page.keyboard.press("Enter");
  await expect(chat(page)).toBeVisible();
  await expect(chat(page).getByRole("textbox")).toHaveValue("Đơn nào đang chờ?");
  await expect(floats(page)).toHaveCount(0);
  await chat(page).getByRole("button", { name: "Đóng" }).focus();
  await page.keyboard.press("Enter");
  await expect(chat(page)).toHaveCount(0);
  await expect(assistant(page)).toBeFocused();
});

test("hidden on full screens, over layers and while the keyboard is up", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/tabs`);
  await page.getByRole("button", { name: "Mở cửa sổ" }).click();
  await expect(page.getByRole("dialog", { name: "Cửa sổ" })).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(floats(page)).toHaveCount(1);
  // the More sheet of the tab bar
  await page.locator("nav[data-semi=MobileTabBar]").getByRole("button").click();
  await expect(page.locator("[data-more-sheet]")).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await page.locator("[data-more-sheet]").getByRole("button", { name: "Đóng" }).click();
  await expect(floats(page)).toHaveCount(1);
  // a menu, a bottom sheet on phones (the account row of Settings)
  await tab(page, "Cài đặt").click();
  await expect(floats(page)).toHaveCount(1);
  await page.getByRole("button", { name: /^Tài khoản: Lan Anh/ }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(floats(page)).toHaveCount(1);
  await tab(page, "Trang chủ").click();
  // a field on a touch device: the on-screen keyboard
  await page.getByRole("textbox", { name: "Ghi chú" }).focus();
  await expect(floats(page)).toHaveCount(0);
  await page.getByRole("textbox", { name: "Ghi chú" }).blur();
  await expect(floats(page)).toHaveCount(1);
  // a record
  await tab(page, "Đơn hàng").click();
  await page.getByRole("link", { name: "DH-1042" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "DH-1042" })).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await page.goBack();
  await expect(floats(page)).toHaveCount(1);
  // a create screen
  await ready(page, `${APP}/tabs/new`);
  await expect(page.getByRole("button", { name: "Tạo", exact: true })).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  // a list's open record
  await ready(page, `${APP}/tabs/inbox`);
  await expect(floats(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Thư đầu" }).click();
  await expect(floats(page)).toHaveCount(0);
});

test("a toast stays readable over it", async ({ browser }) => {
  const page = await phone(browser, { width: 700, height: 900 });
  await ready(page, `${APP}/tabs`);
  await page.getByRole("button", { name: "Báo" }).click();
  const toast = page.locator("[data-semi='ToastHost.Toast']");
  await expect(toast).toBeVisible();
  await expect.poll(async () => {
    const [a, b] = [(await toast.boundingBox())!, (await assistant(page).boundingBox())!];
    return a.x + a.width <= b.x;
  }).toBe(true);
});

test("the drawer layout: the same button, gone under the menu", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/drawer`);
  await expect(floats(page)).toHaveCount(1);
  await expect(page.locator("header[data-semi=RouteHeader]").getByRole("button", { name: "Trợ lý" })).toBeHidden();
  const fab = (await assistant(page).boundingBox())!;
  expect(fab.y + fab.height).toBeCloseTo(667 - 16, 0);
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(floats(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(floats(page)).toHaveCount(1);
  await ready(page, `${APP}/drawer/orders/dh-1042`);
  await expect(page.getByRole("heading", { level: 1, name: "DH-1042" })).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
});

test("no main action: a minimised chat has its own button in the same place, two are stacked", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/plain`);
  await expect(floats(page)).toHaveCount(0);
  await page.locator("[data-page-title-row]").getByRole("button", { name: "Hỏi AI" }).click();
  await minimise(page);
  const app = page.locator("[data-float-button][aria-label='Trợ lý kho']");
  await expect(app).toBeVisible();
  const one = (await app.boundingBox())!;
  expect(one.x + one.width).toBeCloseTo(375 - 16, 0);
  // a page's own chat too: one above the other, each named
  await page.locator("nav[data-semi=MobileTabBar]").getByRole("button").click();
  await page.locator("[data-more-sheet]").getByRole("link", { name: "Kho" }).click();
  await page.getByRole("button", { name: "Hỏi về kho này" }).click();
  await minimise(page, chat(page).filter({ hasText: "Hỏi về kho" }));
  await expect(floats(page)).toHaveCount(2);
  const scoped = page.locator("[data-float-button][aria-label='Hỏi về kho']");
  const two = (await scoped.boundingBox())!;
  expect(two.x).toBeCloseTo(one.x, 0);
  // 12px between them, whichever came down first
  expect(Math.abs(two.y - (await app.boundingBox())!.y)).toBeCloseTo(two.height + 12, 0);
  // one restored: the other is out of its way
  await scoped.click();
  await expect(floats(page)).toHaveCount(0);
});

test("a main action that is not the chat keeps its button beside a minimised chat", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/create`);
  await page.locator("[data-page-title-row]").getByRole("button", { name: "Hỏi AI" }).click();
  await minimise(page);
  await expect(floats(page)).toHaveCount(2);
  await page.locator("[data-float-button][aria-label='Tạo đơn mới']").click();
  await expect(page).toHaveURL(/\/create\/new/);
  await expect(floats(page)).toHaveCount(0);
});

test("desktop: the icon button in the nav's strip and the minimised bar, no float button", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await ready(page, `${APP}/tabs`);
  // from md the assistant is a tool of the nav's strip (B1), not of the header
  const button = page.locator("[data-semi-nav-tools]").getByRole("button", { name: "Trợ lý", exact: true });
  await expect(button).toBeVisible();
  await expect(page.locator("header[data-semi=RouteHeader]").getByRole("button", { name: "Trợ lý" })).toHaveCount(0);
  await expect(floats(page)).toHaveCount(0);
  await button.click();
  await chat(page).getByRole("button", { name: "Thu nhỏ" }).click();
  await expect(chat(page).getByRole("button", { name: "Mở rộng" })).toBeVisible();
  await expect(chat(page).getByRole("button", { name: "Đóng" })).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
  await expect.poll(async () => (await chat(page).boundingBox())!.width).toBe(256);
  // down to a phone: the bar is the float button; back up: the bar
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(assistant(page)).toBeVisible();
  await expect(chat(page)).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(chat(page)).toBeVisible();
  await expect(floats(page)).toHaveCount(0);
});

test("axe: the phone screen with the button, both themes", async ({ browser }) => {
  for (const scheme of ["light", "dark"] as const) {
    const page = await phone(browser);
    await page.addInitScript((t) => localStorage.setItem("semi-theme", t), scheme);
    await ready(page, `${APP}/tabs`);
    await expect(assistant(page)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    const found = await new AxeBuilder({ page }).disableRules(["document-title"]).analyze() /* the fixture app has no <title> */;
    expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    await page.close();
  }
});

// A stuck StickyContextBar holds the content column with a min-height, which must stay a floor: the page runs on past it,
// and the card's end room (the tab bar's) and the button's still come after the last control.
for (const size of [PHONES[0], { width: 320, height: 640 }]) {
  for (const variant of ["tabs", "drawer", "plain"]) {
    test(`${size.width} ${variant}: under a stuck bar, the pagination that ends a list scrolls clear`, async ({ browser }) => {
      const page = await phone(browser, size);
      await ready(page, `${APP}/${variant}/list`);
      const bar = page.locator("[data-semi=StickyContextBar]");
      await expect
        .poll(async () => {
          await toEnd(page);
          return bar.getAttribute("data-stuck");
        })
        .not.toBeNull();
      await toEnd(page);
      const next = page.getByRole("button", { name: "Trang sau" });
      const tops = await page.locator("[data-tab-bar]:visible, [data-float-button]:visible").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      // tabs: both; drawer: the button; plain: the tab bar
      expect(tops).toHaveLength(variant === "tabs" ? 2 : 1);
      await expect.poll(async () => (await next.boundingBox())!.y + (await next.boundingBox())!.height).toBeLessThanOrEqual(Math.min(...tops));
    });
  }
}
