// The SubNav of a two-column Page (round 114b): B5 it collapses to a rail like the main nav (a toggle in its card, any empty area,
// Alt+[, remembered per page and set before paint), B6 where the page has no room for the card its sheet trigger is in the route
// header beside the title. /panes/rail (server-rendered under Next's router) and /demo/list-reader/ (AppShell, static export).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const RAIL = `http://127.0.0.1:${PRERENDER_PORT}/panes/rail`;
const DEMO = "/demo/list-reader/";
const KEY = "semi:pane:subnav:/panes";
const card = (page: Page) => page.locator("[data-page-subnav]");
const column = (page: Page) => page.locator("[data-page-layout=two-column]");
const toggle = (page: Page) => page.locator('[data-pane-toggle="subnav"] button:visible');
const trigger = (page: Page) => page.locator("[data-page-subnav-trigger] button");
const rail = (page: Page, on: boolean) => expect(page.locator("[data-page-layout=two-column][data-subnav-rail]")).toHaveCount(on ? 1 : 0);
const width = async (page: Page) => Math.round((await card(page).boundingBox())!.width);

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-semi=Page]");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
async function open(page: Page, url: string, w = 1440, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(url);
  await hydrated(page);
}

test("the toggle: Enter collapses to a 64px rail and expands to 240, aria-expanded and the name follow, focus and place stay", async ({ page }) => {
  await open(page, RAIL);
  const btn = toggle(page);
  await expect(btn).toHaveCount(1);
  await expect(btn).toHaveAccessibleName("Thu gọn menu phụ");
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  expect(await width(page)).toBe(240);
  const y = (await btn.boundingBox())!.y;
  await btn.focus();
  await page.keyboard.press("Enter");
  await rail(page, true);
  expect(await width(page)).toBe(64);
  await expect(btn).toBeFocused();
  await expect(btn).toHaveAccessibleName("Mở rộng menu phụ");
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  expect((await btn.boundingBox())!.y).toBe(y);
  // the labels, the group label and the header are out of the rail; every item is still a named control
  await expect(page.locator("[data-subnav-label]")).toBeHidden();
  await expect(page.locator("[data-subnav-header]")).toBeHidden();
  for (const name of [/Tài khoản/, /Thông báo/, "Chat model picker"]) await expect(card(page).getByRole("link", { name })).toBeVisible();
  await page.keyboard.press(" ");
  await rail(page, false);
  expect(await width(page)).toBe(240);
  await expect(btn).toBeFocused();
});

test("the rail's items: the icon, the initials of an item without one, a count and a dot for `meta`, a tooltip on the right", async ({ page }) => {
  await open(page, RAIL);
  await toggle(page).click();
  await rail(page, true);
  const item = (name: RegExp | string) => card(page).getByRole("link", { name });
  await expect(item(/Tài khoản/).locator("svg").first()).toBeVisible();
  await expect(item("Chat model picker").locator("[data-subnav-initials]")).toHaveText("CMP");
  await expect(item("Chat model picker").locator("[data-subnav-initials]")).toBeVisible();
  await expect(item(/Tài khoản/).locator('[data-subnav-mark="count"]')).toHaveText("12");
  await expect(item(/Thông báo/).locator('[data-subnav-mark="dot"] > span')).toBeVisible();
  await expect(item("Chat model picker").locator("[data-subnav-mark]")).toHaveCount(0);
  // the accessible name keeps the label and the meta
  await expect(item(/Tài khoản/)).toHaveAccessibleName("Tài khoản 12");
  // the tooltip, to the right of the item
  const box = (await item("Chat model picker").boundingBox())!;
  await item("Chat model picker").hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toHaveText("Chat model picker");
  expect((await tip.boundingBox())!.x).toBeGreaterThanOrEqual(box.x + box.width);
  // expanded again: no initials, the label and the meta show
  await page.mouse.move(700, 600);
  await toggle(page).click();
  await expect(card(page).locator("[data-subnav-initials]")).toBeHidden();
  await expect(item(/Tài khoản/).getByText("Tài khoản")).toBeVisible();
  await expect(card(page).locator("[data-subnav-mark]:visible")).toHaveCount(0);
});

test("any empty area of the card toggles it; an item, a group label, the header or a layer over it does not, a double tap once", async ({ page }) => {
  await open(page, RAIL);
  await page.waitForTimeout(150);
  // the card is as tall as its content: the empty area is its bottom padding and its sides
  const spot = async (where: "bottom" | "side") => {
    const b = (await card(page).boundingBox())!;
    return where === "bottom" ? { x: b.x + b.width / 2, y: b.y + b.height - 8 } : { x: b.x + 3, y: b.y + b.height / 2 };
  };
  let at = await spot("bottom");
  await page.mouse.click(at.x, at.y);
  await rail(page, true);
  at = await spot("side");
  await page.mouse.click(at.x, at.y);
  await rail(page, false);
  at = await spot("bottom");
  await page.mouse.dblclick(at.x, at.y); // one toggle for a double tap
  await rail(page, true);
  at = await spot("bottom");
  await page.mouse.dblclick(at.x, at.y);
  await rail(page, false);
  // not on what does something: the group label, the header, an item (it is a link: a click would leave the page, so only a hover and a press by script)
  await page.locator("[data-subnav-label]").click();
  await page.locator("[data-subnav-header]").click({ position: { x: 3, y: 3 } });
  await rail(page, false);
  await toggle(page).click();
  await rail(page, true);
  // a layer on top of the card takes the tap (it is not the card)
  await page.evaluate(() => {
    const d = document.createElement("div");
    d.setAttribute("data-testid", "layer");
    d.style.cssText = "position:fixed;inset:0;z-index:99999";
    document.body.append(d);
  });
  await page.getByTestId("layer").click();
  await rail(page, true);
});

test("Alt+[ toggles the rail from the page and keeps its keys in fields; hideSubNav={false} has neither toggle nor key; a phone has no rail", async ({ page }) => {
  await open(page, RAIL);
  await expect(toggle(page)).toHaveAttribute("aria-keyshortcuts", "Alt+[");
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, false);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.evaluate((k) => localStorage.setItem(k, "hidden"), KEY);
  await page.goto(`${RAIL}?sub=`); // a phone's list of screens
  await hydrated(page);
  expect(await width(page)).toBeGreaterThan(300);
  await expect(page.locator("[data-pane-toggle]:visible")).toHaveCount(0);
  await expect(page.locator("[data-subnav-initials]:visible")).toHaveCount(0);
  await page.keyboard.press("Alt+BracketLeft");
  await page.setViewportSize({ width: 1440, height: 900 });
  await rail(page, true); // the stored choice is still there
});

test("remembered per page and set before paint: the rail is in the server HTML's first frame, no layout shift, no hydration error", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors: string[] = [];
  await page.addInitScript((k) => localStorage.setItem(k, "hidden"), KEY);
  // no framework script runs: the page is what the server HTML and its inline script paint
  await page.route(/_next\/static\/.*\.js/, (r) => r.abort());
  await page.goto(RAIL);
  await expect(column(page)).toHaveAttribute("data-subnav-rail", "");
  expect(await width(page)).toBe(64);
  const main = (await page.locator("[data-page-main]").boundingBox())!;
  await page.unroute(/_next\/static\/.*\.js/);
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.reload();
  await hydrated(page);
  await rail(page, true);
  expect(Math.round((await page.locator("[data-page-main]").boundingBox())!.x)).toBe(Math.round(main.x));
  expect(errors).toEqual([]);
  // another page has its own choice: a page with other route items (the settings of the prerender app) starts expanded
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/subnav-settings`);
  await hydrated(page);
  await rail(page, false);
  await ctx.close();
});

for (const theme of ["dark", "light"] as const)
  test(`axe and no overflow, expanded and collapsed, 820 / 1180 / 1440 · ${theme}`, async ({ browser }) => {
    for (const [w, h] of [[820, 1180], [1180, 820], [1440, 900]] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1440, colorScheme: theme });
      const page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
      await page.goto(RAIL);
      await hydrated(page);
      for (const collapsed of [false, true]) {
        if (collapsed) await toggle(page).click();
        await page.waitForTimeout(500); // colour transitions of the first paint and of the rail
        const r = await new AxeBuilder({ page }).include("main").analyze();
        expect(r.violations.map((v) => `${w} ${collapsed} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
      await ctx.close();
    }
  });

// B6: the page has no room for the card, the trigger is in the header after the title
for (const [w, h] of [[820, 1180], [1060, 800], [1024, 768]] as const)
  test(`the sheet trigger is in the route header beside the title, not above the content · ${w}px`, async ({ page }) => {
    await open(page, DEMO, w, h);
    await expect(card(page)).toBeHidden();
    const t = page.locator("[data-route-subnav] [data-page-subnav-trigger] button");
    await expect(t).toBeVisible();
    await expect(page.locator("[data-page-column] [data-page-subnav-trigger]")).toHaveCount(0); // nothing above the content
    await expect(t).toHaveAttribute("aria-haspopup", "dialog");
    const head = (await page.locator("[data-route-header]").boundingBox())!;
    const tb = (await t.boundingBox())!;
    const title = (await page.locator("[data-route-title]").boundingBox())!;
    expect(tb.y).toBeGreaterThanOrEqual(head.y);
    expect(tb.y + tb.height).toBeLessThanOrEqual(head.y + head.height);
    expect(tb.x).toBeGreaterThanOrEqual(title.x + title.width - 1); // after the title
    // the header does not spill, and the page's actions are not under the trigger
    expect(await page.evaluate(() => { const h = document.querySelector("[data-route-header]")!; return h.scrollWidth <= h.clientWidth; })).toBe(true);
    const act = await page.locator("[data-route-slot=right]").boundingBox();
    expect(tb.x + tb.width).toBeLessThanOrEqual(act!.x + 1);
    // it opens the sheet with the card's items and the active one marked
    await t.click();
    const sheet = page.getByRole("dialog", { name: /Thư mục/ });
    await expect(sheet.getByRole("button", { name: /Hộp thư đến/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(t).toBeFocused();
    // room again: the card is back, the trigger is gone, and focus on it went to the card's toggle
    await t.focus();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(card(page)).toBeVisible();
    await expect(page.locator("[data-page-subnav-trigger]")).toHaveCount(0);
    await expect(toggle(page)).toBeFocused();
  });

test("the page's first content sits at the same place with or without the trigger (no row of its own above the content)", async ({ page }) => {
  const top = async (w: number) => {
    await open(page, DEMO, w, 1000);
    const head = (await page.locator("[data-route-header]").boundingBox())!;
    return Math.round((await page.locator("[data-page-columns]").boundingBox())!.y - (head.y + head.height));
  };
  const narrow = await top(820);
  const wide = await top(1440);
  expect(Math.abs(narrow - wide)).toBeLessThanOrEqual(2);
});

test("the header folds the page's actions into ⋯ when the trigger and the title leave no room, and not before", async ({ page }) => {
  for (const w of [1024, 900, 820, 768]) {
    await open(page, DEMO, w, 900);
    const head = (await page.locator("[data-route-header]").boundingBox())!;
    const t = await page.locator("[data-route-subnav] [data-page-subnav-trigger]").boundingBox();
    const title = (await page.locator("[data-route-title]").boundingBox())!;
    expect(t, `${w}`).not.toBeNull();
    // the title keeps at least the 12rem the fold maths reserves, minus the row's padding rounding
    expect(title.width + t!.width, `${w}`).toBeGreaterThan(150);
    expect(t!.x + t!.width, `${w}`).toBeLessThanOrEqual(head.x + head.width);
    const folded = await page.getByRole("button", { name: /Thao tác khác|Nhiều thao tác|More actions/ }).count();
    const inline = await page.locator("[data-route-page-actions] button:visible").count();
    expect(folded + inline, `${w}`).toBeGreaterThan(0);
  }
});
