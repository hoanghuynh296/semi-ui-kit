// Panes people can hide (#250): ListReaderLayout hideList, Page hideSubNav. One toggle in the pane that stays, Alt+\ and
// Alt+[ by key position, off by default. /demo/example/list-reader/hide-panes (AppShell, static export) and /panes
// (server-rendered under Next's router).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;
const DEMO = "/demo/example/list-reader/hide-panes/";
const list = (page: Page) => page.locator("[data-reader-list]");
const nav = (page: Page) => page.locator("[data-page-subnav]");
const toggle = (page: Page, kind: "list" | "subnav") => page.locator(`[data-pane-toggle="${kind}"] button:visible`);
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
  for (const [kind, hide, show, pane] of [
    ["list", "Ẩn danh sách", "Hiện danh sách", list(page)],
    ["subnav", "Ẩn menu phụ", "Hiện menu phụ", nav(page)],
  ] as const) {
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
    expect(await focusIn(page, "[data-reader-list], [data-page-subnav]")).toBe(false);
  }
  for (const [kind, pane] of [["list", list(page)], ["subnav", nav(page)]] as const) {
    await toggle(page, kind).focus();
    await page.keyboard.press(" ");
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeFocused();
  }
});

for (const [kind, code, key, from] of [
  ["list", "Backslash", "\\", "[data-reader-list] button >> nth=2"],
  ["subnav", "BracketLeft", "[", "[data-page-subnav] button >> nth=1"],
] as const)
  test(`Alt+${key}: from inside the pane focus moves to the toggle; fields, composing, popovers, menus, dialogs and taken keys keep it`, async ({ page }) => {
    await open(page, `${BASE}/panes?open=m-1`);
    const pane = kind === "list" ? list(page) : nav(page);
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
    if (kind === "list") await expect(page.getByTestId("log")).toHaveText("HSHSH");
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
  expect(await toggle(page, "subnav").count()).toBe(1);
});

test("hidden on a wide window, then narrow: Back, the sheet trigger, also on a phone, is as without the props; wide again, still hidden", async ({ page }) => {
  await open(page, DEMO);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
  await page.setViewportSize({ width: 1060, height: 800 });
  await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible();
  await expect(toggle(page, "subnav")).toHaveCount(0);
  await page.keyboard.press("Alt+BracketLeft");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const kind of ["list", "subnav"] as const) await expect(toggle(page, kind)).toHaveCount(0);
  // an open record takes the page header (and the trigger in it) off a phone: Back brings it
  await expect(page.locator("[data-page-subnav-trigger]")).toBeHidden();
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await expect(list(page)).toBeVisible();
  await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible();
  expect(await focusIn(page, "[data-reader-list]")).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-reader-focus]")).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
});

test("not remembered without a storageKey; with one, read after mount, without a hydration error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, `${BASE}/panes?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeHidden();
  await open(page, `${BASE}/panes?open=m-1`);
  await expect(list(page)).toBeVisible();
  await expect(nav(page)).toBeVisible();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav(page)).toBeHidden();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeHidden();
  await expect(page.getByTestId("log")).toHaveText(""); // reading is not a change by the person
  await toggle(page, "subnav").click();
  await open(page, `${BASE}/panes/remember?open=m-1`);
  await expect(list(page)).toBeHidden();
  await expect(nav(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("a server page: the sub-nav hidden in the server HTML, a row of its own for the toggle, no shortcut", async ({ browser }) => {
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: js });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/panes/server`);
    await expect(toggle(page, "subnav")).toHaveAccessibleName("Hiện menu phụ");
    await expect(nav(page)).toBeHidden();
    if (js) {
      await hydrated(page);
      await expect(toggle(page, "subnav")).toHaveAttribute("title", "Hiện menu phụ");
      await page.keyboard.press("Alt+BracketLeft");
      await expect(nav(page)).toBeHidden();
      await toggle(page, "subnav").click();
      await expect(nav(page)).toBeVisible();
      await toggle(page, "subnav").click();
      await expect(nav(page)).toBeHidden();
    }
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(page.locator("[data-page-subnav-trigger]")).toBeVisible(); // a phone: the trigger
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
      await page.goto(DEMO);
      await hydrated(page);
      await list(page).getByRole("button").first().click();
      await page.waitForTimeout(800); // the breadcrumb fade
      for (const hide of [false, true]) {
        if (hide) for (const kind of ["list", "subnav"] as const) if (await toggle(page, kind).count()) await toggle(page, kind).click();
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

test("unset: no toggle, no id, and the keys do nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo/list-reader/");
  await hydrated(page);
  await page.keyboard.press("Alt+Backslash");
  await page.keyboard.press("Alt+BracketLeft");
  await expect(list(page)).toBeVisible();
  await expect(nav(page)).toBeVisible();
  await expect(page.locator("[data-pane-toggle]")).toHaveCount(0);
  for (const pane of [list(page), nav(page)]) expect(await pane.getAttribute("id")).toBeNull();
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
  await expect(nav(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press("Backslash");
  await expect(list(page)).toBeHidden();
});

test("hidden by the key, focus moves to the toggle only from inside the pane", async ({ page }) => {
  await open(page, `${BASE}/panes?open=m-1`);
  await list(page).getByRole("button").nth(1).focus();
  await page.keyboard.press("Alt+Backslash");
  await expect(toggle(page, "list")).toBeFocused();
  await nav(page).getByRole("button").first().focus();
  await page.keyboard.press("Alt+BracketLeft");
  await expect(toggle(page, "subnav")).toBeFocused();
  await page.keyboard.press("Alt+BracketLeft");
  const other = page.getByRole("button", { name: "Mở khung nổi" });
  await other.focus();
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav(page)).toBeHidden();
  await expect(other).toBeFocused();
});

test("storage blocked: both toggles work for the visit, no error", async ({ page }) => {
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
  for (const [kind, pane, key] of [["list", list(page), "Alt+Backslash"], ["subnav", nav(page), "Alt+BracketLeft"]] as const) {
    await page.keyboard.press(key);
    await expect(pane).toBeHidden();
    await toggle(page, kind).click();
    await expect(pane).toBeVisible();
  }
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

test("a sub-nav hidden when wide: focus on its phone trigger goes to the toggle when the window gets wide, and back", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await page.goto(`${BASE}/panes/server`);
  await hydrated(page);
  const trigger = page.locator("[data-page-subnav-trigger] button");
  await trigger.focus();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page, "subnav")).toBeFocused();
  await page.setViewportSize({ width: 700, height: 900 });
  await expect(trigger).toBeFocused();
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

test("options that arrive late apply: a subNav after the options, defaultHidden after the prop; focus in the pane goes to the toggle; the person's choice stays", async ({ page }) => {
  await late(page, "hide", "hidden");
  await flip(page, "sub");
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page, "subnav")).toHaveAccessibleName("Hiện menu phụ");
  // no prop, then start hidden, while the focus is in the panes
  for (const [kind, pane] of [["subnav", nav(page)], ["list", list(page)]] as const) {
    await late(page, "sub", "layout", "header");
    await pane.getByRole("button").first().focus();
    await flip(page, "hidden");
    await expect(pane).toBeVisible();
    await flip(page, "hide");
    await expect(pane).toBeHidden();
    await expect(toggle(page, kind)).toBeFocused();
    await flip(page, "hidden");
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeFocused();
    // shown by the person: a later option changes nothing, also when the pane leaves and comes back
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await flip(page, "hidden");
    await expect(pane).toBeVisible();
    for (let i = 0; i < 2; i++) await flip(page, kind === "subnav" ? "sub" : "hide");
    await expect(pane).toBeVisible();
    await expect(toggle(page, kind)).toBeVisible();
  }
});

test("storageKey: read late it wins over defaultHidden, not over the person; another key has its own choice", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("semi:pane:late-1", "hidden"));
  await late(page, "sub", "hide");
  await expect(nav(page)).toBeVisible();
  await nav(page).getByRole("button").first().focus();
  await flip(page, "key1");
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page, "subnav")).toBeFocused();
  await flip(page, "key2"); // nothing stored there: defaultHidden
  await expect(nav(page)).toBeVisible();
  await flip(page, "hidden");
  await expect(nav(page)).toBeHidden();
  await toggle(page, "subnav").click();
  await expect(nav(page)).toBeVisible();
  await flip(page, "key2");
  await expect(nav(page)).toBeHidden();
  await flip(page, "key2");
  await expect(nav(page)).toBeVisible();
  // the same key is not read again when the pane leaves and comes back
  await page.evaluate(() => localStorage.setItem("semi:pane:late-2", "hidden"));
  for (let i = 0; i < 2; i++) await flip(page, "sub");
  await page.waitForTimeout(100);
  await expect(nav(page)).toBeVisible();
  // chosen before the key came
  await late(page, "sub", "hide");
  for (let i = 0; i < 2; i++) await toggle(page, "subnav").click();
  await flip(page, "key1");
  await page.waitForTimeout(100);
  await expect(nav(page)).toBeVisible();
});

test("Page enter: after a route change the hand-over on a resize still works, for both panes, and steals nothing", async ({ page }) => {
  await late(page, "sub", "layout", "header", "title", "hide");
  const resize = (width: number) => page.setViewportSize({ width, height: 900 });
  for (const at of ["first", "a", "b"]) {
    if (at !== "first") {
      await page.evaluate((at) => {
        (document.querySelector("[data-page-main]") as unknown as { old?: boolean }).old = true;
        history.pushState(null, "", `/panes/late/${at}`);
      }, at);
      await page.waitForFunction(() => !(document.querySelector("[data-page-main]") as unknown as { old?: boolean }).old);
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
  await nav(page).getByRole("button").first().focus();
  await page.keyboard.press("Alt+BracketLeft");
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page, "subnav")).toBeFocused();
});

test("the toggle changes its place (title, ReaderHeader): a focused one hands the focus to the new one, nothing else does", async ({ page }) => {
  await late(page, "sub", "layout", "hide");
  for (const [kind, k] of [["subnav", "title"], ["subnav", "title"], ["list", "header"], ["list", "rekey"], ["list", "header"]] as const) {
    await toggle(page, kind).focus();
    await flip(page, k);
    await page.waitForTimeout(100);
    await expect(toggle(page, kind), k).toBeFocused();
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

test("a ListReaderLayout that mounts collapses the sub-nav without a resize: focus goes to the sheet trigger", async ({ page }) => {
  for (const hidden of [false, true]) {
    await late(page, "sub", "title", "hide", ...(hidden ? ["hidden"] : []));
    await page.setViewportSize({ width: 1000, height: 900 });
    await (hidden ? toggle(page, "subnav") : nav(page).getByRole("button").first()).focus();
    await page.waitForTimeout(100); // past the observer's first call for the newly focused control
    await flip(page, "layout");
    await expect(page.locator("[data-page-subnav-trigger] button")).toBeFocused();
  }
});

test("a listbox drawn in the main card or the reader keeps the key alive", async ({ page }) => {
  await late(page, "sub", "layout", "header", "hide");
  await expect(toggle(page, "subnav")).toHaveAttribute("title", /\[/);
  for (const [name, key, pane] of [["Dòng trong thẻ", "Alt+BracketLeft", nav(page)], ["Tệp đính kèm", "Alt+Backslash", list(page)], ["Tệp đính kèm", "Alt+BracketLeft", nav(page)]] as const) {
    const row = page.getByRole("option", { name });
    await row.focus();
    await page.keyboard.press(key);
    await expect(pane, `${name} ${key}`).toBeHidden();
    await expect(row).toBeFocused();
    await page.keyboard.press(key);
    await expect(pane, `${name} ${key}`).toBeVisible();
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
        for (const pane of [list(page), nav(page)]) await expect(pane, `${name} ${key}`).toBeVisible();
        await expect(trigger, `${name} ${key}`).toBeFocused();
      }
      await page.keyboard.press("Escape");
      if ((await trigger.getAttribute("aria-expanded")) === "true") await trigger.click();
      await expect(trigger, name).toHaveAttribute("aria-expanded", "false");
      // closed, its trigger does not hold the key back (a text field always does)
      if (name === "Gõ chọn") continue;
      await trigger.focus();
      await page.keyboard.press("Alt+BracketLeft");
      await expect(nav(page), `${name} closed`).toBeHidden();
      await page.keyboard.press("Alt+BracketLeft");
      await expect(nav(page), `${name} closed`).toBeVisible();
    }
    // an app's own trigger without aria-haspopup, its listbox outside the layouts
    await box.getByRole("button", { name: "Khung của app" }).focus();
    for (const key of ["Alt+Backslash", "Alt+BracketLeft"]) await page.keyboard.press(key);
    await page.waitForTimeout(50);
    for (const pane of [list(page), nav(page)]) await expect(pane, "own trigger").toBeVisible();
    for (const el of [box.getByRole("button", { name: "Mục gập" }), box.getByRole("treeitem"), box.getByRole("button", { name: "Bung danh sách" })])
      for (const [key, pane] of [["Alt+BracketLeft", nav(page)], ["Alt+Backslash", list(page)]] as const) {
        await el.focus();
        await page.keyboard.press(key);
        await expect(pane).toBeHidden();
        await page.keyboard.press(key);
        await expect(pane).toBeVisible();
      }
  });
