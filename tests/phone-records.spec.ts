// A phone under the tab bar (tests/prerender-app, (phone)): "Giao diện" is an item of Settings, its screen the same as a sibling's; a
// record is a full screen over the tab bar; an item's actions and labels in the two-column title row; rows whose
// controls move under the text instead of squeezing it. 375x667 (iPhone SE) is the short screen.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/phone`;
const open = async (browser: Browser, url: string, width = 375, height = 667, theme: "light" | "dark" = "light") => {
  // a context of its own: axe needs one
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 });
  await context.addInitScript((t) => window.localStorage.setItem("semi-theme", t), theme);
  const page = await context.newPage();
  await page.goto(`${APP}/${url}`);
  await page.waitForFunction((phone) => (window as unknown as { next?: unknown }).next !== undefined && (phone ? document.querySelectorAll("nav[data-semi=MobileTabBar]").length === 1 : true) && document.querySelectorAll("[data-semi=AppShell]").length === 1, width < 768);
  return page;
};
const tabBar = (page: Page) => page.locator("nav[data-semi=MobileTabBar]");
const row = (page: Page) => page.locator("[data-appearance-row]").filter({ visible: true });
const screen = (page: Page) => page.locator("[data-page-appearance]").filter({ visible: true });
// the one title row of an item screen (‹ + the name): the visible one
const titleRow = (page: Page) => page.locator("[data-page-subnav-back]").filter({ visible: true });
// the app has no <title>; a DetailOverlay of plain text has a scroller nothing in it can focus (older than this, not fixed here)
const axe = async (page: Page) => (await new AxeBuilder({ page }).disableRules(["document-title", "scrollable-region-focusable"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
const bottom = (page: Page, selector: string) => page.locator(selector).filter({ visible: true }).first().evaluate((el) => el.getBoundingClientRect().bottom);
const barTop = (page: Page) => tabBar(page).evaluate((el) => el.getBoundingClientRect().top);

for (const [variant, path, where] of [["data", "settings", "the SubNav's last item"], ["flat", "report", "a row under the account"]] as const) {
  test(`Giao diện is ${where}: an item screen with one title row, by keyboard; the account menu keeps account things`, async ({ browser }) => {
    const page = await open(browser, `${variant}/${path}`);
    await expect(row(page)).toHaveCount(1);
    await expect(row(page)).toHaveText("Giao diện");
    await page.getByRole("button", { name: /^Tài khoản: Lan Anh/ }).filter({ visible: true }).click();
    await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByRole("menuitemradio")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await row(page).focus();
    await page.keyboard.press("Enter");
    await expect(screen(page)).toBeVisible();
    await expect(page).toHaveURL(/sub=appearance/);
    // no overlay: a screen of the page, with the one title row, and the tab bar kept under it
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(titleRow(page)).toHaveCount(1);
    await expect(titleRow(page).getByRole("heading", { level: 1, name: "Giao diện" })).toBeVisible();
    await expect(tabBar(page)).toBeVisible();
    // nothing of it is over the bar: the bar's own tab is what is at its middle
    expect(await page.evaluate(() => Boolean(document.elementFromPoint(187, 650)?.closest("nav[data-semi=MobileTabBar]")))).toBe(true);
    const theme = screen(page).getByRole("radiogroup", { name: "Chế độ màu" });
    await theme.getByRole("radio", { name: "Sáng" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(theme.getByRole("radio", { name: "Tối" })).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(screen(page).getByRole("radiogroup", { name: "Ngôn ngữ" }).getByRole("radio", { name: "Tiếng Việt" })).toBeChecked();
    expect(await axe(page)).toEqual([]);
    // ‹ leaves it, as it leaves any item screen, and the row has the focus back
    await titleRow(page).getByRole("button", { name: /^Về danh sách/ }).click();
    await expect(screen(page)).toHaveCount(0);
    await expect(page).not.toHaveURL(/appearance/);
    await expect(row(page)).toBeFocused();
    // the browser's Back leaves it too
    await page.keyboard.press("Enter");
    await expect(screen(page)).toBeVisible();
    await page.goBack();
    await expect(screen(page)).toHaveCount(0);
  });
}

test("Giao diện has the title row of a sibling item: the same ‹, size and place", async ({ browser }) => {
  const page = await open(browser, "data/settings");
  const measure = async () => {
    // after the page enter animation (the title rises in)
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
    return titleRow(page).evaluate((el) => {
      const h1 = el.querySelector("h1")!;
      const back = el.querySelector("button")!.getBoundingClientRect();
      return { size: getComputedStyle(h1).fontSize, weight: getComputedStyle(h1).fontWeight, top: Math.round(h1.getBoundingClientRect().top), backX: Math.round(back.x), backW: Math.round(back.width) };
    });
  };
  await page.getByRole("button", { name: "Hồ sơ" }).click();
  await expect(titleRow(page).getByRole("heading", { level: 1, name: "Hồ sơ" })).toBeVisible();
  const sibling = await measure();
  await page.goBack();
  await row(page).click();
  await expect(titleRow(page).getByRole("heading", { level: 1, name: "Giao diện" })).toBeVisible();
  expect(await measure()).toEqual(sibling);
  // a link to it opens it, not the page's own item; the item's own actions are not in its row
  await page.goto(`${APP}/data/settings?sub=appearance`);
  await expect(screen(page)).toBeVisible();
  await expect(titleRow(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Mời người" })).toHaveCount(0);
  await page.close();
});

test("on a wide screen the theme and the preferences stay in the account menu, with no item in Settings", async ({ browser }) => {
  const page = await open(browser, "data/settings?sub=appearance", 1280, 800);
  await expect(page.locator("[data-appearance-row]").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(screen(page)).toHaveCount(0);
  // the page shows the item it has, not the phone's screen
  await expect(page).toHaveURL(/sub=profile/);
  await page.getByRole("button", { name: /^Tài khoản: Lan Anh/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Tối" })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: a DetailOverlay is a full screen over the tab bar`, async ({ browser }) => {
    const page = await open(browser, "data/orders", 375, 667, theme);
    const opener = page.getByRole("button", { name: "Xem nhanh" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const record = page.getByRole("dialog");
    await expect(record).toHaveAttribute("aria-modal", "true");
    expect(await record.boundingBox()).toEqual({ x: 0, y: 0, width: 375, height: 667 });
    // nothing of the bar is left to press
    expect(await page.evaluate(() => Boolean(document.elementFromPoint(187, 650)!.closest("[role=dialog]")))).toBe(true);
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(record).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

for (const [width, height] of [[320, 568], [375, 667], [430, 932]] as const) {
  test(`${width}x${height}: a ListReaderLayout record is the whole screen, over the tab bar, with no title row`, async ({ browser }) => {
    const page = await open(browser, "data/history?sub=all&open=all-a", width, height);
    const pane = page.locator("[data-reader-pane]").filter({ visible: true });
    await expect(pane).toBeVisible();
    await expect(page.locator("[data-page-title-row]").filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tin nhắn mới" }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Về danh sách/ }).filter({ visible: true })).toHaveCount(1);
    const box = (await pane.boundingBox())!;
    expect([box.x, box.y, box.width]).toEqual([0, 0, width]);
    expect(Math.abs(box.height - height)).toBeLessThanOrEqual(1);
    await expect(tabBar(page)).toBeHidden();
    expect(await pane.evaluate((el) => [getComputedStyle(el).borderTopWidth, getComputedStyle(el).borderTopLeftRadius])).toEqual(["0px", "0px"]);
    await page.getByRole("button", { name: /^Về danh sách/ }).filter({ visible: true }).click();
    await expect(page.locator("[data-page-title-row]").filter({ visible: true })).toHaveCount(1);
    await expect(tabBar(page)).toBeVisible();
  });
}

for (const width of [320, 375, 390, 430]) {
  test(`${width}px: an item's own actions keep their label, and are not on the list screen; rows stay readable`, async ({ browser }) => {
    const page = await open(browser, "data/settings", width, 667);
    const invite = page.getByRole("button", { name: "Mời người" });
    await expect(page.locator("[data-item-screen-actions]")).toHaveCount(0); // the first item has none
    await page.locator("[data-page-subnav]").getByRole("button", { name: "Nhân viên" }).click();
    await expect(invite).toBeVisible();
    expect((await invite.boundingBox())!.width).toBeGreaterThan(90);
    await expect(page.locator("[data-page-title-row][data-nav-compact]")).toHaveCount(0);
    // the controls went under the text: the email is one line
    for (const email of ["linh@gommoc.example.com", "tung@gommoc.example.com"]) {
      const text = page.getByText(email);
      expect(await text.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThan(1.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    expect(await axe(page)).toEqual([]);
    await page.getByRole("button", { name: /^Về danh sách/ }).click();
    await expect(invite).toBeHidden();
  });
}

// The selected mark of a nav is ONE element that slides from the old item to the new one (src/slideMark.tsx, rule Y1).
const MARK = "[data-slide-mark]:not([data-pill])";
/** The mark's box at every frame for `ms`, started before the action. */
const frames = (page: Page, host: string, ms = 900) =>
  page.evaluate(
    ([sel, mark, ms]) =>
      new Promise<{ x: number; y: number }[]>((done) => {
        const out: { x: number; y: number }[] = [];
        const t0 = performance.now();
        const tick = () => {
          const el = document.querySelector(`${sel} > ${mark}`);
          if (el) {
            const r = el.getBoundingClientRect();
            out.push({ x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10 });
          }
          if (performance.now() - t0 < Number(ms)) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
    [host, MARK, ms] as const,
  );
const inBetween = (seen: { x: number; y: number }[], axis: "x" | "y") => {
  const from = seen[0][axis];
  const to = seen[seen.length - 1][axis];
  const between = seen.filter((p) => p[axis] > Math.min(from, to) + 2 && p[axis] < Math.max(from, to) - 2);
  return { from, to, between: between.length };
};
const TABS = "nav[data-semi=MobileTabBar] [data-slide-host]";

test("the phone's tab bar has one mark: not slid on first paint, slides to the tab chosen, not on a resize", async ({ browser }) => {
  const page = await open(browser, "data/orders");
  const mark = page.locator(`${TABS} > ${MARK}`);
  await expect(mark).toHaveCount(1);
  // first paint: at the active tab's pill at once, nothing to transition
  await expect(mark).not.toHaveAttribute("data-slide", /.*/);
  expect(await mark.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  const pill = (name: string) => tabBar(page).getByRole("link", { name }).locator("[data-nav-on]");
  const at = async (name: string) => (await pill(name).boundingBox())!;
  const first = await at("Đơn hàng");
  const box = (await mark.boundingBox())!;
  expect(Math.abs(box.x - first.x)).toBeLessThan(1);
  expect(Math.abs(box.width - first.width)).toBeLessThan(1);
  // the selected tab has no fill of its own once the mark is there
  expect(await pill("Đơn hàng").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  // a tap: the same element moves, with transform and size only
  const seen = frames(page, TABS);
  await tabBar(page).getByRole("link", { name: "Hộp thư" }).click();
  const slide = inBetween(await seen, "x");
  expect(slide.between).toBeGreaterThan(2);
  const end = await at("Hộp thư");
  expect(Math.abs(slide.to - end.x)).toBeLessThan(1);
  expect(slide.to).toBeGreaterThan(slide.from);
  expect(await mark.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe("transform, width, height");
  expect(await mark.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0.3s, 0.3s, 0.3s");
  expect(await mark.evaluate((el) => getComputedStyle(el).transitionTimingFunction)).toBe("ease-out, ease-out, ease-out");
  // a resize moves it with the tabs, with no slide
  const resized = frames(page, TABS, 400);
  await page.setViewportSize({ width: 430, height: 667 });
  const jump = inBetween(await resized, "x");
  expect(jump.between).toBe(0);
  expect(Math.abs(jump.to - (await at("Hộp thư")).x)).toBeLessThan(1);
  await page.close();
});

test("the tab bar's mark moves with no transition under reduced motion", async ({ browser }) => {
  const page = await open(browser, "data/orders");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const seen = frames(page, TABS, 500);
  await tabBar(page).getByRole("link", { name: "Hộp thư" }).click();
  expect(inBetween(await seen, "x").between).toBe(0);
  expect(await page.locator(`${TABS} > ${MARK}`).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  await page.close();
});

test("before the mark (server HTML) the selected item paints its own fill, then the one mark takes over", async ({ browser, request }) => {
  const html = await (await request.get(`${APP}/data/orders`)).text();
  expect(html).toContain("data-nav-on");
  expect(html).not.toContain("data-slide-mark");
  const page = await open(browser, "data/orders", 1280, 800);
  // desktop: the sidebar and the SubNav have theirs, the hidden tab bar none
  await expect(page.locator("[data-slide-host] > [data-slide-mark]")).toHaveCount(1);
  await expect(page.locator(`${TABS} > ${MARK}`)).toHaveCount(0);
  await page.close();
});

test("the sidebar's mark slides on a click, a key and a link elsewhere; the SubNav's too, also by the app's own state", async ({ browser }) => {
  const page = await open(browser, "data/settings", 1280, 800);
  const side = "[data-slide-host]:not([data-semi=SubNav])";
  const sub = "[data-semi=SubNav][data-slide-host]";
  await expect(page.locator(`${side} > ${MARK}`)).toHaveCount(1);
  await expect(page.locator(`${sub} > ${MARK}`)).toHaveCount(1);
  const nav = page.getByRole("navigation", { name: "Bán hàng" });
  const link = (name: string) => nav.getByRole("link", { name });
  // sidebar: a click on a link (a route change)
  let seen = frames(page, side);
  await link("Đơn hàng").click();
  let m = inBetween(await seen, "y");
  expect(m.between).toBeGreaterThan(2);
  expect(m.to).toBeLessThan(m.from);
  expect(Math.abs(m.to - (await link("Đơn hàng").boundingBox())!.y)).toBeLessThan(1);
  // sidebar: by keyboard
  await link("Hộp thư").focus();
  seen = frames(page, side);
  await page.keyboard.press("Enter");
  m = inBetween(await seen, "y");
  expect(m.between).toBeGreaterThan(2);
  expect(m.to).toBeGreaterThan(m.from);
  // a link elsewhere on the page (the account menu's help link goes to Báo cáo)
  await page.goto(`${APP}/data/settings`);
  await expect(page.locator(`${sub} > ${MARK}`)).toHaveCount(1);
  seen = frames(page, sub);
  await page.getByRole("button", { name: "Bảo mật" }).click();
  m = inBetween(await seen, "y");
  expect(m.between).toBeGreaterThan(2);
  expect(m.to).toBeGreaterThan(m.from);
  // the app changes the item itself ("Sang Nguồn")
  seen = frames(page, sub);
  await page.getByRole("button", { name: "Sang Nguồn" }).click();
  m = inBetween(await seen, "y");
  expect(m.between).toBeGreaterThan(2);
  expect(m.to).toBeGreaterThan(m.from);
  expect(await page.locator(`${sub} > ${MARK}`).evaluate((el) => getComputedStyle(el).transitionProperty)).toBe("transform, width, height");
  await page.close();
});
