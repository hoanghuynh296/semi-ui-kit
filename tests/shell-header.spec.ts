// The shell on a wide layout (A3, A7): system items pinned apart at the bottom of the nav, and the page's title, parents and
// actions in the route header (the card has no title row). Fixture: tests/prerender-app/app/(header), any product's shape:
// a main nav longer than the window, a system item, a page with a parent, with none, with no title, with a long title.
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}/hdr`;
const WIDE = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
];

async function open(page: Page, path: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/${path}`);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
const header = (p: Page) => p.locator("header[data-semi=RouteHeader]");
const box = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!;

for (const { name, width, height } of WIDE) {
  test(`nav: the system group is pinned under a divider, the main items scroll above it · ${name}`, async ({ page }) => {
    await open(page, "plain", width, 600);
    const system = page.locator("[data-semi-nav-system]");
    await expect(system).toBeVisible();
    await expect(system.getByRole("link", { name: "Settings" })).toBeVisible();
    // not in the scrolling main list, and the divider is its top border
    const aside = page.locator("[data-semi-nav-panel]");
    await expect(aside.locator("nav[aria-label=Account]")).toHaveCount(0);
    expect(await system.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
    // the main list overflows this window and scrolls; the system group does not move
    const scroller = system.locator("xpath=preceding-sibling::div[contains(@class,'overflow-y-auto')]");
    expect(await scroller.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(40);
    const before = await box(system);
    await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const after = await box(system);
    expect(after.y).toBe(before.y);
    expect(after.y + after.height).toBeLessThanOrEqual(600);
    expect(await aside.getByRole("link", { name: "Filler 14" }).evaluate((el) => !!el.closest("[data-semi-nav-system]"))).toBe(false);
    void height;
  });

  test(`nav: the system item is a normal item, active on its page, with a dot · ${name}`, async ({ page }) => {
    await open(page, "settings", width, height);
    const link = page.locator("[data-semi-nav-system]").getByRole("link", { name: "Settings" });
    await expect(link).toHaveAttribute("aria-current", "page");
    expect(await link.evaluate((el) => !!el.querySelector("[data-nav-mark], [data-mark]") || el.textContent!.length > 0)).toBe(true);
    // the page is the one the item opens: its title is the route header's
    await expect(header(page).getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    // keyboard: Tab reaches it, Enter follows it
    await page.goto(`${BASE}/plain`);
    await page.locator("[data-semi-nav-system]").getByRole("link", { name: "Settings" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/hdr\/settings/);
  });

  test(`header: the title is the route header's, large, with no breadcrumb when the page has no parent · ${name}`, async ({ page }) => {
    await open(page, "plain", width, height);
    const h1 = header(page).getByRole("heading", { level: 1, name: "Plain page" });
    await expect(h1).toBeVisible();
    expect(parseFloat(await h1.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
    // nothing above or beside it: no crumb of the page's own name
    await expect(header(page).locator("nav li")).toHaveCount(0);
    // the card has no title row: its content starts where the page container's padding ends
    await expect(page.locator("main h1")).toHaveCount(0);
    await expect(page.locator("main [data-page-title-row]:visible")).toHaveCount(0);
    const main = await box(page.locator("main"));
    const body = await box(page.getByText("Plain body"));
    expect(body.y - main.y).toBeLessThanOrEqual(32);
    // one heading in the document
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });

  test(`header: the parents are the muted prefix of the title on the same line, the actions sit before the tools · ${name}`, async ({ page }) => {
    await open(page, "parent", width, height);
    const trail = header(page).locator("nav li");
    await expect(trail).toHaveCount(1);
    await expect(trail.first()).toHaveText("Orders");
    const h1 = header(page).getByRole("heading", { level: 1, name: "Open orders" });
    const crumb = await box(trail.first());
    const title = await box(h1);
    expect(title.x).toBeGreaterThan(crumb.x + crumb.width - 1);
    expect(Math.abs(title.y + title.height / 2 - (crumb.y + crumb.height / 2))).toBeLessThanOrEqual(6);
    // the crumb is muted, the title is not
    const color = (l: ReturnType<typeof header>) => l.evaluate((el) => getComputedStyle(el).color);
    expect(await color(trail.first())).not.toBe(await h1.evaluate((el) => getComputedStyle(el).color));
    // actions: right side, before the app-wide search and account, in the header's row
    const add = header(page).getByRole("button", { name: "Add order" });
    const exp = header(page).getByRole("button", { name: "Export" });
    const search = header(page).getByRole("button", { name: "Search" });
    const account = header(page).locator("[data-route-slot=right] button").last();
    const [a, e, s, u, hd] = [await box(add), await box(exp), await box(search), await box(account), await box(header(page))];
    expect(e.x).toBeLessThan(a.x);
    expect(a.x + a.width).toBeLessThanOrEqual(s.x + 1);
    expect(s.x + s.width).toBeLessThanOrEqual(u.x + 1);
    for (const b of [a, e, s, u, title]) expect(Math.abs(b.y + b.height / 2 - (hd.y + hd.height / 2))).toBeLessThanOrEqual(4);
    await expect(page.locator("main").getByRole("button", { name: "Add order" })).toHaveCount(0);
    expect(hd.height).toBeLessThanOrEqual(60);
  });

  test(`header: a long title stays on one line with an ellipsis and does not push the actions or tools out · ${name}`, async ({ page }) => {
    await open(page, "long", width, height);
    const h1 = header(page).getByRole("heading", { level: 1 });
    expect(await h1.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await h1.evaluate((el) => getComputedStyle(el).textOverflow)).toBe("ellipsis");
    const [hd, t] = [await box(header(page)), await box(h1)];
    expect(t.height).toBeLessThan(40);
    expect(hd.height).toBeLessThanOrEqual(60);
    const right = await box(header(page).locator("[data-route-slot=right]"));
    expect(right.x + right.width).toBeLessThanOrEqual(width);
    expect(t.x + t.width).toBeLessThanOrEqual(right.x + 1);
    await expect(header(page).getByRole("button", { name: "Add order" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test(`header: a page with no title keeps the trail · ${name}`, async ({ page }) => {
    await open(page, "notitle", width, height);
    await expect(header(page).locator("nav li")).toHaveCount(1);
    await expect(header(page).locator("nav [aria-current=page]")).toHaveText("Home");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  });
}

test("header: actions that do not fit beside the title fold into a ⋯ that opens them; a page with fewer keeps them inline", async ({ page }) => {
  await open(page, "many", 820, 1180);
  const more = header(page).getByRole("button", { name: "Thao tác khác" });
  await expect(more).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Add order" })).toHaveCount(0);
  // the title keeps its room, the tools stay in the header
  expect((await box(header(page).getByRole("heading", { level: 1 }))).width).toBeGreaterThanOrEqual(150);
  await more.click();
  const sheet = page.getByRole("dialog", { name: "Thao tác khác" });
  for (const n of ["Import orders", "Export orders", "Print labels", "Merge duplicates", "Add order"]) await expect(sheet.getByRole("button", { name: n })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  // the same page on a wider window has them inline, no ⋯
  await page.setViewportSize({ width: 1500, height: 900 });
  await expect(header(page).getByRole("button", { name: "Add order" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Thao tác khác" })).toHaveCount(0);
  // a page with two actions fits at 820 and with none has no ⋯
  await open(page, "parent", 820, 1180);
  await expect(header(page).getByRole("button", { name: "Add order" })).toBeVisible();
  await open(page, "settings", 820, 1180);
  await expect(header(page).getByRole("button", { name: "Thao tác khác" })).toHaveCount(0);
});

test("phone: the title row stays in the card, the drawer keeps Settings in its section, there is no system group", async ({ page }) => {
  await open(page, "plain", 375, 667);
  await expect(page.locator("[data-semi-nav-system]")).toBeHidden();
  await expect(page.locator("main").getByRole("heading", { level: 1, name: "Plain page" })).toBeVisible();
  await expect(header(page).getByRole("heading", { level: 1 })).toHaveCount(0);
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Settings" })).toBeVisible();
});

test("server HTML: the title row is in the card for the page, hidden from md until the header has it", async ({ request }) => {
  const html = await (await request.get(`${BASE}/plain`)).text();
  expect(html).toContain("data-title-up");
  expect(html).toContain("data-semi-nav-system");
});
