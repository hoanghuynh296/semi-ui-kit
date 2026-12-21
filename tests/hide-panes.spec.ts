// Panes people can hide (#250): ListReaderLayout hideList (off by default), and the SubNav of a two-column Page, which since round
// 114b collapses to a rail instead of hiding (`data-subnav-rail` on the page column; its own behaviour is in subnav-rail.spec.ts):
// here the keys and the layers it shares with the list, and what `hideSubNav` still tunes. Alt+\ and Alt+[ by key position.
// /demo/example/list-reader/hide-panes (AppShell, static export) and /panes (server-rendered under Next's router).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;
const DEMO = "/demo/example/list-reader/hide-panes/";
const list = (page: Page) => page.locator("[data-reader-list]");
const nav = (page: Page) => page.locator("[data-page-subnav]");
/** The SubNav never hides: it is a rail while its page column has the attribute. */
const railed = (page: Page) => page.locator("[data-page-layout=two-column][data-subnav-rail]");
const rail = (page: Page, on: boolean) => expect(railed(page)).toHaveCount(on ? 1 : 0);
const toggle = (page: Page, kind: "list" | "subnav") => page.locator(`[data-pane-toggle="${kind}"] button:visible`);
/** The sub-nav has no icon (round 114c, E1): a person taps an empty area of its card (the bottom padding). */
const tapCard = async (page: Page) => {
  const b = (await page.locator("aside[data-subnav]").first().boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height - 8);
};
/** Flip a pane the way a person does: the list's icon, the sub-nav's empty area. */
const flipPane = async (page: Page, kind: "list" | "subnav") => (kind === "list" ? toggle(page, kind).click() : tapCard(page));
const focusIn = (page: Page, sel: string) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), sel);
/** No element wider than the window (the page's own scrollWidth hides what an overflow box clips). */
const noOverflow = async (page: Page, at = "") =>
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll("main *, header *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && (r.right > innerWidth + 1 || r.left < -1);
        })
        .map((el) => `${el.tagName}.${el.className}`.slice(0, 80)),
    ),
    at,
  ).toEqual([]);

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-semi=Page], [data-semi=ListReaderLayout]");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
}
async function open(page: Page, path: string, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await hydrated(page);
  // nothing is preselected (the list-reader rule): pick the first thread of the demo
  if (path === DEMO) await list(page).getByRole("button").first().click();
  // the key in the title comes after mount: the shortcut is bound from then on
  if (width >= 1180 && path !== `${BASE}/panes/server`) await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
}

test("the toggles by keyboard: Enter hides, focus stays, hidden panes are out of the tab order, Enter brings back", async ({ page }) => {
  await open(page, DEMO);
  for (const [kind, hide, show, pane] of [["list", "Ẩn danh sách", "Hiện danh sách", list(page)]] as const) {
    const btn = toggle(page, kind);
    await expect(btn).toHaveCount(1);
    await expect(btn).toHaveAccessibleName(hide);
    const box = (await btn.boundingBox())!;
    await btn.focus();
    await page.keyboard.press("Enter");
    await expect(pane).toBeHidden();
    await expect(btn).toBeFocused();
    await expect(btn).toHaveAccessibleName(show);
    expect(await btn.evaluate((el) => document.getElementById(el.getAttribute("aria-controls")!)?.matches("[data-reader-list], [data-page-subnav]"))).toBe(true);
    // no vertical shift
    expect((await btn.boundingBox())!.y).toBe(box.y);
    await noOverflow(page);
  }
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    expect(await focusIn(page, "[data-reader-list]")).toBe(false);
  }
  await toggle(page, "list").focus();
  await page.keyboard.press(" ");
  await expect(list(page)).toBeVisible();
  await expect(toggle(page, "list")).toBeFocused();
});

for (const [kind, code, key, from] of [["list", "Backslash", "\\", "[data-reader-list] button >> nth=2"]] as const)
  test(`Alt+${key}: from inside the pane focus moves to the toggle; fields, composing, popovers, menus, dialogs and taken keys keep it`, async ({ page }) => {
    await open(page, `${BASE}/panes?open=m-1`);
    const pane = list(page);
    const keys = `Alt+${code}`;
    await expect(toggle(page, kind)).toHaveAttribute("aria-keyshortcuts", `Alt+${key}`);
    await page.locator(from).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeHidden();
    await expect(toggle(page, kind)).toBeFocused();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeFocused();
    // only Alt, and not while the key repeats
    for (const other of [`Alt+Shift+${code}`, `Control+Alt+${code}`, `Alt+Meta+${code}`, code]) await page.keyboard.press(other);
    await expect(pane).toBeVisible();
    for (const init of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }])
      await page.evaluate(([code, init]) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code: code as string, altKey: true, bubbles: true, cancelable: true, ...(init as object) })), [code, init] as const);
    await expect(pane).toBeVisible();
    // by position: a layout that types something else with the key
    await page.evaluate((code) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code, key: "ơ", altKey: true, bubbles: true, cancelable: true })), code);
    await expect(pane).toBeHidden();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    // fields
    for (const name of ["Trả lời nhanh", "Soạn giàu"]) {
      await page.getByRole("textbox", { name }).focus();
      await page.keyboard.press(keys);
      await expect(pane, name).toBeVisible();
    }
    // a menu, a popover, a dialog
    await page.getByRole("button", { name: "Thao tác khác" }).click();
    await expect(page.getByRole("menuitem", { name: "Đóng thư" })).toBeFocused();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Mở khung nổi" }).click();
    await page.getByRole("button", { name: "Trong khung" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Mở hộp thoại" }).click();
    await page.getByRole("button", { name: "Trong hộp thoại" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // an app that took the key first
    const keep = page.getByRole("button", { name: "Giữ phím" });
    await keep.click();
    await page.getByRole("button", { name: "Đã giữ phím" }).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeVisible();
    await toggle(page, kind).focus();
    await page.keyboard.press(keys);
    await expect(pane).toBeHidden();
    await expect(page.getByTestId("log")).toHaveText("HSHSH");
  });

test("nothing open: the list shows, by keyboard the next opening hides it again and closing focuses its row (?open=)", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-2`);
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeHidden();
  await page.getByRole("button", { name: "Thao tác khác" }).click();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeVisible();
  await expect(toggle(page, "list")).toHaveCount(0);
  await expect(list(page).getByRole("button").nth(1)).toBeFocused();
  await page.keyboard.press("Alt+Backslash"); // nothing to hide
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeHidden();
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
  await page.goBack();
  await expect(list(page)).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  expect(await toggle(page, "subnav").count()).toBe(1); // the card's toggle
});

test("hidden / collapsed on a wide window, then narrow: Back, the dropdown trigger and a phone's screens are as without the props; wide again, still so", async ({ page }) => {
  await open(page, DEMO);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await rail(page, true);
  await page.setViewportSize({ width: 1060, height: 800 });
  await expect(page.locator("[data-route-subnav] [data-page-subnav-trigger]")).toBeVisible(); // beside the title, in the route header
  await expect(toggle(page, "subnav")).toHaveCount(0);
  await page.keyboard.press("Alt+BracketLeft");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const kind of ["list", "subnav"] as const) await expect(toggle(page, kind)).toHaveCount(0);
  // an open record takes the page header (and the trigger in it) off a phone: Back brings it
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await page.getByRole("button", { name: "Về danh sách", exact: true }).click();
  await expect(list(page)).toBeVisible();
  // a phone: no trigger; the folder's screen, with its way back to the SubNav list (C-102)
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
  await expect(page.locator("[data-page-subnav-back]")).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(list(page)).toBeHidden();
  await rail(page, true);
});

test("the list is not remembered without a storageKey, the sub-nav is, per page; a key of its own is read before paint, without a hydration error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text())); // not the favicon
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, `${BASE}/panes?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await rail(page, true);
  await open(page, `${BASE}/panes?open=m-1`);
  await expect(list(page)).toBeVisible();
  await rail(page, true); // the SubNav's default key: its page
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, false);
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await rail(page, true);
  await expect(page.getByTestId("log")).toHaveText(""); // reading is not a change by the person
  await tapCard(page);
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await rail(page, false);
  expect(errors).toEqual([]);
});

test("a server page: the sub-nav starts as a rail in the server HTML, also without scripts, and a hidden toggle in its card", async ({ browser }) => {
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: js });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/panes/server`);
    await expect(toggle(page, "subnav")).toHaveAccessibleName("Mở rộng menu phụ");
    await rail(page, true);
    expect((await nav(page).boundingBox())!.width).toBe(64);
    if (js) {
      await hydrated(page);
      await expect(toggle(page, "subnav")).toHaveAttribute("title", "Mở rộng menu phụ"); // the shortcut is off
      await page.keyboard.press("Alt+BracketLeft");
      await rail(page, true);
      await tapCard(page);
      await rail(page, false);
      expect((await nav(page).boundingBox())!.width).toBe(240);
      await tapCard(page);
      await rail(page, true);
    }
    await page.setViewportSize({ width: 700, height: 900 });
    // a phone (C-102): this URL is the SubNav's first link, so its screen, with the way back to the list (without
    // scripts, both); never the sheet trigger, never a rail
    if (js) await expect(page.locator("[data-page-subnav-back]")).toBeVisible();
    else expect((await nav(page).boundingBox())!.width).toBeGreaterThan(500);
    await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
    await expect(toggle(page, "subnav")).toHaveCount(0);
    await ctx.close();
  }
});

test("boxes: 727 one pane and no toggle, 728 the toggle; without ReaderHeader a row of its own; an app's columns; one layout per key press", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/panes/box`);
  await hydrated(page);
  const box = (id: string) => page.locator(`[data-box="${id}"]`);
  const btn = (id: string) => box(id).locator("[data-pane-toggle] button:visible");
  await expect(btn("727")).toHaveCount(0);
  await expect(box("727").getByRole("button", { name: "Về danh sách" })).toBeVisible();
  for (const [id, width] of [["728", 728], ["bare", 900], ["columns", 900]] as const) {
    await expect(btn(id)).toHaveCount(1);
    await btn(id).focus();
    await page.keyboard.press("Enter");
    await expect(box(id).locator("[data-reader-list]")).toBeHidden();
    await expect(btn(id)).toBeFocused();
    expect((await box(id).locator("[data-reader-pane]").boundingBox())!.width, id).toBe(width);
    await noOverflow(page, id);
    await page.keyboard.press("Enter");
    await expect(box(id).locator("[data-reader-list]")).toBeVisible();
  }
  const ids = await page.evaluate(() => [...document.querySelectorAll("[data-reader-list]")].map((el) => el.id));
  expect(new Set(ids).size).toBe(4);
  expect(ids.every(Boolean)).toBe(true);
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Alt+Backslash");
  // the focus is in none: the first one that shows both panes
  await expect(box("728").locator("[data-reader-list]")).toBeHidden();
  for (const id of ["bare", "columns"]) await expect(box(id).locator("[data-reader-list]"), id).toBeVisible();
  await expect(box("728").locator("[data-reader-pane]")).toBeVisible();
});

for (const theme of ["dark", "light"] as const)
  test(`axe, no overflow and reader width, shown and hidden, 390 / 820 / 1180 touch / 1440 · ${theme}`, async ({ browser }) => {
    for (const [width, height, touch] of [[390, 844, true], [820, 1180, true], [1180, 820, true], [1440, 900, false]] as const) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme });
      const page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
      await page.goto(`${DEMO}?sub=inbox`); // a phone: the folder's screen (C-102)
      await hydrated(page);
      await list(page).getByRole("button").first().click();
      await page.waitForTimeout(800); // the breadcrumb fade
      for (const hide of [false, true]) {
        if (hide) for (const kind of ["list", "subnav"] as const) if (await toggle(page, kind).count()) await flipPane(page, kind);
        if (hide && width === 1440) await expect(list(page)).toBeHidden();
        await noOverflow(page, `${width} ${hide}`);
        const r = await new AxeBuilder({ page }).include("main").analyze();
        expect(r.violations.map((v) => `${width} ${hide} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
      }
      // the title keeps the 70% of the reader's row it has without the toggle
      const [pane, title] = [await page.locator("[data-reader-pane]").boundingBox(), await page.locator("[data-reader-title]").boundingBox()];
      expect(title!.width).toBeGreaterThan(pane!.width * 0.65);
      await ctx.close();
    }
  });

test("unset: the list has no toggle, no id, and its key does nothing; the sub-nav collapses by default; hideSubNav={false} takes that away", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo/list-reader/");
  await hydrated(page);
  await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeVisible();
  await expect(page.locator('[data-pane-toggle="list"]')).toHaveCount(0);
  expect(await list(page).getAttribute("id")).toBeNull();
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await page.goto(`${BASE}/panes/off`);
  await hydrated(page);
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, false);
  await expect(page.locator("[data-pane-toggle]")).toHaveCount(0);
  expect(await nav(page).getAttribute("id")).toBeNull();
});

test("the props and the subNav change while a record is open: nothing the app draws mounts again", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/panes/dyn`);
  await hydrated(page);
  const names = ["title", "actions", "tabs", "intro", "reader"];
  for (const n of names) await page.getByTestId(n).click();
  await page.getByLabel("Trả lời").fill("Nửa câu trả lời");
  /** Marks nodes the layouts draw themselves, also while hidden: they must be the same nodes after. */
  const PARTS = ["[data-reader-header] > button", "[data-page-subnav-trigger]", "[data-semi=PageTitle]", "textarea"];
  const mark = () => page.evaluate((parts) => parts.forEach((p) => ((document.querySelector(p) as unknown as { m?: boolean }).m = true)), PARTS);
  const marked = () => page.evaluate((parts) => parts.filter((p) => !(document.querySelector(p) as unknown as { m?: boolean } | null)?.m), PARTS);
  const kept = async (at: string) => {
    for (const n of names) if (await page.getByTestId(n).count()) expect(await page.getByTestId(n).textContent(), `${at} ${n}`).toBe("1");
    await expect(page.getByLabel("Trả lời"), at).toHaveValue("Nửa câu trả lời");
  };
  const prop = page.getByRole("button", { name: "Đổi prop" });
  const sub = page.getByRole("button", { name: "Đổi menu phụ" });
  await mark();
  for (const on of [true, false, true]) {
    await prop.click();
    await expect(toggle(page, "list")).toHaveCount(on ? 1 : 0);
    await expect(toggle(page, "subnav")).toHaveCount(on ? 1 : 0);
    await kept(`prop ${on}`);
    expect(await marked(), `prop ${on}`).toEqual([]);
  }
  for (const gone of [true, false]) {
    await sub.click();
    await expect(nav(page)).toHaveCount(gone ? 0 : 1);
    await expect(toggle(page, "subnav")).toHaveCount(gone ? 0 : 1);
    await kept(`subNav ${gone}`);
  }
  // without a title the toggle has a row of its own; the sheet trigger stays
  await page.getByRole("button", { name: "Đổi tiêu đề" }).click();
  await page.evaluate(() => ((document.querySelector("[data-page-subnav-trigger]") as unknown as { m?: boolean }).m = true));
  for (const on of [false, true]) {
    await prop.click();
    await expect(toggle(page, "subnav")).toHaveCount(on ? 1 : 0);
    expect(await page.evaluate(() => (document.querySelector("[data-page-subnav-trigger]") as unknown as { m?: boolean }).m)).toBe(true);
    await kept(`no title ${on}`);
  }
});

test("several layouts: the one that holds the focus takes the key, the first visible one only when none does", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${BASE}/panes/layers`);
  await hydrated(page);
  await expect(page.locator('[data-box="b"] [data-pane-toggle] button').last()).toHaveAttribute("title", /\\/);
  const hiddenOnes = () => page.evaluate(() => [...document.querySelectorAll("[data-box]")].filter((b) => !b.querySelector("[data-reader-list]")!.getClientRects().length).map((b) => b.getAttribute("data-box")).join());
  const base = await hiddenOnes();
  expect(base).toBe("narrow");
  for (const [from, box] of [["Dòng b", "b"], ["Trong b", "b"], ["Trong a", "a"], ["Trong listbox", "listbox"]] as const) {
    await page.getByRole("button", { name: from }).focus();
    await page.keyboard.press("Alt+Backslash");
    await expect(page.locator(`[data-box="${box}"] [data-reader-list]`), from).toBeHidden();
    expect((await hiddenOnes()).split(",").sort(), from).toEqual([box, "narrow"].sort());
    await page.keyboard.press("Alt+Backslash");
    expect(await hiddenOnes(), from).toBe(base);
  }
  // focus in a layout that cannot hide its list: no other layout's list hides
  for (const from of ["Trong narrow", "Trong off"]) {
    await page.getByRole("button", { name: from }).focus();
    await page.keyboard.press("Alt+Backslash");
    expect(await hiddenOnes(), from).toBe(base);
  }
  await page.getByRole("button", { name: "Mở chi tiết" }).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(page.locator('[data-box="a"] [data-reader-list]')).toBeHidden();
  expect(await hiddenOnes()).toBe("a,narrow");
});

test("layers: a list drawn as a listbox and a layout inside a dialog keep their key; a menu, a popup list and a dialog elsewhere take it away", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${BASE}/panes/layers`);
  await hydrated(page);
  const listOf = (box: string) => page.locator(`[data-box="${box}"] [data-reader-list]`);
  const toggleOf = (box: string) => page.locator(`[data-box="${box}"] [data-pane-toggle] button:visible`);
  await expect(toggleOf("listbox")).toHaveAttribute("title", /\\/);
  // from inside the list drawn as a listbox: it hides, focus goes to the toggle
  await page.getByRole("option", { name: "Thư đầu" }).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(listOf("listbox")).toBeHidden();
  await expect(toggleOf("listbox")).toBeFocused();
  await page.keyboard.press("Alt+Backslash");
  await expect(listOf("listbox")).toBeVisible();
  // a menu opened from the pane, a popup listbox inside the pane
  await page.getByRole("button", { name: "Lọc" }).click();
  await expect(page.getByRole("menuitem")).toBeFocused();
  await page.keyboard.press("Alt+Backslash");
  await expect(listOf("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("option", { name: "Mới nhất" }).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(listOf("listbox")).toBeVisible();
  for (const [open, box] of [["Mở hộp thoại", "modal"], ["Mở chi tiết", "detail"]] as const) {
    await page.getByRole("button", { name: open }).click();
    await expect(toggleOf(box)).toHaveAttribute("title", /\\/);
    for (const from of [page.getByRole("button", { name: `Dòng ${box}` }), page.getByRole("button", { name: `Trong ${box}` })]) {
      await from.focus();
      await page.keyboard.press("Alt+Backslash");
      await expect(listOf(box), box).toBeHidden();
      await page.keyboard.press("Alt+Backslash");
      await expect(listOf(box), box).toBeVisible();
    }
    // focus in the dialog, outside its layout: its own layout, never one behind it
    await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).first().focus();
    await page.keyboard.press("Alt+Backslash");
    await expect(listOf(box), box).toBeHidden();
    await expect(listOf("a"), box).toBeVisible();
    await page.keyboard.press("Alt+Backslash");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("an open modal dialog elsewhere keeps the key, also when the key lands on the page behind it", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-1`);
  const press = (code: string) => page.evaluate((code) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code, altKey: true, bubbles: true, cancelable: true })), code);
  await page.getByRole("button", { name: "Mở hộp thoại" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await press("Backslash");
  await press("BracketLeft");
  await page.waitForTimeout(100);
  await expect(list(page)).toBeVisible();
  await rail(page, false);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press("Backslash");
  await expect(list(page)).toBeHidden();
});

test("hidden by the key, focus moves to the toggle only from inside the pane; the sub-nav's items stay, so focus stays on them", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-1`);
  await list(page).getByRole("button").nth(1).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(toggle(page, "list")).toBeFocused();
  const item = nav(page).getByRole("button", { name: "Hộp thư đến" });
  await item.focus();
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await expect(item).toBeFocused(); // a rail keeps its items
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, false);
  const other = page.getByRole("button", { name: "Mở khung nổi" });
  await other.focus();
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await expect(other).toBeFocused();
});

test("storage blocked: both toggles work for the visit, the rail starts as its option says, no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    // the pane's own keys only: the test is about this component, not the theme's storage
    for (const name of ["getItem", "setItem"] as const) {
      const real = Storage.prototype[name] as (...a: string[]) => unknown;
      Object.defineProperty(Storage.prototype, name, {
        value(this: Storage, ...a: string[]) {
          if (a[0].startsWith("semi:pane:")) throw new DOMException("blocked", "SecurityError");
          return real.apply(this, a);
        },
      });
    }
  });
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeHidden();
  await toggle(page, "list").click();
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await tapCard(page);
  await rail(page, false);
  await expect(page.getByTestId("log")).toHaveText("HS");
  expect(errors).toEqual([]);
});

test("a resize that hides the focused control hands focus to what took its place, and never takes it from elsewhere", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-1`);
  const resize = (width: number) => page.setViewportSize({ width, height: 900 });
  const trigger = page.locator("[data-page-subnav-trigger] button");
  const back = page.getByRole("button", { name: "Về danh sách" });
  await toggle(page, "list").focus();
  await resize(700);
  await expect(back).toBeFocused();
  await resize(1440);
  await expect(toggle(page, "list")).toBeFocused();
  await toggle(page, "subnav").focus();
  await resize(1000);
  await expect(trigger).toBeFocused();
  await resize(1440);
  await expect(toggle(page, "subnav")).toBeFocused();
  // elsewhere, or nowhere: nothing moves
  const field = page.getByLabel("Trả lời nhanh");
  await field.focus();
  await resize(700);
  await expect(field).toBeFocused();
  await toggle(page, "list").count();
  await resize(1440);
  await toggle(page, "list").focus();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await resize(700);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test("a hard load of ?open= leaves the focus alone, with and without a remembered hidden list; opening a row still moves it", async ({ page }) => {
  const atBody = () => page.evaluate(() => document.activeElement === document.body);
  await open(page, `${BASE}/panes/remember?open=m-2`);
  expect(await atBody()).toBe(true);
  await page.keyboard.press("Alt+Backslash");
  await expect(list(page)).toBeHidden();
  await open(page, `${BASE}/panes/remember?open=m-2`);
  await expect(list(page)).toBeHidden();
  await page.waitForTimeout(150);
  expect(await atBody()).toBe(true);
  // Safari does not focus a clicked button: the click alone counts
  await open(page, `${BASE}/panes/remember`);
  await page.evaluate(() => {
    const row = [...document.querySelectorAll<HTMLElement>("[data-reader-list] button")][1];
    row.click();
  });
  await expect(list(page)).toBeHidden();
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
});

/** /panes/late with these switches on; `flip` clicks one by script, so the focus stays where it is. */
async function late(page: Page, ...on: string[]) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/panes/late`);
  await hydrated(page);
  for (const k of on) await flip(page, k);
}
const flip = (page: Page, k: string) => page.locator(`[data-switch="${k}"]`).evaluate((el: HTMLElement) => el.click());
const atBody = (page: Page) => page.evaluate(() => document.activeElement === document.body);

test("options that arrive late apply: a subNav after the options, defaultHidden after the prop; the person's choice stays", async ({ page }) => {
  await late(page, "hide", "hidden");
  await flip(page, "sub");
  await rail(page, true);
  await expect(toggle(page, "subnav")).toHaveAccessibleName("Mở rộng menu phụ");
  // the list: no prop, then start hidden, while the focus is in the pane
  await late(page, "sub", "layout", "header");
  await list(page).getByRole("button").first().focus();
  await flip(page, "hidden");
  await expect(list(page)).toBeVisible();
  await flip(page, "hide");
  await expect(list(page)).toBeHidden();
  await expect(toggle(page, "list")).toBeFocused();
  await flip(page, "hidden");
  await expect(list(page)).toBeVisible();
  await expect(toggle(page, "list")).toBeFocused();
  // shown by the person: a later option changes nothing, also when the pane leaves and comes back
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await flip(page, "hidden");
  await expect(list(page)).toBeVisible();
  for (let i = 0; i < 2; i++) await flip(page, "hide");
  await expect(list(page)).toBeVisible();
  await expect(toggle(page, "list")).toBeVisible();
  // the sub-nav: the prop turns the toggle on or off (`false`); `defaultHidden` after the prop starts the rail, the person's choice stays
  await late(page, "sub", "layout", "header");
  await expect(toggle(page, "subnav")).toHaveCount(0); // hideSubNav={false}
  await flip(page, "hide");
  await rail(page, false);
  await flip(page, "hidden");
  await rail(page, true);
  await flip(page, "hidden");
  await rail(page, false);
  await tapCard(page);
  await tapCard(page);
  await flip(page, "hidden");
  await rail(page, false);
  for (let i = 0; i < 2; i++) await flip(page, "sub");
  await rail(page, false);
  await expect(toggle(page, "subnav")).toBeVisible();
});

test("storageKey: read late it wins over defaultHidden, not over the person; another key has its own choice", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("semi:pane:late-1", "hidden"));
  await late(page, "sub", "hide");
  await rail(page, false); // the page's own key (nothing stored): expanded
  await flip(page, "key1");
  await rail(page, true);
  await flip(page, "key2"); // nothing stored there: defaultHidden (off)
  await rail(page, false);
  await flip(page, "hidden");
  await rail(page, true);
  await tapCard(page);
  await rail(page, false);
  await flip(page, "key2");
  await rail(page, true);
  await flip(page, "key2");
  await rail(page, false);
  // the same key is not read again when the pane leaves and comes back
  await page.evaluate(() => localStorage.setItem("semi:pane:late-2", "hidden"));
  for (let i = 0; i < 2; i++) await flip(page, "sub");
  await page.waitForTimeout(100);
  await rail(page, false);
});

test("Page enter: after a route change the hand-over on a resize still works, for the list and the sub-nav's trigger, and steals nothing", async ({ page }) => {
  await late(page, "sub", "layout", "header", "title", "hide");
  const resize = (width: number) => page.setViewportSize({ width, height: 900 });
  for (const at of ["first", "a", "b"]) {
    if (at !== "first") {
      // the page enter turns the page without remounting it (the route is its key): wait for the route, then a beat
      await page.evaluate((at) => history.pushState(null, "", `/panes/late/${at}`), at);
      await page.waitForFunction((at) => location.pathname.endsWith(`/${at}`), at);
      await page.waitForTimeout(100);
    }
    await toggle(page, "subnav").focus();
    await resize(1000);
    await expect(page.locator("[data-page-subnav-trigger] button"), at).toBeFocused();
    await resize(1440);
    await expect(toggle(page, "subnav"), at).toBeFocused();
    await toggle(page, "list").focus();
    await resize(700);
    await expect(page.getByRole("button", { name: "Về danh sách" }), at).toBeFocused();
    await resize(1440);
    await expect(toggle(page, "list"), at).toBeFocused();
    await page.getByLabel("Trả lời").focus();
    await resize(700);
    await page.waitForTimeout(150);
    await expect(page.getByLabel("Trả lời"), at).toBeFocused();
    await resize(1440);
  }
  const item = nav(page).getByRole("button", { name: "Tài khoản" });
  await item.focus();
  await page.keyboard.press("Alt+BracketLeft");
  await rail(page, true);
  await expect(item).toBeFocused();
});

test("the toggle changes its place (title, ReaderHeader): a focused one hands the focus to the new one, nothing else does", async ({ page }) => {
  await late(page, "sub", "layout", "hide");
  for (const [kind, k] of [["subnav", "title"], ["subnav", "title"], ["list", "header"], ["list", "rekey"], ["list", "header"]] as const) {
    await toggle(page, kind).focus();
    await flip(page, k);
    await page.waitForTimeout(100);
    await expect(toggle(page, kind), k).toBeFocused(); // the sub-nav's toggle is in its card: a title never moves it
  }
  for (const k of ["title", "header", "rekey", "header", "title"]) {
    await page.getByLabel("Trả lời").focus();
    await flip(page, k);
    await page.waitForTimeout(50);
    await expect(page.getByLabel("Trả lời"), k).toBeFocused();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await flip(page, k);
    await page.waitForTimeout(50);
    expect(await atBody(page), k).toBe(true);
    await flip(page, k);
  }
});

test("a ListReaderLayout that mounts collapses the sub-nav without a resize: the dropdown trigger is in the header and takes the focus", async ({ page }) => {
  for (const hidden of [false, true]) {
    await late(page, "sub", "title", "hide", ...(hidden ? ["hidden"] : []));
    await page.setViewportSize({ width: 1000, height: 900 });
    await (hidden ? toggle(page, "subnav") : nav(page).getByRole("button", { name: "Tài khoản" })).focus();
    await page.waitForTimeout(100); // past the observer's first call for the newly focused control
    await flip(page, "layout");
    await expect(page.locator("[data-route-subnav] [data-page-subnav-trigger] button, [data-page-subnav-trigger] button").first()).toBeFocused();
  }
});

test("a listbox drawn in the main card or the reader keeps the key alive", async ({ page }) => {
  await late(page, "sub", "layout", "header", "hide");
  await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
  for (const [name, key, kind] of [["Dòng trong thẻ", "Alt+BracketLeft", "subnav"], ["Tệp đính kèm", "Alt+Backslash", "list"], ["Tệp đính kèm", "Alt+BracketLeft", "subnav"]] as const) {
    const row = page.getByRole("option", { name });
    await row.focus();
    await page.keyboard.press(key);
    if (kind === "list") await expect(list(page), `${name} ${key}`).toBeHidden();
    else await rail(page, true);
    await expect(row).toBeFocused();
    await page.keyboard.press(key);
    if (kind === "list") await expect(list(page), `${name} ${key}`).toBeVisible();
    else await rail(page, false);
  }
});

for (const at of ["reader", "main", "list"])
  test(`an open popup keeps both keys while its trigger holds the focus, an expanded disclosure or tree row does not · ${at}`, async ({ page }) => {
    await late(page, "sub", "layout", "header", "hide", "popups");
    await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
    const box = page.locator(`[data-popups="${at}"]`);
    for (const [name, role] of [["Chọn:", "listbox"], ["Gõ chọn", "listbox"], ["Thêm nhiều", "dialog"], ["Thao tác", "menu"], ["Khung nổi", "dialog"], ["Chọn ngày", "dialog"]] as const) {
      const trigger = box.getByRole(name === "Gõ chọn" ? "combobox" : "button", { name });
      await trigger.focus();
      if (name !== "Gõ chọn") await page.keyboard.press("Enter");
      const popup = page.locator(`body > [role="${role}"], body > * > [role="${role}"]`).last();
      await expect(popup, name).toBeVisible();
      await page.waitForTimeout(50);
      await trigger.focus(); // Select and Combobox keep it there; from the others Shift+Tab leads back
      await expect(trigger, name).toHaveAttribute("aria-expanded", "true");
      for (const key of ["Alt+Backslash", "Alt+BracketLeft"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(50);
        await expect(popup, `${name} ${key}`).toBeVisible();
        await expect(list(page), `${name} ${key}`).toBeVisible();
        await rail(page, false);
        await expect(trigger, `${name} ${key}`).toBeFocused();
      }
      await page.keyboard.press("Escape");
      if ((await trigger.getAttribute("aria-expanded")) === "true") await trigger.click();
      await expect(trigger, name).toHaveAttribute("aria-expanded", "false");
      // closed, its trigger does not hold the key back (a text field always does)
      if (name === "Gõ chọn") continue;
      await trigger.focus();
      await page.keyboard.press("Alt+BracketLeft");
      await rail(page, true);
      await page.keyboard.press("Alt+BracketLeft");
      await rail(page, false);
    }
    // an app's own trigger without aria-haspopup, its listbox outside the layouts
    await box.getByRole("button", { name: "Khung của app" }).focus();
    for (const key of ["Alt+Backslash", "Alt+BracketLeft"]) await page.keyboard.press(key);
    await page.waitForTimeout(50);
    await expect(list(page), "own trigger").toBeVisible();
    await rail(page, false);
    for (const el of [box.getByRole("button", { name: "Mục gập" }), box.getByRole("treeitem"), box.getByRole("button", { name: "Bung danh sách" })])
      for (const key of ["Alt+BracketLeft", "Alt+Backslash"]) {
        await el.focus();
        await page.keyboard.press(key);
        if (key === "Alt+Backslash") await expect(list(page)).toBeHidden();
        else await rail(page, true);
        await page.keyboard.press(key);
        if (key === "Alt+Backslash") await expect(list(page)).toBeVisible();
        else await rail(page, false);
      }
  });
