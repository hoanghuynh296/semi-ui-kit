// The server-rendered regression app (tests/prerender-app, npm run build:prerender-test first) with Next's App Router:
// useFilterParams must keep Next in step (useSearchParams, router.refresh) and follow Next's own navigations (#100).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;

test("useFilterParams under Next's App Router: useSearchParams sees each change, router.refresh keeps it, Back restores", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/filters/a`);
  // with Cache Components Next keeps the previous entry of the route mounted but hidden (Activity): read the shown one
  const hook = page.getByTestId("hook-status").filter({ visible: true });
  const next = page.getByTestId("next-status").filter({ visible: true });
  await expect(hook).toHaveText("none");
  const bar = page.getByRole("search", { name: "Search orders" }).filter({ visible: true });
  await bar.getByRole("button", { name: "Status" }).click();
  await page.getByRole("dialog", { name: "Status" }).getByRole("checkbox", { name: "New" }).check();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/filters\/a\?f\.status=new$/);
  await expect(hook).toHaveText("new");
  await expect(next).toHaveText("new");
  // a refresh re-renders from the server for the current URL, not the one Next had before the write
  await page.getByRole("button", { name: "Refresh" }).click();
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\?f\.status=new$/);
  await expect(next).toHaveText("new");
  await expect(hook).toHaveText("new");
  // the switch chip: a second history entry; Back undoes it in both
  await bar.getByRole("button", { name: "Paid" }).click();
  await expect(page).toHaveURL(/f\.paid=1/);
  await page.goBack();
  await expect(page).not.toHaveURL(/f\.paid/);
  await expect(bar.getByRole("button", { name: "Paid" })).toHaveAttribute("aria-pressed", "false");
  await expect(next).toHaveText("new");
  // Next's own navigations to the same route: a Link and router.push; the hook follows them
  await page.getByRole("link", { name: "Done only" }).click();
  await expect(next).toHaveText("done");
  await expect(hook).toHaveText("done");
  await page.getByRole("button", { name: "Push both" }).click();
  await expect(next).toHaveText("new,done");
  await expect(hook).toHaveText("new,done");
  // and the chip row reads it too
  await expect(bar.getByRole("button", { name: "Status · 2" })).toBeVisible();
});

// React reports updates scheduled inside an insertion effect only in development: run against `next dev`
// (SEMI_DEV_URL=http://127.0.0.1:4332 after `npx next dev tests/prerender-app -p 4332`). Skipped in test:ui.
test("useFilterParams in next dev: same-route Link and router.push log no React error", async ({ page }) => {
  const dev = process.env.SEMI_DEV_URL;
  test.skip(!dev, "set SEMI_DEV_URL to a running `next dev tests/prerender-app`");
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  await page.goto(`${dev}/filters/a`);
  const hook = page.getByTestId("hook-status").filter({ visible: true });
  await page.getByRole("link", { name: "Done only" }).click();
  await expect(hook).toHaveText("done");
  await page.getByRole("button", { name: "Push both" }).click();
  await expect(hook).toHaveText("new,done");
  await page.goBack();
  await expect(hook).toHaveText("done");
  expect(errors).toEqual([]);
});

test("DetailOverlay under Next's App Router: open by URL, Back closes it at the same scroll, the palette is app-wide (#102)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/items/a`);
  const list = page.getByRole("list", { name: "Items" }).filter({ visible: true });
  const row = list.getByRole("button", { name: "Item 30", exact: true });
  await row.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(800);
  const y = await page.evaluate(() => window.scrollY);
  await row.click();
  await expect(page).toHaveURL(/\/items\/a\?open=r30$/);
  const dialog = page.getByRole("dialog", { name: "Item 30" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Mục 30 trên 40")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Mục sau" }).click();
  await expect(page).toHaveURL(/\?open=r31$/);
  await expect(page.getByRole("dialog", { name: "Item 31" })).toBeVisible();
  // ‹ › replaced the entry: one Back is the list, at the same scroll, and Next's router agrees (refresh keeps it)
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/items\/a$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  await expect(row).toBeFocused();
  // Forward opens it again; the entry is still known as ours, so Escape goes back (no duplicate list entry)
  const entries = await page.evaluate(() => history.length);
  await page.goForward();
  await expect(page.getByRole("dialog", { name: "Item 31" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/items\/a$/);
  expect(await page.evaluate(() => history.length)).toBe(entries);
  await page.goForward();
  await expect(page.getByRole("dialog", { name: "Item 31" })).toBeVisible();
  // at the end › turns disabled and focus moves to ‹
  await page.goto(`${BASE}/items/a?open=r39`);
  await page.getByRole("dialog").getByRole("button", { name: "Mục sau" }).click();
  await expect(page.getByRole("dialog", { name: "Item 40" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Mục trước" })).toBeFocused();
  // a deep link (server-rendered) opens it after hydration; close removes the param without leaving the page
  await page.goto(`${BASE}/items/a?open=r5`);
  await expect(page.getByRole("dialog", { name: "Item 5" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(page).toHaveURL(/\/items\/a$/);
  // the root layout's CommandPalette: ⌘K, the page's registered action is listed first, a place navigates
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Tìm hoặc tạo" });
  await expect(palette.getByRole("option").first()).toHaveText(/New item/);
  await palette.getByRole("combobox").fill("item 3");
  await palette.getByRole("combobox").press("Enter");
  await expect(page).toHaveURL(/\?open=r3$/);
  await expect(page.getByRole("dialog", { name: "Item 3" })).toBeVisible();
});

test("SearchPill debounce under Next's App Router: a row opened while typing keeps the query on the list's entry (#128)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/items/a`);
  const search = page.getByRole("searchbox", { name: "Search items" }).filter({ visible: true });
  const list = page.getByRole("list", { name: "Items" }).filter({ visible: true });
  // the open id is written by a hydrated list: wait for it before typing
  await list.getByRole("button", { name: "Item 2", exact: true }).click();
  await expect(page).toHaveURL(/\?open=r2$/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/items\/a$/);
  await search.fill("item");
  await expect(page).not.toHaveURL(/q=/); // still inside the debounce
  await list.getByRole("button", { name: "Item 3", exact: true }).click();
  await expect(page).toHaveURL(/\/items\/a\?q=item&open=r3$/);
  await expect(page.getByRole("dialog", { name: "Item 3" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/items\/a\?q=item$/);
  await expect(search).toHaveValue("item");
  // no late write after the debounce would have run: the list's entry still has the query, nothing else
  await page.waitForTimeout(2300);
  await expect(page).toHaveURL(/\/items\/a\?q=item$/);
});

test("SearchPill debounce: a filter chip pushed while typing keeps the query on the entry before it (#128)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/filters/a`);
  const bar = page.getByRole("search", { name: "Search orders" }).filter({ visible: true });
  // one list and nothing else to search: the field sits behind the header's search icon (C-179)
  const search = page.getByRole("searchbox", { name: "Search orders" }).filter({ visible: true });
  const paid = bar.getByRole("button", { name: "Paid" });
  // a hydrated chip row first
  await paid.click();
  await expect(page).toHaveURL(/\?f\.paid=1$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/filters\/a$/);
  await page.getByRole("banner").getByRole("button", { name: "Search orders" }).click();
  await search.fill("tiêu");
  await expect(page).not.toHaveURL(/q=/);
  await paid.click();
  await expect(page).toHaveURL(/\?q=ti%C3%AAu&f\.paid=1$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/filters\/a\?q=ti%C3%AAu$/);
  await expect(paid).toHaveAttribute("aria-pressed", "false");
  await expect(search).toHaveValue("tiêu");
  await page.waitForTimeout(2300);
  await expect(page).toHaveURL(/\/filters\/a\?q=ti%C3%AAu$/);
});

test("SearchPill debounce: a Link to another route while typing drops the pending query (#128)", async ({ page }) => {
  await page.goto(`${BASE}/items/a`);
  const list = page.getByRole("list", { name: "Items" }).filter({ visible: true });
  await list.getByRole("button", { name: "Item 2", exact: true }).click();
  await expect(page).toHaveURL(/\?open=r2$/);
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox", { name: "Search items" }).filter({ visible: true }).fill("item");
  await page.getByRole("link", { name: "To filters" }).click();
  await expect(page).toHaveURL(/\/filters\/a$/);
  await page.waitForTimeout(2300);
  await expect(page).toHaveURL(/\/filters\/a$/);
});

for (const nav of [true, false]) {
  test(`SearchPill in a persisting layout: a Link to another route while typing drops the pending query, ${nav ? "with" : "without"} the Navigation API (#128)`, async ({ page }) => {
    // with it the URL listener cancels the send; without it (Firefox, Safari < 26) the send checks the path
    if (!nav) await page.addInitScript(() => Object.defineProperty(window, "navigation", { value: undefined, configurable: true }));
    await page.goto(`${BASE}/layout-search/a`);
    const search = page.getByRole("searchbox", { name: "Search everything" });
    // Enter sends at once: the layout is hydrated
    await search.fill("h");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/layout-search\/a\?q=h$/);
    await search.fill("late");
    await page.getByRole("link", { name: "Page B" }).click();
    await expect(page.getByRole("heading", { name: "Page B" })).toBeVisible();
    await expect(page).toHaveURL(/\/layout-search\/b\?q=h$/);
    await page.waitForTimeout(2300);
    await expect(page).toHaveURL(/\/layout-search\/b\?q=h$/);
  });
}

test("DetailOverlay without the Navigation API (Firefox, Safari < 26): close after leaving the list and coming back by a link stays on the list (#105)", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "navigation", { value: undefined, configurable: true }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/items/a`);
  expect(await page.evaluate(() => (window as unknown as { navigation?: unknown }).navigation)).toBeUndefined();
  const list = page.getByRole("list", { name: "Items" }).filter({ visible: true });
  // our own entry: ‹ › keep it ours, Escape goes back
  await list.getByRole("button", { name: "Item 2", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mục sau" }).click();
  await expect(page).toHaveURL(/\?open=r3$/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/items\/a$/);
  // open, Back, leave for another route, come back with ?open= by router.push: close must not leave the list
  await list.getByRole("button", { name: "Item 2", exact: true }).click();
  await page.goBack();
  await page.getByRole("link", { name: "To filters" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/filters\/a$/);
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Tìm hoặc tạo" });
  await palette.getByRole("combobox").fill("item 3");
  await palette.getByRole("combobox").press("Enter");
  await expect(page.getByRole("dialog", { name: "Item 3" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/items\/a$/);
});

test("WorkspaceLayout and FeatureIntro under Next's App Router: prerendered without the intro, which opens after mount once (#106)", async ({ page, request }) => {
  // the server HTML has the workspace and no dialog (storage is read after mount only)
  const html = await (await request.get(`${BASE}/workspace/a`)).text();
  expect(html.replace(/<!-- -->/g, "")).toContain("Send (3)");
  expect(html).toContain('data-page-type="workspace"');
  expect(html).not.toContain("One screen per request");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/workspace/a`);
  const intro = page.getByRole("dialog", { name: "One screen per request" });
  await expect(intro).toBeVisible();
  await expect(intro.getByRole("button", { name: "Tiếp" })).toBeFocused();
  // one intro at a time: the second waits
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(intro).toBeHidden();
  const second = page.getByRole("dialog", { name: "Second intro" });
  await expect(second).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(second).toBeHidden();
  // seen: not again after a reload
  await page.reload();
  await expect(page.getByRole("region", { name: "Bảng điều khiển" }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const spin = page.getByRole("spinbutton", { name: "tons" }).filter({ visible: true });
  await spin.focus();
  await page.keyboard.press("ArrowUp");
  await expect(spin).toHaveAttribute("aria-valuenow", "4");
  await expect(page.getByRole("button", { name: "Send (4)" }).filter({ visible: true })).toBeVisible();
});

test("a dialog that opens by itself handles Escape and holds focus as soon as it is in the page (#106)", async ({ page }) => {
  // Escape is sent from the MutationObserver that sees each intro arrive: before any later task, so a trap that starts
  // only in a later one loses the key while the dialog is already in front of the user
  await page.addInitScript(() => {
    const seen: { title: string; inside: boolean; handled: boolean }[] = [];
    (window as unknown as { __intros: typeof seen }).__intros = seen;
    new MutationObserver((list) => {
      for (const node of list.flatMap((m) => [...m.addedNodes])) {
        const dialog = node instanceof HTMLElement ? node.querySelector('[role="dialog"][data-feature-intro]') : null;
        if (!dialog) continue;
        const entry = { title: dialog.querySelector("h2")?.textContent ?? "", inside: dialog.contains(document.activeElement), handled: false };
        seen.push(entry);
        const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        entry.handled = !(document.activeElement ?? document.body).dispatchEvent(esc);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/workspace/a`);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __intros: unknown }).__intros))
    .toEqual([
      { title: "One screen per request", inside: true, handled: true },
      { title: "Second intro", inside: true, handled: true },
    ]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("AppShell under Next's App Router (#144): prerendered with its header; a slot keeps one instance across a collapse, every breakpoint and a route change", async ({ page, request }) => {
  // a static route prerenders the shell; the middle that reads search params waits in its own Suspense
  const html = await (await request.get(`${BASE}/shell-guard`)).text();
  expect(html).toContain('aria-label="Prerender"');
  expect(html).toContain('aria-label="Tài khoản: Ada Lovelace"');
  expect(html).toMatch(/Count (<!-- -->)?0/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/shell/a?q=chair`);
  await expect(page.locator("header").getByTestId("query-middle")).toHaveText("Search: chair");
  const count = page.getByRole("button", { name: /^Count/ });
  // the first click may land before hydration: retry until the count moves
  await expect(async () => {
    await count.click();
    await expect(count).not.toHaveText("Count 0", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const n = await count.textContent();
  const mounts = () => page.evaluate(() => (window as unknown as { __slotMounts: number }).__slotMounts);
  expect(await mounts()).toBe(1);
  // collapse and expand
  await page.locator("aside").getByRole("button", { name: "Thu gọn menu" }).click();
  await page.locator("aside").getByRole("button", { name: "Mở rộng menu" }).click();
  // every range: wide, the default rail, md (forced rail), phone, and back
  for (const width of [1100, 900, 430, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
  }
  // the phone drawer open and closed: no second instance
  await page.setViewportSize({ width: 430, height: 900 });
  await page.locator("header").getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("dialog", { name: "Prerender" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Prerender" })).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(count).toHaveText(n!);
  expect(await mounts()).toBe(1);
  // a route change (a nav link): the shell and the slot stay
  await page.locator("aside").getByRole("link", { name: "Late" }).click();
  await expect(page).toHaveURL(/\/shell\/late$/);
  await expect(count).toHaveText(n!);
  expect(await mounts()).toBe(1);
  // the default crumbs: the active sub-item under its parent
  await expect(page.getByRole("navigation", { name: "Đường dẫn" })).toHaveText(/Orders.*Open/);
});

test("AppShell nav shortcuts under Next's App Router (#144): Alt + digit clicks the nav link, so the unsaved-changes guard asks first; fields and editors keep the key", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/shell-guard`);
  const input = page.getByRole("textbox", { name: "Note" });
  await expect(async () => {
    await input.fill("draft");
    await expect(page.locator("aside").getByRole("link", { name: "Home" })).toHaveAttribute("title", /\((Alt\+1|⌥1)\)$/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  // in the field the key is the field's
  await input.press("Alt+Digit1");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/shell-guard$/);
  await page.getByTestId("editor").click();
  await page.keyboard.press("Alt+Digit1");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/shell-guard$/);
  // outside a field: the guard asks; "Ở lại" stays, "Rời đi" goes
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Alt+Digit1");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Ở lại" }).click();
  await expect(page).toHaveURL(/\/shell-guard$/);
  await page.keyboard.press("Alt+Digit1");
  await page.getByRole("alertdialog").getByRole("button", { name: "Rời đi" }).click();
  await expect(page).toHaveURL(/\/shell\/a$/);
});

test("two dirty forms on one page: a link click asks once and 'Rời đi' discards both", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/shell-guard`);
  const link = page.locator("aside").getByRole("link", { name: "Home" });
  await expect(async () => {
    await page.getByRole("textbox", { name: "Note", exact: true }).fill("a");
    await page.getByRole("textbox", { name: "Other" }).fill("b");
    await expect(link).toHaveAttribute("title", /\((Alt\+1|⌥1)\)$/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await link.click();
  await expect(page.getByRole("alertdialog")).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(page.getByRole("alertdialog")).toHaveCount(1);
  await page.getByRole("alertdialog").getByRole("button", { name: "Rời đi" }).click();
  await expect(page).toHaveURL(/\/shell\/a$/);
  expect((await page.evaluate(() => (window as unknown as { __discards: string[] }).__discards)).sort()).toEqual(["a", "b"]);
});

async function replayTwice(page: import("@playwright/test").Page) {
  const replayed = page.getByRole("dialog", { name: "Replayed intro" });
  for (let round = 0; round < 2; round++) {
    // the first click may land before hydration: retry until the dialog shows
    await expect(async () => {
      if (!(await replayed.count())) await page.getByRole("button", { name: "Replay intro" }).filter({ visible: true }).click();
      await expect(replayed).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await page.keyboard.press("Escape");
    await expect(replayed).toBeHidden();
    // it does not come back by itself (a listener left behind by the second effect run would reopen it)
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
}

test("FeatureIntro replay (forceOpen) closes for good; an intro without slides takes no slot (#110)", async ({ page }) => {
  await page.addInitScript(() => ["prerender-workspace", "prerender-second"].forEach((id) => localStorage.setItem(`semi_intro_${id}`, "1")));
  await page.goto(`${BASE}/workspace/a`);
  await expect(page.getByRole("region", { name: "Bảng điều khiển" }).filter({ visible: true })).toBeVisible();
  await replayTwice(page);
});

// StrictMode runs effects twice only in development: run against `next dev` (SEMI_DEV_URL, as above). Skipped in test:ui.
test("FeatureIntro under StrictMode in next dev: a replayed intro closes for good (#110)", async ({ page }) => {
  const dev = process.env.SEMI_DEV_URL;
  test.skip(!dev, "set SEMI_DEV_URL to a running `next dev tests/prerender-app`");
  await page.addInitScript(() => ["prerender-workspace", "prerender-second"].forEach((id) => localStorage.setItem(`semi_intro_${id}`, "1")));
  await page.goto(`${dev}/workspace/a`);
  await expect(page.getByRole("button", { name: "Replay intro" }).filter({ visible: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await replayTwice(page);
});

test("useTabParam and async onBeforeChange under Next's App Router: arrow keys replace ?tab= without pushing history, and async guard blocks/races/rejects cleanly on button and href tabs (#147)", async ({ page, request }) => {
  const html = await (await request.get(`${BASE}/tabs/a`)).text();
  expect(html).toContain('aria-label="Settings sections"');
  expect(html).toContain('aria-label="Order status"');
  expect(html).toContain('aria-label="Explore views"');

  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/tabs/a`);
  const hookTab = page.getByTestId("hook-tab").filter({ visible: true });
  const nextTab = page.getByTestId("next-tab").filter({ visible: true });
  const list = page.getByRole("tablist", { name: "Settings sections" }).filter({ visible: true });
  const explore = page.getByRole("tablist", { name: "Explore views" }).filter({ visible: true });
  await expect(hookTab).toHaveText("mail");
  await expect(nextTab).toHaveText("default");

  const startHistory = await page.evaluate(() => history.length);
  await expect(async () => {
    await list.getByRole("tab", { name: "Mail" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(hookTab).toHaveText("groups", { timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await expect(nextTab).toHaveText("groups");
  await expect(page).toHaveURL(/\/tabs\/a\?tab=groups$/);
  await expect(list.getByRole("tab", { name: "Groups" })).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(hookTab).toHaveText("sources");
  await expect(nextTab).toHaveText("sources");
  await expect(page).toHaveURL(/\/tabs\/a\?tab=sources$/);
  // Arrow-key stepping must never push one history entry per key.
  expect(await page.evaluate(() => history.length)).toBe(startHistory);

  // Refuse mode: both button tabs (arrow) and Next <Link href> tabs are refused.
  await page.getByLabel("Guard refuse").filter({ visible: true }).check();
  await list.getByRole("tab", { name: "Sources" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("refused-count").filter({ visible: true })).toHaveText("1");
  await expect(hookTab).toHaveText("sources");
  await expect(list.getByRole("tab", { name: "Sources" })).toBeFocused();

  await explore.getByRole("tab", { name: "Templates" }).click();
  await expect(page.getByTestId("refused-count").filter({ visible: true })).toHaveText("2");
  await expect(page).toHaveURL(/\/tabs\/a\?tab=sources$/);
  await expect(page.getByTestId("next-view").filter({ visible: true })).toHaveText("discover");

  // Reject mode: rejected async guard on both button and href tabs refuses cleanly with zero unhandled rejections.
  await page.getByLabel("Guard reject").filter({ visible: true }).check();
  await list.getByRole("tab", { name: "Mail" }).click();
  await expect(page.getByTestId("refused-count").filter({ visible: true })).toHaveText("3");
  await expect(hookTab).toHaveText("sources");
  await explore.getByRole("tab", { name: "Templates" }).click();
  await expect(page.getByTestId("refused-count").filter({ visible: true })).toHaveText("4");
  await expect(page).toHaveURL(/\/tabs\/a\?tab=sources$/);

  // Concurrent async race: click Groups (slow 140ms) then Mail (fast 15ms); stale Groups must NOT clobber Mail.
  await page.getByLabel("Guard race").filter({ visible: true }).check();
  await list.getByRole("tab", { name: "Groups" }).click();
  await list.getByRole("tab", { name: "Mail" }).click();
  await expect(hookTab).toHaveText("mail");
  await page.waitForTimeout(220);
  await expect(hookTab).toHaveText("mail");

  // Allow mode: clicking the <Link href> tab navigates after the Promise resolves.
  await page.getByLabel("Guard allow").filter({ visible: true }).check();
  await explore.getByRole("tab", { name: "Templates" }).click();
  await expect(page).toHaveURL(/\/tabs\/a\?view=templates$/);
  await expect(page.getByTestId("next-view").filter({ visible: true })).toHaveText("templates");
  expect(pageErrors).toEqual([]);
});

test("Tabs with useTabParam history push: click and Enter push, arrow keys replace, the current tab does nothing (#330)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/tabs/a`);
  const list = page.getByRole("tablist", { name: "Record sections" }).filter({ visible: true });
  const tab = (name: string) => list.getByRole("tab", { name });
  const calls = page.getByTestId("record-calls").filter({ visible: true });
  const entries = () => page.evaluate(() => history.length);
  const start = await entries();

  // A click pushes one entry. Retried until hydrated; a repeat click on the current tab adds nothing.
  await expect(async () => {
    await tab("History").click();
    await expect(page).toHaveURL(/\?record=history$/, { timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await expect(calls).toHaveText("history:click");
  expect(await entries()).toBe(start + 1);

  // Click, Enter and Space on the current tab: no onChange, no duplicate entry.
  await tab("History").click();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(calls).toHaveText("history:click");
  expect(await entries()).toBe(start + 1);

  // Arrow / Home / End replace the current entry.
  for (const [key, name, url] of [
    ["ArrowRight", "Files", /\?record=files$/],
    ["Home", "Info", /\/tabs\/a$/],
    ["End", "Files", /\?record=files$/],
    ["ArrowLeft", "History", /\?record=history$/],
  ] as const) {
    await page.keyboard.press(key);
    await expect(page).toHaveURL(url);
    await expect(tab(name)).toBeFocused();
    await expect(tab(name)).toHaveAttribute("aria-selected", "true");
  }
  await expect(calls).toHaveText("history:click files:keyboard info:keyboard files:keyboard history:keyboard");
  expect(await entries()).toBe(start + 1);

  // Enter on a focused tab that is not current is a commit: it pushes. Back returns to the previous choice.
  await tab("Files").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?record=files$/);
  await expect(calls).toContainText("history:keyboard files:click");
  expect(await entries()).toBe(start + 2);
  await page.goBack();
  await expect(page).toHaveURL(/\?record=history$/);
  await expect(tab("History")).toHaveAttribute("aria-selected", "true");
  await page.goBack();
  await expect(page).toHaveURL(/\/tabs\/a$/);
  await expect(tab("Info")).toHaveAttribute("aria-selected", "true");
});

test("Page layouts prerender cleanly under Next's App Router: work, reading, two-column and reader (#149)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, layout, heading] of [
    ["/layouts/work", "work", "Đơn hàng"],
    ["/layouts/reading", "reading", "Thư viện vật liệu"],
    ["/layouts/two-column", "two-column", "Hộp thư đến"],
    ["/layouts/reader", "two-column", "Hộp thư"],
  ] as const) {
    await page.goto(`${BASE}${path}`);
    await expect(page.locator(`[data-page-layout="${layout}"]`)).toBeVisible();
    // these routes load no stylesheet, so a two-column page's phone heading (hidden by CSS) is there too
    await expect(page.getByRole("heading", { level: 1, name: heading }).first()).toBeVisible();
  }
});

test("List selection & List + reader under Next's App Router: keyboard selection, ?open= URL state, RouteHeader crumb, and Back (#149)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/layouts/work`);
  const desktopBar = page.locator('[data-filter-row]').first();
  // a fine pointer shows the checks by default, no "Chọn" button (C-087, C-171)
  await expect(desktopBar.getByRole("button", { name: "Chọn", exact: true })).toHaveCount(0);
  const doneBtn = desktopBar.getByRole("button", { name: "Xong", exact: true });

  // Check first row via keyboard -> count updates -> primary bulk action fires -> Xong clears the selection
  const firstCb = page.locator("tbody tr").first().getByRole("checkbox");
  await firstCb.focus();
  await page.keyboard.press("Space");
  await expect(desktopBar.getByRole("status")).toHaveText("1 đã chọn");
  await desktopBar.getByRole("button", { name: "Xuất CSV" }).click();
  await expect(page.getByTestId("bulk-log")).toHaveText("exported:SO-1001");
  await doneBtn.click();
  await expect(firstCb).not.toBeChecked();
  await expect(desktopBar.getByRole("status")).not.toHaveText("1 đã chọn");

  // Card grid: checkbox checks without opening ?open=; card button opens ?open= without toggling check
  await page.getByRole("button", { name: "Lưới" }).click();
  await page.locator('[data-testid="desktop-list"]').getByRole("checkbox", { name: "Chọn SO-1001" }).click();
  await expect(desktopBar.getByRole("status")).toHaveText("1 đã chọn");
  await expect(page).not.toHaveURL(/open=/);
  await page.locator('[data-testid="desktop-list"]').getByRole("button", { name: /SO-1002/ }).click();
  await expect(page).toHaveURL(/open=SO-1002/);
  await expect(desktopBar.getByRole("status")).toHaveText("1 đã chọn");

  // List + reader: empty state -> click item writes ?open=m-1 (no crumb added) -> Back closes
  await page.goto(`${BASE}/layouts/reader`);
  const listPane = page.locator("[data-reader-list]");
  const readerPane = page.locator("[data-reader-pane]");
  await expect(readerPane).toContainText("Chọn một mục để xem.");
  await listPane.getByRole("button", { name: /Báo giá hạt tiêu đen/ }).click();
  await expect(page).toHaveURL(/\/layouts\/reader\?open=m-1$/);
  // a record opened with ?open= never adds a crumb (C-177): the title is the reader's
  await expect(readerPane.locator("[data-reader-header]")).toContainText("Báo giá hạt tiêu đen");
  await expect(page.getByRole("navigation", { name: "Đường dẫn" })).not.toContainText("Báo giá hạt tiêu đen");
  await readerPane.locator("[data-reader-header]").getByRole("button", { name: "Trả lời" }).click();
  await expect(page.getByTestId("reader-action-log")).toHaveText("reply:m-1");
  await page.goBack();
  await expect(page).toHaveURL(/\/layouts\/reader$/);
  await expect(readerPane).toContainText("Chọn một mục để xem.");
});

test("a searchable single chip renders on the server and picks under Next's router (#332)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/filters/a`);
  const bar = page.getByRole("search", { name: "Search orders" }).filter({ visible: true });
  const chip = bar.getByRole("button", { name: "Warehouse: All" });
  await expect(chip).toHaveAttribute("aria-haspopup", "dialog");
  await expect(async () => {
    if (!(await page.getByRole("combobox").isVisible())) await chip.click();
    await expect(page.getByRole("combobox", { name: "Tìm kiếm warehouse" })).toBeFocused({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await page.keyboard.type("12");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/filters\/a\?f\.wh=w12$/);
  const on = bar.getByRole("button", { name: "Warehouse: Warehouse 12" });
  await expect(on).toBeFocused();
  // the query is never in the URL; Escape closes with no change
  await page.keyboard.press("Enter");
  await page.keyboard.type("3");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Warehouse" })).toBeHidden();
  await expect(page).toHaveURL(/\/filters\/a\?f\.wh=w12$/);
  await expect(on).toBeFocused();
});

// `data-page-live` (src/liveMark.ts) is on a Page and a PageEnter only while they are shown: a hidden Activity runs the layout
// clean-up and loses it, showing the route puts it back, hiding it again removes it. Starts hidden (the probe pages hide themselves).
async function expectLiveMarkFollowsActivity(page: Page, ...selectors: string[]) {
  const marked = (sel: string) => page.locator(sel).evaluate((el) => el.hasAttribute("data-page-live"));
  const toggle = page.getByTestId("toggle-activity");
  for (const sel of selectors) expect(await marked(sel), `${sel} hidden`).toBe(false);
  await toggle.click();
  await expect(page.locator(selectors[0])).toBeVisible();
  for (const sel of selectors) expect(await marked(sel), `${sel} shown`).toBe(true);
  await toggle.click();
  await expect(page.locator(selectors[0])).toBeHidden();
  for (const sel of selectors) expect(await marked(sel), `${sel} hidden again`).toBe(false);
}

test("a hidden Page (Activity) beside a visible plain view keeps the shell padding (#343)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pad = async (url: string) => {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    return page.locator("[data-shell-container]").first().evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.paddingTop, s.paddingLeft, s.paddingRight, s.paddingBottom, s.marginLeft].join(" ");
    });
  };
  const without = await pad(`${BASE}/shell-plain-view`);
  expect(without).not.toBe("0px 0px 0px 0px 0px");
  expect(await pad(`${BASE}/shell-hidden-page`)).toBe(without);
  await expect(page.locator("[data-page-layout]")).toBeHidden(); // the Page is mounted and hidden, not absent
  await expect(page.locator("[data-page-layout]")).toHaveCount(1);
  await expectLiveMarkFollowsActivity(page, "[data-page-layout]");
});

test("a hidden Page inside PageEnter keeps the shell padding; a visible Page, two-column and fixed Page still own the shell (#343)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const box = () =>
    page.locator("[data-shell-container]").first().evaluate((el) => {
      const s = getComputedStyle(el);
      return { pad: [s.paddingTop, s.paddingLeft, s.paddingRight, s.paddingBottom].join(" "), max: s.maxWidth };
    });
  const open = async (path: string) => {
    await page.goto(`${BASE}/${path}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
  };
  await open("shell-plain-view");
  const plain = await box();
  await open("shell-hidden-enter");
  await expect(page.locator("[data-page-layout]")).toBeHidden();
  await expect(page.locator("[data-page-layout]")).toHaveCount(1);
  expect(await box()).toEqual(plain);
  await expectLiveMarkFollowsActivity(page, "[data-page-layout]", "[data-motion-enter]");
  // a visible Page: the shell container is zeroed, as before
  await open("shell-visible-page");
  expect(await box()).toEqual({ pad: "0px 0px 0px 0px", max: "none" });
  // two-column too, and its content card stays the one card of every page (its title sits where theirs does)
  await open("shell-visible-two-column");
  expect(await box()).toEqual({ pad: "0px 0px 0px 0px", max: "none" });
  expect(await page.locator("[data-shell-card]").evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await open("shell-visible-fixed");
  expect(await page.locator("[data-shell-card]").evaluate((el) => getComputedStyle(el).overflowY)).toBe("hidden");
});

test("AppShell marks <html> (the document does not scroll) before hydration; a page without a shell is never marked, also after a client navigation from one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const marked = () => page.evaluate(() => document.documentElement.hasAttribute("data-shell-screen"));
  // no hydration (its scripts blocked): what the server HTML's inline script does alone
  await page.route("**/_next/static/chunks/*.js", (route) => route.abort());
  await page.goto(`${BASE}/shell/a`, { waitUntil: "domcontentloaded" });
  expect(await marked()).toBe(true);
  // not by navScript, which an app may run in its root layout, on pages without a shell too
  const scripts = await page.evaluate(() => [...document.scripts].map((s) => s.text).filter((t) => t.includes("data-semi-nav")));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((t) => t.includes("data-shell-screen"))).toEqual([]);
  await page.goto(`${BASE}/text-fit`, { waitUntil: "domcontentloaded" });
  expect(await marked()).toBe(false);
  await page.unroute("**/_next/static/chunks/*.js");
  // hydrated: the shell keeps the mark; Next's router to a page without a shell takes it off
  await page.goto(`${BASE}/shell/a`);
  await page.waitForFunction(() => !!(window as unknown as { next?: { router?: unknown } }).next?.router);
  expect(await marked()).toBe(true);
  await page.evaluate(() => (window as unknown as { next: { router: { push: (h: string) => void } } }).next.router.push("/text-fit"));
  await expect(page.locator("[data-fit]").first()).toBeVisible();
  expect(await marked()).toBe(false);
});

test("the showcase under Next's App Router (#371): every screen is prerendered; ⌘K lists its commands; cancelling an order asks first and Hoàn tác restores it", async ({ page, request }) => {
  for (const route of ["", "/orders", "/orders/new", "/mail", "/email", "/settings"]) expect((await request.get(`${BASE}/demo/showcase${route}`)).ok(), route).toBe(true);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/demo/showcase/orders`);
  const row = page.getByRole("row").filter({ has: page.getByRole("button", { name: "GM-2318" }) });
  await expect(row).toContainText("Chờ xác nhận");
  await row.getByRole("cell").nth(2).click();
  await page.getByRole("button", { name: /^Thao tác khác với/ }).click();
  await page.getByRole("menuitem", { name: "Huỷ đơn" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Huỷ đơn" }).click();
  await expect(row).toContainText("Đã huỷ");
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(row).toContainText("Chờ xác nhận");
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Tìm hoặc tạo" }).getByRole("option", { name: "Tạo đơn" })).toBeVisible();
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("a page's content starts where a plain view's does: the one shell container, at 390, 1440 and 2560; the title is in the header on wide screens (C-162)", async ({ page }) => {
  const at = async (path: string, selector: string) => {
    await page.goto(`${BASE}/${path}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    return (await page.locator(selector).first().boundingBox())!;
  };
  for (const width of [390, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const plain = await at("shell-plain-view", "[data-testid=plain-view]");
    const body = await at("shell-visible-page", "text=Visible >> nth=-1");
    const title = await at("shell-visible-page", "h1");
    // the page's own content and a plain view share the container's left edge: Page does not zero its padding
    expect(body.x, `x at ${width}`).toBeCloseTo(plain.x, 0);
    if (width < 768) {
      // phone: the title is the first line of the content, at the container's left edge, a control line under its top
      expect(title.x, `title x at ${width}`).toBeCloseTo(plain.x, 0);
      expect(title.y - plain.y, `title y at ${width}`).toBeGreaterThanOrEqual(0);
      expect(title.y - plain.y, `title y at ${width}`).toBeLessThanOrEqual(8);
    } else {
      // wide: the title is in the route header, above the container
      const container = await at("shell-visible-page", "[data-shell-container]");
      expect(title.y + title.height, `title above the container at ${width}`).toBeLessThanOrEqual(container.y + 1);
    }
  }
});
