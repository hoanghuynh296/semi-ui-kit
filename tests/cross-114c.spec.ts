// Round 114c, the five parts together (E1 / E3 / E5 / E7 / E8 / E9): one page with a parent (ORDERS above its large title on a tablet),
// a SubNav with no room beside its list + reader (its dropdown trigger in the route header), the page's search (at the top of the
// list's panel, round 114d F1; in the header with `?search=header`, `place="header"`) and two page actions, in the nav's shell with
// its 5-slot strip. Fixture: tests/prerender-app/app/(header)/hdr/combo.
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}/hdr`;
const SIZES = [
  { name: "tablet portrait", width: 820, height: 1180 },
  { name: "tablet landscape", width: 1180, height: 820 },
  { name: "desktop", width: 1280, height: 800 },
];
const FRAME = "[data-route-search] [data-field-frame]";

async function open(page: Page, path: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/${path}`);
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
type R = { x: number; y: number; w: number; h: number; right: number; bottom: number };
const rect = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  }, sel) as Promise<R | null>;
const apart = (a: R, b: R) => a.right <= b.x + 0.5 || b.right <= a.x + 0.5 || a.bottom <= b.y + 0.5 || b.bottom <= a.y + 0.5;

/** The header's search holding a query is its 160px field (an icon without one, round 114d F1). */
async function query(page: Page, path: string, width: number, height: number) {
  await open(page, `${path}?search=header`, width, height);
  await page.locator("[data-route-search] button").click();
  await page.locator(`${FRAME} input`).fill("Return");
  await page.locator(`${FRAME} input`).blur();
  await expect.poll(async () => Math.round((await rect(page, FRAME))?.w ?? 0)).toBe(160);
}

for (const s of SIZES) {
  test(`header: the parent line, the SubNav trigger and the page's actions overlap nothing, the search is the list panel's · ${s.name}`, async ({ page }) => {
    await open(page, "combo", s.width, s.height);
    const head = (await rect(page, "[data-route-header]"))!;
    // F1: a list beside a reader has its search in its own panel, none in the header
    await expect(page.locator("[data-list-panel] [data-sticky-bar] [data-field-frame]")).toBeVisible();
    await expect(page.locator("[data-route-search] *")).toHaveCount(0);
    // E9: the parent is an overline link in the header, the large title is the page's h1 in the content, desktop included; a fixed
    // page's title never scrolls away, so the header keeps the parent alone
    await expect(page.locator("[data-route-parent-link]")).toContainText("Orders");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); // the header's copy is aria-hidden
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Returns");
    await expect(page.locator("main h1:visible")).toHaveText("Returns");
    await expect(page.locator("[data-route-parent-title]")).toHaveAttribute("data-title-state", "rest");
    // E7: where the card has no room its trigger is in the header and opens a menu (a dropdown), not a drawer
    const trigger = page.locator("[data-route-subnav] button");
    const card = page.locator("[data-page-subnav]");
    if (await trigger.count()) {
      await expect(card).toBeHidden();
      await trigger.click();
      await expect(page.getByRole("menu", { name: /Status/ })).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    }
    // what is drawn in the header: the parent, the title's holder, the trigger, the actions (or ⋯); none over another
    const parts = [
      ["parent", "[data-route-parent]"],
      ["title", "[data-route-title]"],
      ["trigger", "[data-route-subnav]"],
      ["actions", "[data-route-page-actions]"],
      ["more", "[data-route-slot=right] button[aria-label='Thao tác khác']"],
    ] as const;
    const found: [string, R][] = [];
    for (const [n, sel] of parts) {
      const r = await rect(page, sel);
      if (r) found.push([n, r]);
    }
    expect(found.length).toBeGreaterThanOrEqual(2);
    for (const [n, r] of found) {
      expect(r.x, n).toBeGreaterThanOrEqual(head.x - 1);
      expect(r.right, n).toBeLessThanOrEqual(head.right + 1);
      expect(r.y, n).toBeGreaterThanOrEqual(head.y - 1);
      expect(r.bottom, n).toBeLessThanOrEqual(head.bottom + 1);
    }
    for (let i = 0; i < found.length; i++)
      for (let j = i + 1; j < found.length; j++) {
        // the title's holder contains the parent line (two lines in one holder): that pair is one block
        if (found[i][0] === "parent" && found[j][0] === "title") continue;
        expect(apart(found[i][1], found[j][1]), `${found[i][0]} / ${found[j][0]}`).toBe(true);
      }
    expect(await page.evaluate(() => { const h = document.querySelector("[data-route-header]")!; return h.scrollWidth <= h.clientWidth + 1; })).toBe(true);
  });
}

// the fold order (useNarrow): as the header gets narrower the page's actions go into ⋯ first, and only then the search becomes an icon
test("the fold order: the actions go into ⋯ before the search becomes an icon, and the search never shrinks first", async ({ page }) => {
  await query(page, "combo", 1180, 820);
  const log: { w: number; inline: boolean; more: boolean; icon: boolean; search: number }[] = [];
  for (let w = 1180; w >= 768; w -= 16) {
    await page.setViewportSize({ width: w, height: 820 });
    await page.waitForTimeout(120);
    const inline = (await rect(page, "[data-route-page-actions]")) !== null;
    const more = (await rect(page, "[data-route-slot=right] button[aria-label='Thao tác khác']")) !== null;
    const frame = await rect(page, FRAME);
    log.push({ w, inline, more, icon: frame === null, search: frame ? Math.round(frame.w) : 0 });
  }
  const text = JSON.stringify(log);
  for (const l of log) {
    // while the search is an icon the actions are folded; while the actions are inline the search is the 160px field
    if (l.icon) expect(l.inline, text).toBe(false);
    if (l.inline) expect(l.search, text).toBe(160);
    // a field is 160px (never narrower: it folds or becomes an icon instead)
    if (l.search) expect(l.search, text).toBe(160);
  }
  // the sweep passes through the stages in order: inline, then folded, then (if at all) the icon
  const stage = (l: (typeof log)[number]) => (l.icon ? 2 : l.inline ? 0 : 1);
  for (let i = 1; i < log.length; i++) expect(stage(log[i]), text).toBeGreaterThanOrEqual(stage(log[i - 1]));
});

// E5 in every width of the nav: the avatar, Settings and the rest are at most 5 slots (the 5th the more menu), in the rail, the expanded nav
// and the md layer
test("the strip has 5 slots in the rail, in the md layer and in the expanded nav", async ({ page }) => {
  const strip = page.locator("[data-semi-nav-tools]");
  // the avatar, Settings, the assistant, the search and the more menu (the bell, Help and Apps are in it)
  const slots = async () => {
    const all = [strip.getByRole("button", { name: /^Tài khoản/ }), strip.getByRole("link", { name: "Settings" }), strip.getByRole("button", { name: "Assistant" }), strip.getByRole("button", { name: "Search" }), strip.getByRole("button", { name: /^Thêm/ })];
    let n = 0;
    for (const l of all) if (await l.isVisible()) n++;
    await expect(strip.getByRole("button", { name: "Notifications" })).toHaveCount(0);
    return n;
  };
  await open(page, "combo", 820, 1180);
  const rail = await slots();
  await page.locator("[data-semi-nav-panel]").getByRole("button", { name: "Mở rộng menu" }).click();
  await expect(page.locator("[data-semi-nav-scrim]")).toBeVisible();
  const layer = await slots();
  await page.keyboard.press("Escape");
  await open(page, "combo", 1280, 800);
  const expanded = await slots();
  expect([rail, layer, expanded]).toEqual([5, 5, 5]);
});

// E1 + the nav: the SubNav card and the nav toggle on an empty area with the one guard (emptyTap.ts): an item or a menu does neither
test("an empty area toggles the SubNav card and the nav, each by itself; an item toggles neither", async ({ page }) => {
  await open(page, "combo", 1440, 1100);
  const card = page.locator("[data-page-subnav]");
  const layout = page.locator("[data-page-layout=two-column]");
  const navW = async () => Math.round((await rect(page, "[data-semi-nav-panel]"))!.w);
  await expect(card).toBeVisible();
  const n0 = await navW();
  const b = (await rect(page, "[data-page-subnav]"))!;
  await page.getByRole("button", { name: "Closed" }).click();
  await expect(layout).not.toHaveAttribute("data-subnav-rail", "");
  await page.mouse.click(b.x + b.w / 2, b.bottom - 8);
  await expect(layout).toHaveAttribute("data-subnav-rail", "");
  expect(await navW()).toBe(n0);
  // the nav: an item does nothing extra, an empty area of it toggles it and leaves the SubNav as it is
  const list = page.locator("[data-semi-nav-panel] > div.overflow-y-auto");
  await list.click({ position: { x: 20, y: (await list.boundingBox())!.height - 20 } });
  await expect.poll(navW).not.toBe(n0);
  await expect(layout).toHaveAttribute("data-subnav-rail", "");
});

// the last stage of the fold: a header too narrow for the title beside the trigger and a 160px field: ⋯ for the actions (first), then the
// search is an icon button (320px open on focus, over what is to its left); the trigger, the title and the parent line stay clear
test("a narrow header with the parent line and the trigger: actions in ⋯, the search an icon, nothing over anything", async ({ page }) => {
  await query(page, "combo", 820, 1180);
  const widths = [560, 500, 440, 380];
  const seen: string[] = [];
  for (const w of widths) {
    await page.addStyleTag({ content: `[data-route-header]{max-width:${w}px !important}` });
    await page.waitForTimeout(150);
    const inline = (await rect(page, "[data-route-page-actions]")) !== null;
    const frame = await rect(page, FRAME);
    seen.push(`${w}:${inline ? "inline" : "more"}/${frame ? "field" : "icon"}`);
    if (!frame) expect(inline, seen.join(" ")).toBe(false);
    const parts: [string, R | null][] = [
      ["title", await rect(page, "[data-route-title]")],
      ["trigger", await rect(page, "[data-route-subnav]")],
      ["more", await rect(page, "[data-route-slot=right] button[aria-label='Thao tác khác']")],
      ["search", await rect(page, "[data-route-search]")],
    ];
    const here = parts.filter((p): p is [string, R] => p[1] !== null);
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) expect(apart(here[i][1], here[j][1]), `${w}: ${here[i][0]} / ${here[j][0]} (${seen.join(" ")})`).toBe(true);
  }
  // the end of the sweep is the icon
  expect(seen[seen.length - 1], seen.join(" ")).toMatch(/icon$/);
  await page.locator("[data-route-search] button").click();
  await expect(page.locator(`${FRAME} input`)).toBeFocused();
  await expect.poll(async () => Math.round((await rect(page, FRAME))!.w)).toBe(320);
  await page.keyboard.press("Escape"); // clears
  await page.keyboard.press("Escape"); // closes
  await expect(page.locator(FRAME)).toHaveCount(0);
});

// E4 on the nav's own controls (the sweep of AppShell): the main action row presses to 0.99 in the expanded nav, its tile alone to the icon
// press in the rail; the logo and the strip's buttons are icon-only in the rail
test("the main action and the rail's controls press by their size", async ({ page }) => {
  // Held until the press has settled: the scale is a transition, and a loaded runner starts it late (reading it at once says 1)
  const pressed = async (name: string | RegExp, role: "link" | "button", want: string) => {
    const el = page.locator("[data-semi-nav-panel]").getByRole(role, { name }).first();
    const b = (await el.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    try {
      await expect.poll(() => el.evaluate((e) => getComputedStyle(e).scale), { timeout: 5000 }).toBe(want);
    } finally {
      await page.mouse.up();
      await page.mouse.move(0, 0);
    }
  };
  await open(page, "combo", 1280, 800);
  await pressed("Create", "link", "0.99");
  await open(page, "combo", 820, 1180);
  await pressed("Create", "link", "0.95");
  await pressed("Settings", "link", "0.95");
});

// The md nav layer by keyboard: focus goes in on open and back to the expand button on close, the page behind is inert, and an
// Escape that a dialog on top owns does not close the layer
test("the md nav layer: focus in and back, the page inert, Escape ignores a dialog on top", async ({ page }) => {
  await open(page, "combo", 820, 1180);
  const panel = page.locator("[data-semi-nav-panel]");
  const expand = panel.getByRole("button", { name: "Mở rộng menu" });
  await expand.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-semi-nav-scrim]")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Thu gọn menu" })).toBeFocused();
  await expect(page.locator("[data-shell-column]")).toHaveAttribute("inert", "");
  await page.evaluate(() => {
    const d = document.createElement("div");
    d.setAttribute("aria-modal", "true");
    d.id = "fake-dialog";
    document.body.append(d);
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-semi-nav-scrim]")).toBeVisible();
  await page.evaluate(() => document.getElementById("fake-dialog")?.remove());
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-semi-nav-scrim]")).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Mở rộng menu" })).toBeFocused();
  await expect(page.locator("[data-shell-column]")).not.toHaveAttribute("inert", "");
});

// A REAL Modal over the md nav layer: the page column stays inert, the Modal is usable, Escape closes the Modal first, the layer stays
test("the md nav layer: a real Modal over it works, Escape closes the Modal first", async ({ page }) => {
  await open(page, "combo?modal=1", 820, 1180);
  // the dialog opens from a page action, which the nav layer makes inert: open it first, then the layer
  await page.getByRole("button", { name: "Open dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Test dialog" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const panel = page.locator("[data-semi-nav-panel]");
  await panel.getByRole("button", { name: "Mở rộng menu" }).click();
  await expect(page.locator("[data-semi-nav-scrim]")).toBeVisible();
  await expect(page.locator("[data-shell-column]")).toHaveAttribute("inert", "");
  // a Modal opened while the layer is up (from script: the page column is inert for the pointer)
  await page.evaluate(() => (Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Open dialog") as HTMLButtonElement).click());
  await expect(dialog).toBeVisible();
  await expect(page.locator("[data-shell-column]")).toHaveAttribute("inert", "");
  await expect.poll(() => dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await dialog.getByLabel("Dialog field").fill("x");
  await expect(dialog.getByLabel("Dialog field")).toHaveValue("x");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-semi-nav-scrim]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-semi-nav-scrim]")).toHaveCount(0);
});

// An item with sub-items is not a system item: Settings with children stays in its section, its sub-items are in the nav
test("Settings with sub-items stays in its section under the default systemIds", async ({ page }) => {
  await open(page, "subset", 1280, 800);
  await expect(page.locator("[data-semi-nav-tools]").getByRole("link", { name: "Settings" })).toHaveCount(0);
  await expect(page.locator("[data-semi-nav-panel]").getByRole("link", { name: "Profile" })).toBeVisible();
});
