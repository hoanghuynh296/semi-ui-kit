// Page collapseHeader (#367): /demo/collapse-reader/ (AppShell page=fixed, Page two-column fixed collapseHeader, ListReaderLayout).
import { expect, test, type Page } from "@playwright/test";

const header = (page: Page) => page.locator("[data-page-column] > header").first();
const collapsed = (page: Page) => page.locator("[data-page-column][data-collapsed]");

async function load(page: Page) {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/demo/collapse-reader/");
  await expect(page.locator("[data-reader-list]")).toBeVisible();
  // hydrated: the hook has set its transition on the column
  await page.waitForFunction(() => (document.querySelector("[data-page-column]") as HTMLElement)?.style.transition !== "");
}
async function wheel(page: Page, dy: number) {
  const box = (await page.locator("[data-reader-list]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, dy);
}
const settle = (page: Page) => page.waitForTimeout(400);

test("scrolling a panel down collapses the header, a new upward wheel opens it, the panels grow", async ({ page }) => {
  await load(page);
  const h0 = (await page.locator("[data-reader-list]").boundingBox())!.height;
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await settle(page);
  expect(await header(page).evaluate((el) => el.hasAttribute("inert"))).toBe(true);
  expect((await page.locator("[data-reader-list]").boundingBox())!.height).toBeGreaterThan(h0 + 20);
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(300);
  await wheel(page, -100);
  await expect(collapsed(page)).toHaveCount(0);
  expect(await header(page).evaluate((el) => el.hasAttribute("inert"))).toBe(false);
});

test("a scroll the app starts (scrollIntoView on a row) does not collapse it", async ({ page }) => {
  await load(page);
  await page.locator("[data-reader-list] [data-semi=Item]").last().evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.locator("[data-reader-list]").evaluate((el) => { el.scrollTop += 300; });
  await settle(page);
  expect(await page.locator("[data-reader-list]").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(collapsed(page)).toHaveCount(0);
});

test("it opens when no panel scrolls any more: a search that leaves a short list, and an upward wheel over a panel that fits", async ({ page }) => {
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  // content fits: hide the rows of the list and the paragraphs of the reader
  await page.addStyleTag({ content: "[data-reader-list] > :not(:first-child), [data-reader-pane] p { display: none !important }" });
  await expect(collapsed(page)).toHaveCount(0);
  // and it does not collapse again while nothing scrolls
  await wheel(page, 200);
  await settle(page);
  await expect(collapsed(page)).toHaveCount(0);
});

test("keyboard: Shift+Tab from the first stop of the body (the show-header button) opens it and lands in the header; ArrowUp at the top opens it", async ({ page }) => {
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await settle(page);
  // collapsed, the first stop of the body is the show-header button; the control after it is the search field
  const first = page.locator("[data-page-reveal]");
  await expect(first).toBeAttached();
  await first.focus();
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.keyboard.press("Shift+Tab");
  await expect(collapsed(page)).toHaveCount(0);
  // the focus lands on the header's control (the demo's title row has one)
  expect(await page.evaluate(() => !!document.activeElement?.closest("[data-page-column] > header"))).toBe(true);
  // arrow key
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await settle(page);
  const row = page.locator("[data-reader-list] [data-semi=Item] :is(button, a)").first();
  await row.focus();
  await expect(row).toBeFocused();
  // focusing a row may scroll it clear of the sticky search: back to the top, then a pause so it is a new gesture
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowUp");
  await expect(collapsed(page)).toHaveCount(0);
});

test("a click on a row, then the app's own scrollIntoView / scrollTo within a second, does not collapse it", async ({ page }) => {
  await load(page);
  await page.locator("[data-reader-list] [data-semi=Item]").nth(3).click();
  await page.locator("[data-reader-list] [data-semi=Item]").last().evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.locator("[data-reader-list]").evaluate((el) => el.scrollTo({ top: el.scrollTop + 200 }));
  await settle(page);
  await expect(collapsed(page)).toHaveCount(0);
});

test("focus inside the header moves into the body when it collapses (no focus lost to the document)", async ({ page }) => {
  await load(page);
  const control = page.locator("[data-page-column] > header").locator("button, a[href], [tabindex='0']").first();
  await expect(control).toBeVisible();
  await control.focus();
  await expect(control).toBeFocused();
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  expect(await page.evaluate(() => !!document.activeElement?.closest("[data-page-body]"))).toBe(true);
});

test("a collapsed header has a way back for a keyboard and screen reader user: the first stop of the body, hidden until focused", async ({ page }) => {
  await load(page);
  const reveal = page.locator("[data-page-reveal]");
  await expect(reveal).toBeHidden(); // open: nothing to show
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await settle(page);
  await expect(reveal).toHaveAccessibleName("Hiện đầu trang");
  await expect(reveal).toHaveAttribute("aria-expanded", "false");
  // visually hidden (1px) until focused
  expect((await reveal.boundingBox())!.width).toBeLessThanOrEqual(2);
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  // the first control after it: the SubNav's, which is in the body beside the content
  await page.locator("[data-page-subnav] :is(button, a)").first().focus();
  await page.keyboard.press("Shift+Tab");
  await expect(reveal).toBeFocused();
  expect((await reveal.boundingBox())!.width).toBeGreaterThan(40);
  await page.keyboard.press("Enter");
  await expect(collapsed(page)).toHaveCount(0);
  await expect(reveal).toBeHidden();
  expect(await page.evaluate(() => !!document.activeElement?.closest("[data-page-column] > header"))).toBe(true);
});

test("↑ on a row whose own handler takes the key (a listbox, roving focus) does not open it", async ({ page }) => {
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(300);
  // React's handlers sit on the root, above the body: a listener on the document runs after the hook's, as theirs do
  await page.evaluate(() => document.addEventListener("keydown", (e) => e.key === "ArrowUp" && e.preventDefault()));
  const row = page.locator("[data-reader-list] [data-semi=Item] :is(button, a)").first();
  await row.focus();
  await expect(row).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(500);
  await expect(collapsed(page)).toHaveCount(1);
});

test("right to left: the same gestures collapse and open it", async ({ page }) => {
  await load(page);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(300);
  const box = (await page.locator("[data-reader-list]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -100);
  await expect(collapsed(page)).toHaveCount(0);
});

test("prefers-reduced-motion: no transition on the header or the column", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  expect(await header(page).evaluate((el) => (el as HTMLElement).style.transition)).toBe("none");
  expect(await page.locator("[data-page-column]").evaluate((el) => (el as HTMLElement).style.transition)).toBe("none");
});

test("a client-side navigation away unmounts the page: no data-collapsed, no inert, no leftover inline styles", async ({ page }) => {
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await page.getByRole("link", { name: "Hộp thư", exact: true }).first().click();
  await page.waitForURL(/sticky-reader/);
  await expect(page.locator("[data-reader-list]")).toBeVisible();
  expect(await page.locator("[inert], [data-collapsed]").count()).toBe(0);
});

test("↑ with the focus on a row at the top opens it", async ({ page }) => {
  await load(page);
  await wheel(page, 200);
  await expect(collapsed(page)).toHaveCount(1);
  await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(300);
  // the row's control (the Item wrapper itself is not focusable: focus() on it is a no-op and the key would go to <body>)
  const row = page.locator("[data-reader-list] [data-semi=Item] :is(button, a)").first();
  await row.focus();
  await expect(row).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(collapsed(page)).toHaveCount(0);
});

test.describe("touch", () => {
  test.use({ hasTouch: true });
  const swipe = async (page: Page, dy: number) => {
    const box = (await page.locator("[data-reader-list]").boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 6 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await atRest(page);
  };
  // a swipe flings on after touchEnd: a scrollTop set during the fling is carried on from, so the next drag would not
  // start where the test put the list (#405). Done once the list has not moved for 10 frames.
  const atRest = (page: Page) =>
    page.locator("[data-reader-list]").evaluate(
      (el) =>
        new Promise<void>((done) => {
          let last = el.scrollTop;
          let still = 0;
          const frame = () => {
            still = el.scrollTop === last ? still + 1 : 0;
            last = el.scrollTop;
            if (still < 10) requestAnimationFrame(frame);
            else done();
          };
          requestAnimationFrame(frame);
        }),
    );
  test("a tap does not collapse; a drag up collapses; a drag down at the top opens", async ({ page }) => {
    await load(page);
    await page.locator("[data-reader-list] [data-semi=Item]").nth(2).tap();
    await page.locator("[data-reader-list] [data-semi=Item]").last().evaluate((el) => el.scrollIntoView({ block: "center" }));
    await settle(page);
    await expect(collapsed(page)).toHaveCount(0);
    await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
    await swipe(page, -200);
    await expect(collapsed(page)).toHaveCount(1);
    await page.locator("[data-reader-list]").evaluate((el) => (el.scrollTop = 0));
    await page.waitForTimeout(300);
    await expect(page.locator("[data-reader-list]")).toHaveJSProperty("scrollTop", 0); // the drag starts at the top
    await swipe(page, 150);
    await expect(collapsed(page)).toHaveCount(0);
  });
  test("a drag down that starts below the top only scrolls the panel, also past its top; the next drag opens", async ({ page }) => {
    await load(page);
    const list = page.locator("[data-reader-list]");
    await swipe(page, -200);
    await expect(collapsed(page)).toHaveCount(1);
    await settle(page);
    await list.evaluate((el) => (el.scrollTop = 80));
    await swipe(page, 150);
    await expect(list).toHaveJSProperty("scrollTop", 0);
    await expect(collapsed(page)).toHaveCount(1);
    await swipe(page, 150);
    await expect(collapsed(page)).toHaveCount(0);
  });
});
