// Phones, round 113u (C-123): the bottom fade ends at the tab bar and reaches the card's edges, the body (what iOS Safari
// tints the status bar from) is the screen's ground, a tap on the active tab goes to the tab's first screen then to the
// top, and an Attachment row. tests/prerender-app (phone) and the docs page of Attachment.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone/data`;
const phone = (browser: Browser, width = 375, height = 667) => browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { next?: unknown }).next !== undefined && document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1);
};
const tab = (page: Page, name: string) => page.locator("nav[data-semi=MobileTabBar]").getByRole("link", { name });
const main = (page: Page) => page.locator("#main");
/** The page made long, and scrolled. */
const scrolled = async (page: Page, to = 500) => {
  await main(page).evaluate((el, y) => {
    if (!el.querySelector("[data-test=tall]")) {
      const tall = document.createElement("div");
      tall.dataset.test = "tall";
      tall.style.cssText = "height:1500px;flex:none";
      el.querySelector("[data-shell-container]")!.append(tall);
    }
    el.scrollTop = y;
  }, to);
  await expect.poll(() => main(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
};
const top = (page: Page) => expect.poll(() => main(page).evaluate((el) => el.scrollTop)).toBe(0);

for (const [width, height] of [[320, 568], [375, 667], [700, 800]] as const) {
  test(`${width}px: the fade ends at the tab bar and is as wide as the card`, async ({ browser }) => {
    const page = await phone(browser, width, height);
    await ready(page, APP);
    await scrolled(page, 200);
    await expect(main(page)).toHaveAttribute("data-scroll-fade", "");
    const read = () =>
      main(page).evaluate((el) => {
        const after = getComputedStyle(el, "::after");
        const bottom = el.getBoundingClientRect().top + el.clientTop + el.clientHeight;
        return {
          end: bottom - parseFloat(el.style.getPropertyValue("--semi-fade-inset")),
          bar: document.querySelector("[data-tab-bar]")!.getBoundingClientRect().top,
          width: parseFloat(after.width),
          card: el.clientWidth,
          height: parseFloat(after.height),
        };
      });
    const r = await read();
    expect(Math.abs(r.end - r.bar)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.width - r.card)).toBeLessThanOrEqual(1);
    expect(r.height).toBeGreaterThan(40);
    // near the end of the page there is still content under the bar: still faded
    await main(page).evaluate((el) => (el.scrollTop = el.scrollHeight - el.clientHeight - 30));
    await expect.poll(async () => (await read()).height).toBeGreaterThan(8);
    await page.close();
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`the body is the screen's ground on a phone, ${theme} theme`, async ({ browser }) => {
    const page = await phone(browser);
    await ready(page, APP);
    await page.evaluate((t) => {
      document.documentElement.classList.toggle("dark", t === "dark");
      document.documentElement.dataset.theme = t;
    }, theme);
    const grounds = () =>
      page.evaluate(() => [document.documentElement, document.body, document.getElementById("main")!].map((e) => getComputedStyle(e).backgroundColor));
    const [html, body, card] = await grounds();
    expect(body).toBe(card);
    expect(html).toBe(card);
    // an app's own body colour does not win over it
    await page.evaluate(() => document.body.classList.add("bg-canvas"));
    expect((await grounds())[1]).toBe(card);
    // from md the body is as before: the frame covers it, and nothing paints it panel
    await page.evaluate(() => document.body.classList.remove("bg-canvas"));
    await page.setViewportSize({ width: 1280, height: 800 });
    const wide = await grounds();
    expect(wide[1]).not.toBe(card);
    await page.close();
  });
}

test("the active tab: scrolls the first screen to the top, by tap and by keyboard, and keeps its query", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}?q=1`);
  await scrolled(page);
  await tab(page, "Trang chủ").click();
  await top(page);
  await expect(page).toHaveURL(/\/phone\/data\/?\?q=1$/);
  await scrolled(page);
  await tab(page, "Trang chủ").focus();
  await page.keyboard.press("Enter");
  await top(page);
  await expect(tab(page, "Trang chủ")).toBeFocused();
  // another tab still opens
  await tab(page, "Đơn hàng").click();
  await expect(page).toHaveURL(/\/phone\/data\/orders\/?$/);
  await page.close();
});

test("the active tab: from an item's screen back to the list, from a deeper route to the tab's own", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/settings`);
  const screen = page.locator("[data-page-column]");
  await page.getByRole("button", { name: "Bảo mật" }).click();
  await expect(screen).toHaveAttribute("data-sub-screen", "item");
  await tab(page, "Cài đặt").focus();
  await page.keyboard.press("Enter");
  await expect(screen).toHaveAttribute("data-sub-screen", "list");
  await expect(page).toHaveURL(/\/phone\/data\/settings\/?$/);

  await ready(page, `${APP}/report/month`);
  await tab(page, "Báo cáo").click();
  await expect(page).toHaveURL(/\/phone\/data\/report\/?$/);
  await page.close();
});

test("the active tab: closes a record over its list, and a list's reader", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/orders`);
  await page.getByRole("button", { name: "Xem nhanh" }).click();
  const record = page.getByRole("dialog", { name: "Đơn DH-1" });
  await expect(record).toBeVisible();
  await tab(page, "Đơn hàng").focus();
  await page.keyboard.press("Enter");
  await expect(record).toHaveCount(0);
  await expect(page).toHaveURL(/\/phone\/data\/orders\/?$/);

  await ready(page, `${APP}/inbox`);
  await page.getByRole("button", { name: "Thư đầu" }).click();
  await expect(page.getByText("Nội dung thư")).toBeVisible();
  await tab(page, "Hộp thư").click();
  await expect(page.getByText("Nội dung thư")).toBeHidden();
  await expect(page.getByRole("button", { name: "Thư đầu" })).toBeVisible();
  await page.close();
});

test("the active tab leaves the Giao diện screen, which keeps the bar", async ({ browser }) => {
  const page = await phone(browser);
  await ready(page, `${APP}/settings`);
  await page.getByRole("button", { name: "Giao diện" }).click();
  const overlay = page.getByRole("dialog", { name: "Giao diện" });
  await expect(overlay).toBeVisible();
  // its ground covers the screen under the status bar
  expect(await overlay.evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor)).toBe(await overlay.evaluate((el) => getComputedStyle(el).backgroundColor));
  await tab(page, "Cài đặt").click();
  await expect(overlay).toHaveCount(0);
  await expect(page).toHaveURL(/\/phone\/data\/settings\/?$/);
  await page.close();
});

for (const width of [320, 375]) {
  test(`Attachment at ${width}px: the underlined name opens and downloads, the button downloads, by keyboard`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 667 } });
    await page.goto("/components/attachment/");
    const list = page.getByRole("region", { name: "Tệp đính kèm" }).first();
    const sheet = list.getByRole("link", { name: "ton-kho-thang-12.csv" });
    const photo = list.getByRole("link", { name: "anh-san-pham.webp" });
    await expect(sheet).toHaveCSS("text-decoration-line", "underline");
    await expect(list).toContainText("2.1 KB");
    const [name, size] = await Promise.all([sheet.boundingBox(), list.getByText("2.1 KB").boundingBox()]);
    expect(size!.y).toBeGreaterThanOrEqual(name!.y + name!.height - 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    // a file that does not open: saved only
    const pages = page.context().pages().length;
    await sheet.focus();
    let download = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await download).suggestedFilename()).toBe("ton-kho-thang-12.csv");
    expect(page.context().pages().length).toBe(pages);
    // the button after it
    await page.keyboard.press("Tab");
    await expect(list.getByRole("button", { name: "Tải ton-kho-thang-12.csv" })).toBeFocused();
    download = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await download).suggestedFilename()).toBe("ton-kho-thang-12.csv");

    // a picture: a tab and a file
    await photo.focus();
    const opened = page.context().waitForEvent("page");
    download = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await download).suggestedFilename()).toBe("anh-san-pham.webp");
    expect((await opened).url()).toContain("/logos/momo.webp");
    await page.close();
  });
}
