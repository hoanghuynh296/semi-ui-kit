// The shell on a wide layout (A3, A7, B1, B4, E5, E6, E8, E9): the page's title, parents and actions in the route header (the card has
// no title row; a page with a parent: the parents are an overline in the header and the large title is in the content),
// the trail's levels (E8), and what is app-wide (the account, Settings and the other system items, the assistant, the search, the
// product's tools, 5 slots at most) in a strip at the bottom of the nav; the main action is a tile and a label. Any empty area of the nav toggles it. Fixture: tests/prerender-app/app/(header),
// any product's shape: a main nav longer than the window, a system item, a page with a parent, with none, with no title, with a long title.
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}/hdr`;
const WIDE = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
];
// E9: from md up, a touch tablet's sizes and a mouse desktop's
const E9 = [...WIDE, { name: "desktop wide", width: 1440, height: 900 }];
/** Text of the header that a box around it cuts (a line never leaves the box that clips it, C-182): WebKit cuts both axes even for `overflow-x-clip`. */
const cut = (p: Page) =>
  p.evaluate(() => {
    const header = document.querySelector("header[data-semi=RouteHeader]")!;
    const out: string[] = [];
    for (const el of header.querySelectorAll<HTMLElement>("h1, [data-route-parent] .truncate, [data-bar-title] > .truncate")) {
      const r = el.getBoundingClientRect();
      for (let a = el.parentElement; a && a !== header.parentElement; a = a.parentElement) {
        const c = getComputedStyle(a);
        const box = a.getBoundingClientRect();
        if ((c.overflowX !== "visible" || c.overflowY !== "visible" || a === header) && (r.top < box.top - 0.1 || r.bottom > box.bottom + 0.1)) out.push(`${el.textContent}: ${r.top}-${r.bottom} in ${box.top}-${box.bottom}`);
      }
    }
    return out;
  });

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
  test(`nav: Settings is an icon button in the strip, right after the avatar; there is no system group · ${name}`, async ({ page }) => {
    await open(page, "plain", width, 600);
    const aside = page.locator("[data-semi-nav-panel]");
    await expect(page.locator("[data-semi-nav-system]")).toHaveCount(0);
    // not in the scrolling main list: the list holds the main items only
    const list = aside.locator(":scope > div.overflow-y-auto");
    await expect(list.getByRole("link", { name: "Settings" })).toHaveCount(0);
    await expect(aside.locator("nav[aria-label=Account]")).toHaveCount(0);
    const s = strip(page);
    const settings = s.getByRole("link", { name: "Settings" });
    await expect(settings).toBeVisible();
    // right after the avatar, before the assistant: along the column in the rail, along the row in the expanded nav
    const [av, st, as] = [await box(s.getByRole("button", { name: ACCOUNT })), await box(settings), await box(s.getByRole("button", { name: "Assistant" }))];
    if (width < 1280) {
      expect(st.y).toBeGreaterThan(av.y + av.height - 1);
      expect(as.y).toBeGreaterThan(st.y + st.height - 1);
    } else {
      expect(st.x).toBeGreaterThan(av.x + av.width - 1);
      expect(as.x).toBeGreaterThan(st.x + st.width - 1);
    }
    // an icon button of the control size, with its label as its tooltip
    expect(Math.round(st.width)).toBe(Math.round((await box(list.getByRole("link", { name: "Filler 1", exact: true }))).height)); // the control size
    await settings.hover();
    await expect(page.getByRole("tooltip")).toContainText("Settings");
    // the main list overflows this window and scrolls; the strip does not move
    expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(40);
    const before = await box(s);
    await list.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const after = await box(s);
    expect(after.y).toBe(before.y);
    expect(after.y + after.height).toBeLessThanOrEqual(600);
    expect(await aside.getByRole("link", { name: "Filler 14" }).evaluate((el) => !!el.closest("[data-semi-nav-tools]"))).toBe(false);
    void height;
  });

  test(`nav: the system item is a normal item, active on its page, with a dot · ${name}`, async ({ page }) => {
    await open(page, "settings", width, height);
    const link = strip(page).getByRole("link", { name: /^Settings/ });
    await expect(link).toHaveAttribute("aria-current", "page");
    // the active fill is the nav's selected one; the same item on another page has none
    const fill = (l: typeof link) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
    const on = await fill(link);
    await expect(link.locator('[data-nav-mark="dot"]')).toHaveCount(1);
    // the page is the one the item opens: its title is the page's one heading
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    // keyboard: Tab reaches it, Enter follows it
    await page.goto(`${BASE}/plain`);
    const off = await fill(strip(page).getByRole("link", { name: /^Settings/ }));
    expect(off).not.toBe(on);
    await strip(page).getByRole("link", { name: /^Settings/ }).focus();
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

  test(`header: a page with a parent: the page's actions at the right end of the header's row, nothing app-wide · ${name}`, async ({ page }) => {
    await open(page, "parent", width, height);
    const parent = header(page).locator("[data-route-parent] li");
    await expect(parent).toHaveText("Orders");
    // the page's actions: the right end of the header's row; the search, the assistant, the account and the tools are not here (B1)
    const add = header(page).getByRole("button", { name: "Add order" });
    const exp = header(page).getByRole("button", { name: "Export" });
    const [a, e, hd] = [await box(add), await box(exp), await box(header(page))];
    expect(e.x).toBeLessThan(a.x);
    expect(a.x + a.width).toBeGreaterThanOrEqual(width - 24);
    for (const b of [a, e, await box(parent)]) expect(Math.abs(b.y + b.height / 2 - (hd.y + hd.height / 2))).toBeLessThanOrEqual(4);
    for (const n of ["Search", "Assistant", "Notifications 3", /^Tài khoản/]) await expect(header(page).getByRole("button", { name: n })).toHaveCount(0);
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

for (const { name, width, height } of E9) {
  test(`E9: a page with a parent has the parent as a small uppercase link in the header and its large title in the content, one h1 · ${name}`, async ({ page }) => {
    await open(page, "parent", width, height);
    const parent = header(page).locator("[data-route-parent] a");
    await expect(parent).toHaveCount(1);
    await expect(parent).toHaveText("Orders");
    await expect(parent).toHaveAttribute("href", "/hdr/parent");
    const style = await parent.evaluate((el) => {
      const c = getComputedStyle(el);
      return { transform: c.textTransform, size: parseFloat(c.fontSize), color: c.color };
    });
    expect(style.transform).toBe("uppercase");
    expect(style.size).toBeLessThanOrEqual(13);
    // the title: in the content, large, the page's one heading; the header has no h1 of its own
    await expect(header(page).locator("h1")).toHaveCount(0);
    const h1 = page.locator("main").getByRole("heading", { level: 1, name: "Open orders" });
    await expect(h1).toBeVisible();
    expect(parseFloat(await h1.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(30);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    // the copy in the header is there for the scroll, out of the accessibility tree and not drawn at rest
    await expect(header(page).locator("[data-bar-title]")).toHaveAttribute("aria-hidden", "true");
    await expect(header(page).locator("[data-bar-title]")).toHaveCSS("opacity", "0");
    // the page's actions stay in the header's right end, none beside the content's title
    await expect(header(page).getByRole("button", { name: "Add order" })).toBeVisible();
    await expect(page.locator("main").getByRole("button", { name: "Add order" })).toHaveCount(0);
    const [hd, p, t] = [await box(header(page)), await box(parent), await box(h1)];
    expect(hd.height).toBeLessThanOrEqual(60);
    expect(Math.abs(p.y + p.height / 2 - (hd.y + hd.height / 2))).toBeLessThanOrEqual(4);
    expect(t.y).toBeGreaterThanOrEqual(hd.y + hd.height);
  });

  test(`E9: the title scrolls under the header, the header takes it (18px) with the parent above it, nothing cut, and gives it back · ${name}`, async ({ page }) => {
    await open(page, "order", width, height);
    const parent = header(page).locator("[data-route-parent] a");
    await expect(parent).toHaveText("Orders");
    const copy = header(page).locator("[data-bar-title]");
    const scroll = (y: number) =>
      page.evaluate(async (top) => {
        (document.querySelector("main[data-shell-card]") ?? document.scrollingElement!).scrollTop = top;
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      }, y);
    const settle = () => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));
    const rest = await box(parent);
    await expect(copy).toHaveCSS("opacity", "0");
    await scroll(600);
    await expect(header(page)).toHaveAttribute("data-large-title", "bar");
    await settle();
    await expect(copy).toHaveCSS("opacity", "1");
    await expect(copy).toHaveText("Order DH-1042");
    expect(parseFloat(await copy.evaluate((el) => getComputedStyle(el).fontSize))).toBe(18);
    // two lines inside the header: the parent over the title, 6px or more above and below the pair, nothing cut
    const [hd, p, c] = [await box(header(page)), await box(header(page).locator("[data-route-parent] .truncate")), await box(copy.locator(".truncate"))];
    expect(hd.height).toBe(width >= 1024 ? 60 : 56);
    // the text elements carry 0.12em of room for stacked marks above and below their lines (semi-marks)
    expect(p.y - hd.y).toBeGreaterThanOrEqual(6);
    expect(hd.y + hd.height - (c.y + c.height)).toBeGreaterThanOrEqual(6 - 0.12 * 18);
    expect(p.y + p.height).toBeLessThanOrEqual(c.y + c.height / 4);
    expect(await cut(page)).toEqual([]);
    expect(p.y).toBeLessThan(rest.y);
    // still exactly one heading, the content's; the link still works
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(parent).toHaveAttribute("href", "/hdr/parent");
    await scroll(0);
    await expect(header(page)).toHaveAttribute("data-large-title", "rest");
    await settle();
    await expect(copy).toHaveCSS("opacity", "0");
    expect(Math.abs((await box(parent)).y - rest.y)).toBeLessThanOrEqual(1);
  });

  test(`E9: a long parent and a long title with a state mark keep to their lines, clear of the actions, nothing cut · ${name}`, async ({ page }) => {
    await open(page, "state", width, height);
    const parent = header(page).locator("[data-route-parent] .truncate");
    await expect(page.locator("main h1")).toBeVisible();
    await page.evaluate(() => (document.querySelector("main[data-shell-card]") ?? document.scrollingElement!).scrollTo(0, 600));
    await expect(header(page)).toHaveAttribute("data-large-title", "bar");
    const copy = header(page).locator("[data-bar-title] > .truncate");
    // texts longer than any of these widths, written over the fixture's
    await parent.evaluate((el) => (el.textContent = "ĐẶT HÀNG ỦY QUYỀN VÀ PHÂN PHỐI KHU VỰC PHÍA NAM ".repeat(5)));
    await copy.evaluate((el) => (el.textContent = "Ổ cứng Ấn Độ đặt hàng ủy quyền cho đại lý phía Nam ".repeat(5)));
    for (const l of [parent, copy]) expect(await l.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === "ellipsis")).toBe(true);
    const [right, mark, p, c] = [await box(header(page).locator("[data-route-slot=right]")), await box(header(page).locator("[data-bar-title] [data-record-state]")), await box(parent), await box(copy)];
    for (const r of [mark, p, c]) expect(r.x + r.width).toBeLessThanOrEqual(right.x + 0.5);
    expect(await cut(page)).toEqual([]);
  });

  test(`E9: reduced motion draws the scrolled header with no transition · ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "order", width, height);
    const t = await header(page).locator("[data-route-parent-title] > *").evaluateAll((els) => els.map((el) => getComputedStyle(el).transitionDuration));
    for (const d of t) expect(d.split(",").every((x) => parseFloat(x) === 0)).toBe(true);
  });

  test(`E9: a page with no parent keeps its title in the header, none in the content · ${name}`, async ({ page }) => {
    await open(page, "plain", width, height);
    await expect(header(page).getByRole("heading", { level: 1, name: "Plain page" })).toBeVisible();
    await expect(page.locator("main h1")).toHaveCount(0);
    await expect(header(page).locator("[data-route-parent]")).toHaveCount(0);
  });
}

// round 114c, the owner's decision: a nav group's label (the "Account" section of the fixture) is a heading, not a page: no parent for E9
for (const { name, width, height } of WIDE) {
  test(`E9: a page under a nav group label alone keeps its title in the header; the label stays in the trail of a desktop · ${name}`, async ({ page }) => {
    await open(page, "settings", width, height);
    await expect(header(page).getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page.locator("main h1")).toHaveCount(0);
    await expect(header(page).locator("[data-route-parent]")).toHaveCount(0);
    if (width < 1280) return;
    const crumb = header(page).locator("nav li").first();
    await expect(crumb).toHaveText("Account");
    // a desktop's one line: the muted level, then the title beside it
    const [c, t] = [await box(crumb), await box(header(page).getByRole("heading", { level: 1 }))];
    expect(t.x).toBeGreaterThan(c.x + c.width - 1);
    expect(Math.abs(t.y + t.height / 2 - (c.y + c.height / 2))).toBeLessThanOrEqual(6);
    expect(await cut(page)).toEqual([]); // the h1 keeps its room for stacked marks
  });
}

for (const { name, width, height } of WIDE) {
  test(`E8: a record opened in the reader and the sub-item the page's SubNav shows are no levels of the trail · ${name}`, async ({ page }) => {
    await open(page, "mail", width, height);
    // nav: Mail > Inbox, SubNav: Inbox, title: Mail. The trail has nothing the title or the SubNav does not already say
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mail");
    await expect(header(page).locator("nav li")).toHaveCount(0);
    await expect(header(page).locator("[data-route-parent]")).toHaveCount(0);
    await page.goto(`${BASE}/mail?open=m-1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mail");
    await expect(header(page).locator("nav li")).toHaveCount(0);
    await expect(header(page).getByText("Order question 1")).toHaveCount(0);
    // a name that repeats ("Mail › Mail") is one level
    await expect.poll(async () => ((await header(page).innerText()).match(/Mail/g) ?? []).length).toBeLessThanOrEqual(1);
  });

  test(`E8: a real child route keeps its record crumb · ${name}`, async ({ page }) => {
    await open(page, "order", width, height);
    const levels = header(page).locator("nav li");
    // Orders as the overline, the record is the title
    await expect(levels.first()).toHaveText("Orders");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order DH-1042");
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

// ─── The strip at the bottom of the nav (B1, E5) ───────────────────────────────────────────────────────────────────────────
const strip = (p: Page) => p.locator("[data-semi-nav-tools]");
const aside = (p: Page) => p.locator("[data-semi-nav-panel]");
const ACCOUNT = /^Tài khoản/;
// the strip's 5 slots: the avatar, Settings (a link), the assistant, the search and the "more" menu (the tools are in it)
const STRIP_SLOTS = (s: ReturnType<typeof strip>) => [s.getByRole("button", { name: ACCOUNT }), s.getByRole("link", { name: "Settings" }), s.getByRole("button", { name: "Assistant" }), s.getByRole("button", { name: "Search" }), s.getByRole("button", { name: /^Thêm/ })];

for (const { name, width, height } of WIDE) {
  // the rail (a vertical column) below 1280, the expanded nav (a row) from it
  const rail = width < 1280;
  test(`strip: the avatar, Settings, the assistant, the search and the more menu are the 5 slots at the bottom of the nav, none in the header · ${name}`, async ({ page }) => {
    await open(page, "plain", width, height);
    const s = strip(page);
    await expect(s).toBeVisible();
    const slots = STRIP_SLOTS(s);
    const boxes = [];
    for (const l of slots) {
      await expect(l).toBeVisible();
      boxes.push(await box(l));
    }
    for (const n of [ACCOUNT, "Assistant", "Search"]) await expect(header(page).getByRole("button", { name: n })).toHaveCount(0);
    // the tools are not slots of their own: with more than 5 they are in the more menu
    for (const n of ["Notifications", "Help", "Apps"]) await expect(s.getByRole("button", { name: n })).toHaveCount(0);
    // in the order avatar, Settings, assistant, search, more: along the column in the rail, along the row in the expanded nav
    for (let i = 1; i < boxes.length; i++) {
      if (rail) {
        expect(boxes[i].y).toBeGreaterThan(boxes[i - 1].y + boxes[i - 1].height - 1);
        expect(Math.abs(boxes[i].x + boxes[i].width / 2 - (boxes[0].x + boxes[0].width / 2))).toBeLessThanOrEqual(1);
      } else {
        expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x + boxes[i - 1].width - 1);
        expect(Math.abs(boxes[i].y + boxes[i].height / 2 - (boxes[0].y + boxes[0].height / 2))).toBeLessThanOrEqual(1);
      }
    }
    // at the bottom of the nav, and it does not scroll with the list
    const [st, nav] = [await box(s), await box(aside(page))];
    expect(nav.y + nav.height - (st.y + st.height)).toBeLessThanOrEqual(20);
    const scroller = aside(page).locator(":scope > div.overflow-y-auto");
    await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    expect((await box(s)).y).toBe(st.y);
    // the bell's count is on the more button (3), and the menu lists the rest with labels, the bell with its count
    const more = s.getByRole("button", { name: "Thêm (3)" });
    const [b, badge] = [await box(more), await box(more.locator("span", { hasText: /^3$/ }))];
    expect(badge.x + badge.width).toBeGreaterThan(b.x + b.width - 6);
    expect(badge.y).toBeLessThan(b.y + 6);
    await more.click();
    const menu = page.getByRole("menu");
    for (const n of ["Notifications", "Help", "Apps", "Keyboard shortcuts"]) await expect(menu.getByRole("menuitem", { name: n })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();
  });

  test(`strip: the tooltip of a strip button is ${rail ? "on the right in the rail" : "above in the row"}, and the account menu opens ${rail ? "beside" : "above"} the strip · ${name}`, async ({ page }) => {
    await open(page, "plain", width, height);
    const s = strip(page);
    const settings = s.getByRole("link", { name: "Settings" });
    await settings.hover();
    const tip = page.getByRole("tooltip");
    await expect(tip).toContainText("Settings");
    const [t, sb] = [await box(tip), await box(settings)];
    if (rail) expect(t.x).toBeGreaterThanOrEqual(sb.x + sb.width);
    else expect(t.y + t.height).toBeLessThanOrEqual(sb.y + 1);
    await page.mouse.move(width / 2, 10);
    const avatar = s.getByRole("button", { name: ACCOUNT });
    await avatar.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const [m, a] = [await box(menu), await box(avatar)];
    expect(m.x).toBeGreaterThanOrEqual(0);
    expect(m.y).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width).toBeLessThanOrEqual(width);
    expect(m.y + m.height).toBeLessThanOrEqual(height);
    if (rail) expect(m.x).toBeGreaterThanOrEqual(a.x + a.width);
    else expect(m.y + m.height).toBeLessThanOrEqual(a.y + 1);
    await expect(menu.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(avatar).toBeFocused();
  });
}

test("strip: more than 5 slots: the 5th is the more menu with the rest; exactly 5 has none; no avatar is 5 tools", async ({ page }) => {
  // the default has the avatar, Settings, assistant, search, 3 tools and the product's menu: 4 slots and the more menu
  await open(page, "plain", 1280, 800);
  const s = strip(page);
  for (const l of STRIP_SLOTS(s)) await expect(l).toBeVisible();
  await expect(s.getByRole("button", { name: "Help" })).toHaveCount(0);
  // the strip's own buttons: Settings, the assistant, the more menu (the avatar and the search are the header's nodes)
  await expect(s.locator("[data-nav-tool]")).toHaveCount(3);
  await s.getByRole("button", { name: /^Thêm/ }).click();
  const menu = page.getByRole("menu");
  for (const n of ["Notifications", "Help", "Apps", "Keyboard shortcuts"]) await expect(menu.getByRole("menuitem", { name: n })).toBeVisible();
  await page.keyboard.press("Escape");
  // exactly 5 (avatar, Settings, assistant, search, the bell): no more menu
  await open(page, "lean", 1280, 800);
  for (const l of STRIP_SLOTS(s).slice(0, 4)) await expect(l).toBeVisible();
  await expect(s.getByRole("button", { name: "Notifications 3" })).toBeVisible();
  await expect(s.getByRole("button", { name: /^Thêm/ })).toHaveCount(0);
  // no avatar, no assistant, no search, Settings kept in its section: 5 tools fill the 5 slots
  await open(page, "bare", 1280, 800);
  for (let i = 1; i <= 5; i++) await expect(s.getByRole("button", { name: `Tool ${i}` })).toBeVisible();
  await expect(s.getByRole("button", { name: /^Thêm/ })).toHaveCount(0);
  await expect(s.getByRole("button", { name: ACCOUNT })).toHaveCount(0);
  await expect(aside(page).getByRole("link", { name: "Settings" })).toBeVisible();
});

test("strip: a nav too short for 5 slots trims the tail into the ⋯ by measuring and brings it back when there is room", async ({ page }) => {
  await open(page, "plain", 820, 1180);
  const s = strip(page);
  for (const l of STRIP_SLOTS(s)) await expect(l).toBeVisible();
  await page.setViewportSize({ width: 820, height: 420 });
  await expect(s.getByRole("button", { name: ACCOUNT })).toBeVisible();
  await expect(s.getByRole("button", { name: "Search" })).toBeVisible();
  await expect(s.getByRole("button", { name: "Assistant" })).toHaveCount(0);
  const st = await box(s);
  expect(st.y + st.height).toBeLessThanOrEqual(420);
  const more = s.getByRole("button", { name: /^Thêm/ });
  await more.click();
  await expect(page.getByRole("menu").getByRole("menuitem", { name: "Assistant" })).toBeVisible();
  const mb = await box(page.getByRole("menu"));
  expect(mb.x).toBeGreaterThanOrEqual((await box(more)).x + 34);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(s.getByRole("button", { name: "Assistant" })).toBeVisible();
});

// ─── The main action (E6): a tile and a plain label ──────────────────────────────────────────────────────────────────
for (const { name, width, height } of WIDE) {
  const rail = width < 1280;
  test(`nav: the main action is a control-size tile with a plain label after it${rail ? ", the tile alone in the rail with a tooltip" : ""} · ${name}`, async ({ page }) => {
    await open(page, "plain", width, height);
    const action = aside(page).getByRole("link", { name: "Create" });
    await expect(action).toBeVisible();
    const tile = action.locator(":scope > span").first();
    const tb = await box(tile);
    const control = Math.round((await box(aside(page).getByRole("link", { name: "Filler 1", exact: true }))).height); // the control size token
    expect(Math.round(tb.width)).toBe(control);
    expect(Math.round(tb.height)).toBe(control);
    const css = (l: typeof tile, k: string) => l.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), k);
    // the tile has the fill; the row is not a filled button
    expect(await css(tile, "background-color")).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(await css(action, "background-color")).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(await css(tile, "border-radius")).toBe(await css(aside(page).getByRole("link", { name: "Home" }), "border-radius"));
    const label = action.locator(":scope > span").nth(1);
    if (rail) {
      // the rail: the label is read, not seen; the row is the tile; the tooltip names it
      expect((await box(label)).width).toBeLessThanOrEqual(1);
      expect(Math.round((await box(action)).width)).toBeLessThanOrEqual(34);
      await action.hover();
      await expect(page.getByRole("tooltip")).toHaveText("Create");
    } else {
      await expect(label).toHaveText("Create");
      // the label is plain text-strong text to the right of the tile, centred on it, not on the fill
      const lb = await box(label);
      expect(lb.x).toBeGreaterThanOrEqual(tb.x + tb.width);
      expect(Math.abs(lb.y + lb.height / 2 - (tb.y + tb.height / 2))).toBeLessThanOrEqual(1.5);
      // text-strong, like the product name (a colour transition may still run just after load)
      await expect.poll(async () => (await css(label, "color")) === (await css(aside(page).getByText("Header", { exact: true }), "color"))).toBe(true);
      expect(await css(label, "color")).not.toBe(await css(aside(page).getByRole("link", { name: "Filler 1", exact: true }), "color")); // not the muted item
      expect(await css(label, "color")).not.toBe(await css(tile, "color"));
    }
    // the hit area: the row is at least a control tall, a keyboard focus ring is drawn, a press shrinks it
    expect((await box(action)).height).toBeGreaterThanOrEqual(32);
    await page.keyboard.press("Tab");
    await action.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(action).toBeFocused();
    expect(parseFloat(await css(action, "outline-width"))).toBeGreaterThanOrEqual(2);
    const c = await box(action);
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await expect.poll(() => css(action, "scale")).not.toBe("none");
    await page.mouse.up();
  });
}

test("nav: the brand fill of the main action is on the tile, not the row; the default is the neutral main-button fill", async ({ page }) => {
  await open(page, "plain", 1280, 800);
  const tile = (p: Page) => aside(p).getByRole("link", { name: "Create" }).locator(":scope > span").first();
  const fill = (p: Page) => tile(p).evaluate((el) => getComputedStyle(el).backgroundColor);
  const neutral = await fill(page);
  await open(page, "brand", 1280, 800);
  expect(await fill(page)).not.toBe(neutral);
  expect(await aside(page).getByRole("link", { name: "Create" }).evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
});

test("strip: one instance of the search and the account across a phone, the rail and the expanded nav", async ({ page }) => {
  await open(page, "plain", 1280, 800);
  for (const [w, h, where] of [[375, 667, "header"], [820, 1180, "strip"], [1280, 800, "strip"], [375, 667, "header"]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await expect(page.getByRole("button", { name: "Search" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: ACCOUNT })).toHaveCount(1);
    const home = where === "header" ? header(page) : strip(page);
    await expect(home.getByRole("button", { name: "Search" })).toBeVisible();
    await expect(home.getByRole("button", { name: ACCOUNT })).toBeVisible();
  }
});

// ─── Any empty area of the nav toggles it (B4) ──────────────────────────────────────────────────────────────────────
const NAV_KEY = (p: Page) => p.evaluate(() => localStorage.getItem("semi-nav"));
const navWidth = async (p: Page) => (await box(aside(p))).width;
/** A point in the nav's scrolling list below its last item. */
const empty = (p: Page) => aside(p).locator(":scope > div.overflow-y-auto");

test("nav: a click on an empty area collapses and expands it, from lg up; what is interactive does nothing extra; the nav is still a plain landmark", async ({ page }) => {
  await open(page, "plain", 1280, 1100);
  expect(await navWidth(page)).toBe(224);
  const list = empty(page);
  const tap = async (x: number) => list.click({ position: { x, y: (await box(list)).height - 20 } });
  await tap(100);
  await expect.poll(() => navWidth(page)).toBe(72);
  expect(await NAV_KEY(page)).toBe("rail");
  // the rail's empty area expands it again
  await tap(20);
  await expect.poll(() => navWidth(page)).toBe(224);
  expect(await NAV_KEY(page)).toBe("full");
  // an item, a tool, the ⋯ menu and its items do nothing extra
  await aside(page).getByRole("link", { name: "Filler 2" }).click();
  await expect(page).toHaveURL(/f=1/);
  await strip(page).getByRole("button", { name: "Assistant" }).click();
  await strip(page).getByRole("button", { name: /^Thêm/ }).click();
  await page.getByRole("menu").getByRole("menuitem", { name: "Keyboard shortcuts" }).click();
  await page.waitForTimeout(300);
  expect(await navWidth(page)).toBe(224);
  // a landmark: no role, no tab stop, no aria-expanded of its own
  const nav = aside(page);
  for (const a of ["role", "tabindex", "aria-expanded", "aria-controls"]) await expect(nav).not.toHaveAttribute(a, /.*/);
  // the two buttons are still there for the keyboard
  const collapse = nav.getByRole("button", { name: "Thu gọn menu" });
  await collapse.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => navWidth(page)).toBe(72);
  await expect(nav.getByRole("button", { name: "Mở rộng menu" })).toHaveAttribute("aria-expanded", "false");
});

test("nav: a double tap on an empty area toggles once", async ({ page }) => {
  await open(page, "plain", 1280, 1100);
  const list = empty(page);
  await list.dblclick({ position: { x: 40, y: (await box(list)).height - 20 } });
  await expect.poll(() => navWidth(page)).toBe(72);
  await page.waitForTimeout(500);
  expect(await navWidth(page)).toBe(72);
  expect(await NAV_KEY(page)).toBe("rail");
});

test("nav: at lg the same click expands the rail and pushes the content", async ({ page }) => {
  await open(page, "plain", 1180, 1180);
  expect(await navWidth(page)).toBe(72);
  const before = await box(page.locator("main"));
  const list = empty(page);
  await list.click({ position: { x: 20, y: (await box(list)).height - 20 } });
  await expect.poll(() => navWidth(page)).toBe(224);
  expect((await box(page.locator("main"))).x).toBeGreaterThan(before.x + 100);
  expect(await NAV_KEY(page)).toBe("full");
});

test("nav: at md an empty area opens the nav as a layer with a scrim; the page does not move; a tap outside, Escape or a link closes it", async ({ page }) => {
  await open(page, "plain", 820, 1180);
  const main = await box(page.locator("main"));
  const list = empty(page);
  await list.click({ position: { x: 20, y: (await box(list)).height - 20 } });
  const scrim = page.locator("[data-semi-nav-scrim]");
  await expect(scrim).toBeVisible();
  await expect.poll(() => navWidth(page)).toBe(224);
  await expect(aside(page).getByRole("link", { name: "Home" })).toBeVisible();
  expect(await box(page.locator("main"))).toEqual(main);
  // it is a temporary layer: nothing stored, over the page
  expect(await NAV_KEY(page)).toBeNull();
  const over = await aside(page).evaluate((el) => document.elementFromPoint(el.getBoundingClientRect().right - 8, 300)?.closest("[data-semi-nav-panel]") !== null);
  expect(over).toBe(true);
  await page.mouse.click(600, 600);
  await expect(scrim).toHaveCount(0);
  await expect.poll(() => navWidth(page)).toBe(72);
  expect(await box(page.locator("main"))).toEqual(main);
  // the logo tile expands it by the button; Escape closes
  await aside(page).getByRole("button", { name: "Mở rộng menu" }).click();
  await expect(scrim).toBeVisible();
  await expect(aside(page).getByRole("button", { name: "Thu gọn menu" })).toHaveAttribute("aria-expanded", "true");
  // an Escape that belongs to an IME composition keeps it open
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 229, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(150);
  await expect(scrim).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(scrim).toHaveCount(0);
  // a navigation closes it
  await aside(page).getByRole("button", { name: "Mở rộng menu" }).click();
  await aside(page).getByRole("link", { name: "Orders", exact: true }).click();
  await expect(page).toHaveURL(/\/hdr\/parent/);
  await expect(scrim).toHaveCount(0);
  await expect.poll(() => navWidth(page)).toBe(72);
});

test("phone: the title row stays in the card, the drawer keeps Settings in its section, there is no strip", async ({ page }) => {
  await open(page, "plain", 375, 667);
  await expect(strip(page).getByRole("link", { name: "Settings" })).toBeHidden();
  await expect(page.locator("main").getByRole("heading", { level: 1, name: "Plain page" })).toBeVisible();
  await expect(header(page).getByRole("heading", { level: 1 })).toHaveCount(0);
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Settings" })).toBeVisible();
});

test("phone: the nav's strip is not there; a drawer phone keeps the search and the account in its header bar", async ({ page }) => {
  await open(page, "plain", 375, 667);
  await expect(strip(page)).toBeHidden();
  await expect(header(page).getByRole("button", { name: "Search" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: ACCOUNT })).toBeVisible();
});

test("server HTML: the title row is in the card for the page, hidden from md until the header has it", async ({ request }) => {
  const html = await (await request.get(`${BASE}/plain`)).text();
  expect(html).toContain("data-title-up");
  expect(html).toContain("data-semi-nav-tools");
  expect(html).not.toContain("data-semi-nav-system");
});
