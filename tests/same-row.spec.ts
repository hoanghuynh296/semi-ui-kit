// ds#380, ds#429: from 1024px the search (16rem) and the filters slot of a StickyContextBar are one row exactly while a
// FilterChipRow's max-content fits beside it (else it drops to its own row and the search fills the first), and that
// width is the same idle, filtered and selecting. Below 1024px they stack. Under AppShell's header the search is in the header
// from 768px (round 114c, E3, tests/header-search.spec.ts): these bar tests use `?search=bar` (the pill kept in the bar) or the
// prerender fixture (no AppShell).
import { PRERENDER_PORT } from "../playwright.config";
import { expect, test, type Page } from "@playwright/test";
import { pinReady, stickAt } from "./sticky";

const BAR = "[data-sticky-bar]";
const FIXTURE = `http://127.0.0.1:${PRERENDER_PORT}/exact-fit`;

async function geometry(page: Page, scope = "") {
  await page.locator(`${scope} ${BAR} [data-field-frame]`.trim()).waitFor();
  return page.evaluate((sel) => {
    const bar = document.querySelector<HTMLElement>(sel)!;
    const box = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, right: r.right, bottom: r.bottom, mid: r.y + r.height / 2 };
    };
    const kids = [...bar.children].filter((c) => c.getClientRects().length > 0);
    // controls outside a horizontal scroller of the bar: none may pass the bar's right edge (the docs preview around
    // the bar scrolls too, and does not count)
    const controls = [...bar.querySelectorAll("button, input")].filter((e) => {
      const scroller = e.closest(".overflow-x-auto");
      return e.getClientRects().length > 0 && !(scroller && bar.contains(scroller));
    });
    const css = getComputedStyle(bar);
    return {
      bar: box(bar),
      inner: bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight),
      scrolls: bar.scrollWidth - bar.clientWidth,
      pill: box(bar.querySelector("[data-field-frame]")!),
      first: box(kids[0]),
      rest: kids.slice(1).map(box),
      chips: [...bar.querySelectorAll("[data-filter-chips]")].filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect().width),
      controls: controls.length,
      maxRight: Math.max(...controls.map((e) => e.getBoundingClientRect().right)),
    };
  }, `${scope} ${BAR}`.trim());
}

type Geometry = Awaited<ReturnType<typeof geometry>>;

function expectOneRow(g: Geometry) {
  expect(g.rest.length).toBeGreaterThan(0);
  expect(Math.abs(g.first.w - 16 * 16)).toBeLessThan(2);
  for (const k of g.rest) {
    expect(k.x).toBeGreaterThan(g.first.right - 1); // beside the search, not under it
    expect(Math.abs(k.mid - g.first.mid)).toBeLessThan(6);
  }
}

function expectStacked(g: Geometry) {
  expect(g.rest.length).toBeGreaterThan(0);
  for (const k of g.rest) expect(k.y).toBeGreaterThan(g.first.bottom - 1);
  expect(g.first.w).toBeGreaterThan(g.inner - 2); // the search fills its row
}

function expectInside(g: Geometry) {
  expect(g.controls).toBeGreaterThan(0);
  expect(g.scrolls).toBeLessThanOrEqual(0);
  expect(g.maxRight).toBeLessThanOrEqual(g.bar.right + 1);
  for (const w of g.chips) expect(w).toBeGreaterThan(0);
}

async function open(page: Page, url: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(url);
}

// what the rule says about a bar as it is drawn now: the width the row needs, the room there is, and what shows
async function fit(page: Page, scope: string) {
  return page.evaluate((sel) => {
    const bar = document.querySelector<HTMLElement>(sel)!;
    const [search, slot] = [...bar.children].filter((c) => c.getClientRects().length > 0) as HTMLElement[];
    const css = getComputedStyle(bar);
    const width = slot.style.width;
    const flex = slot.style.flex;
    slot.style.flex = "none";
    slot.style.width = "max-content";
    const need = slot.getBoundingClientRect().width;
    slot.style.width = width;
    slot.style.flex = flex;
    const chips = slot.querySelector<HTMLElement>('[data-filter-chips] [role="group"]')!;
    const right = bar.getBoundingClientRect().right;
    const shown = [...slot.querySelectorAll<HTMLElement>("button")].filter((e) => getComputedStyle(e).visibility === "visible" && e.getClientRects().length > 0);
    return {
      need,
      inner: bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight),
      search: search.getBoundingClientRect().width,
      oneRow: slot.getBoundingClientRect().y < search.getBoundingClientRect().bottom,
      height: bar.getBoundingClientRect().height,
      chipsOver: chips.scrollWidth - chips.clientWidth,
      spill: Math.max(...shown.filter((e) => !chips.contains(e)).map((e) => e.getBoundingClientRect().right - right)),
    };
  }, `${scope} ${BAR}`.trim());
}

// 16rem of search and the 12px gap
const SEARCH = 16 * 16 + 12;

function expectExact(g: Awaited<ReturnType<typeof fit>>, at: string) {
  // one row exactly while it all fits (a pixel of rounding either way)
  if (g.need + SEARCH < g.inner - 1) expect(g.oneRow, `${at}: ${g.need} + ${SEARCH} fits ${g.inner}`).toBe(true);
  if (g.need + SEARCH > g.inner + 1) expect(g.oneRow, `${at}: ${g.need} + ${SEARCH} passes ${g.inner}`).toBe(false);
  if (g.oneRow) {
    expect(Math.abs(g.search - 16 * 16), at).toBeLessThan(2);
    expect(g.chipsOver, `${at}: chips cut`).toBeLessThanOrEqual(1);
    expect(g.spill, `${at}: a control passes the bar`).toBeLessThanOrEqual(1);
  }
}

const VIEWPORTS = [1024, 1100, 1180, 1280, 1366, 1440, 1536, 1680, 1920, 2200];

for (const collapsed of [false, true]) {
  test(`/demo/sticky-list/, sidebar ${collapsed ? "closed" : "open"}: 1024px up, idle, filtered and selecting`, async ({ page }) => {
    await open(page, "/demo/sticky-list/?search=bar", 1440);
    const bar = page.locator(BAR);
    await bar.locator("[data-field-frame]").waitFor();
    if (collapsed) await page.getByRole("button", { name: "Thu gọn menu" }).click();
    const seen = new Set<boolean>();
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 900 });
      const idle = await fit(page, "");
      expectExact(idle, `${width}px idle`);
      seen.add(idle.oneRow);
      // filtered: both chips on, the longest sort
      await bar.getByRole("button", { name: "Trạng thái" }).click();
      await page.getByRole("checkbox", { name: "Đang xử lý" }).check({ force: true });
      await page.keyboard.press("Escape");
      await bar.getByRole("button", { name: /^Hộp thư/ }).click();
      await page.getByRole("menuitemradio", { name: "Bán hàng" }).click();
      await expect(bar.getByRole("button", { name: "Xoá lọc" })).toBeVisible();
      const filtered = await fit(page, "");
      // list pages show their checkboxes by default (C-087, C-171): the first tick starts selecting (the "Chọn" button is the
      // opt-in `checkboxes: false`, guarded by the fixture tests below)
      await page.locator("tbody").getByRole("checkbox").first().check({ force: true });
      await expect(bar.locator("[data-selection-bar]")).toBeVisible();
      const ticked = await fit(page, "");
      await page.locator("tbody").getByRole("checkbox").nth(1).check({ force: true });
      const selecting = await fit(page, "");
      for (const [state, g] of Object.entries({ filtered, selecting, ticked })) {
        expectExact(g, `${width}px ${state}`);
        expect(Math.abs(g.need - idle.need), `${width}px ${state}: the row's width`).toBeLessThan(1);
        expect(Math.abs(g.height - idle.height), `${width}px ${state}: the bar's height`).toBeLessThan(1);
      }
      await bar.getByRole("button", { name: "Xong", exact: true }).click();
      await bar.getByRole("button", { name: "Xoá lọc" }).click();
    }
    expect(seen.has(true)).toBe(true);
    if (!collapsed) expect(seen.size).toBe(2);
  });
}

// each fixture bar at every width around its threshold: page views, only "Chọn" on the right, a bulk action with no icon,
// `inline`, a row with its own `w-full`, the English locale, long values
for (const id of ["full", "plain", "select-only", "no-icon", "inline", "w-full", "english"]) {
  const [select, done] = id === "english" ? ["Select", "Done"] : ["Chọn", "Xong"];
  // the light theme and the other control tiers change sizes, not the rule (touch sizes are phones only, below lg)
  for (const [theme, size] of id === "full" ? [["dark", "regular"], ["light", "small"], ["light", "large"]] : [["dark", "regular"]]) {
    test(`fixture ${id} (${theme}, ${size}): the same rows idle, filtered and selecting at every bar width`, async ({ page }) => {
      await open(page, FIXTURE, 1600);
      await page.evaluate(([t, c]) => {
        document.documentElement.setAttribute("data-theme", t);
        document.documentElement.setAttribute("data-control-size", c);
      }, [theme, size]);
      const scope = page.getByTestId(id);
      const bar = scope.locator(BAR);
      await bar.locator("[data-field-frame]").waitFor();
      await page.waitForLoadState("networkidle");
      const selector = `[data-testid="${id}"]`;
      const measure = async () => {
        const out = [];
        for (let w = 500; w <= 1500; w += 25) {
          await bar.evaluate((el, px) => ((el as HTMLElement).style.width = `${px}px`), w);
          const g = await fit(page, selector);
          expectExact(g, `${id} ${w}px`);
          out.push(g);
        }
        return out;
      };
      const idle = await measure();
      expect(new Set(idle.map((g) => g.oneRow)).size).toBe(2);
      const same = (states: Awaited<ReturnType<typeof measure>>, state: string) => {
        // the same boxes in every state, whatever the font or the count: not even a fraction of a pixel apart
        expect(Math.abs(states[0].need - idle[0].need), `${state}: the row's width`).toBeLessThan(0.05);
        expect(states.map((g) => g.oneRow), state).toEqual(idle.map((g) => g.oneRow));
      };
      await scope.getByRole("button", { name: "Lọc", exact: true }).click();
      await scope.getByRole("button", { name: "Đổi thứ tự" }).click();
      same(await measure(), "filtered");
      await bar.getByRole("button", { name: select, exact: true }).click();
      same(await measure(), "selecting");
      await scope.getByRole("button", { name: "Đánh dấu dòng" }).click();
      same(await measure(), "ticked");
      await scope.getByRole("button", { name: "Đánh dấu nhiều" }).click();
      await expect(bar.getByRole("button", { name: done, exact: true })).toBeVisible();
      same(await measure(), "12345 ticked");
    });
  }
}

test("options that load late leave the row's width alone", async ({ page }) => {
  await open(page, FIXTURE, 1600);
  const scope = page.getByTestId("late");
  await scope.locator(`${BAR} [data-field-frame]`).waitFor();
  await page.waitForLoadState("networkidle");
  const before = await fit(page, '[data-testid="late"]');
  await scope.getByRole("button", { name: "Tải lựa chọn" }).click();
  await expect(scope.getByRole("button", { name: "Hộp thư: Tất cả" })).toBeEnabled();
  expect(Math.abs((await fit(page, '[data-testid="late"]')).need - before.need)).toBeLessThan(1);
});

test("in the bar: fixed chips with the full text in title, icon buttons keep their names", async ({ page }) => {
  await open(page, FIXTURE, 1600);
  const scope = page.getByTestId("full");
  const bar = scope.locator(BAR);
  await bar.locator("[data-field-frame]").waitFor();
  await page.waitForLoadState("networkidle");
  await scope.getByRole("button", { name: "Lọc", exact: true }).click();
  const chips = bar.locator('[data-filter-chips] button[title]:not([title="Xoá lọc"]), [data-filter-chips] button:has(span[title])');
  await expect(chips).toHaveCount(2);
  // a multi chip is cut at 160px, a single one ("label: option") at 224px
  expect([(await chips.nth(0).boundingBox())!.width, (await chips.nth(1).boundingBox())!.width]).toEqual([160, 224]);
  await expect(bar.getByTitle("Đang xử lý, chờ khách xác nhận lại địa chỉ giao hàng")).toBeVisible();
  const clear = bar.getByRole("button", { name: "Xoá lọc" });
  expect((await clear.boundingBox())!.width).toBeLessThan(40);
  await bar.getByRole("button", { name: "Chọn", exact: true }).click();
  await scope.getByRole("button", { name: "Đánh dấu dòng" }).click();
  const bulk = bar.getByRole("button", { name: "Đánh dấu đã gửi" });
  await expect(bulk).toHaveAttribute("title", "Đánh dấu đã gửi");
  expect((await bulk.boundingBox())!.width).toBeLessThan(40);
  // without an icon the action keeps its text
  const plain = page.getByTestId("no-icon").locator(BAR);
  await plain.getByRole("button", { name: "Chọn", exact: true }).click();
  expect((await plain.getByRole("button", { name: "Đánh dấu đã gửi" }).boundingBox())!.width).toBeGreaterThan(80);
});

test("keyboard: hidden controls take no focus, and selection mode keeps it", async ({ page }) => {
  await open(page, FIXTURE, 1600);
  const bar = page.getByTestId("full").locator(BAR);
  await bar.locator("[data-field-frame]").waitFor();
  await page.waitForLoadState("networkidle");
  const walk = async () => {
    const names: string[] = [];
    await bar.locator("input").focus();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return el.closest('[data-testid="full"] [data-sticky-bar]') ? el.getAttribute("aria-label") || el.textContent!.trim() : null;
      });
      if (name === null) break;
      names.push(name);
    }
    return names;
  };
  const idle = await walk();
  expect(idle).toContain("Chọn");
  for (const hidden of ["Xong", "Xoá lọc", "Đánh dấu đã gửi"]) expect(idle).not.toContain(hidden);
  await expect(bar.getByRole("button", { name: "Xong" })).toHaveCount(0); // not announced either

  await bar.getByRole("button", { name: "Chọn", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { name: "Xong" })).toBeFocused();
  const selecting = await walk();
  expect(selecting).toContain("Xong");
  for (const hidden of ["Chọn", "Sắp xếp: Mới nhất"]) expect(selecting).not.toContain(hidden);
  await expect(bar.getByRole("button", { name: "Chọn", exact: true })).toHaveCount(0);

  await bar.getByRole("button", { name: "Xong" }).focus();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { name: "Chọn", exact: true })).toBeFocused();
});

for (const width of [768, 1023]) {
  test(`in the bar at ${width}px: only the controls of the current state take a box`, async ({ page }) => {
    await open(page, FIXTURE, width);
    const scope = page.getByTestId("full");
    const bar = scope.locator(BAR);
    await bar.locator("[data-field-frame]").waitFor();
    await page.waitForLoadState("networkidle");
    const done = bar.locator('button:text-is("Xong")');
    const clear = bar.locator(`button[title="Xoá lọc"]`);
    const select = bar.getByRole("button", { name: "Chọn", exact: true }); // not the hidden sizer that keeps the row's width
    const sort = bar.locator('button[aria-label^="Sắp xếp"]');
    for (const shown of [select, sort]) await expect(shown).toBeVisible();
    for (const hidden of [done, clear]) await expect(hidden).toBeHidden();
    await select.click();
    await expect(done).toBeVisible();
    for (const hidden of [select, sort]) await expect(hidden).toBeHidden();
  });
}

test("in the bar: an open sort or overflow menu closes when selection starts or ends from code", async ({ page }) => {
  await open(page, FIXTURE, 1600);
  const scope = page.getByTestId("full");
  const bar = scope.locator(BAR);
  await bar.locator("[data-field-frame]").waitFor();
  await page.waitForLoadState("networkidle");
  // element.click(): no pointer goes down outside the menu, as when the app's own code changes the selection
  const fromCode = (name: string) => scope.getByRole("button", { name }).evaluate((el) => (el as HTMLElement).click());
  await bar.getByRole("button", { name: /^Sắp xếp/ }).click();
  await expect(page.getByRole("menu")).toHaveCount(1);
  await fromCode("Đánh dấu dòng");
  await expect(bar.getByRole("button", { name: "Xong" })).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await bar.getByRole("button", { name: "Thao tác khác" }).click();
  await expect(page.getByRole("menu")).toHaveCount(1);
  await bar.getByRole("button", { name: "Xong" }).evaluate((el) => (el as HTMLElement).click());
  await expect(page.getByRole("menu")).toHaveCount(0);
});

// the list-page example (views, sort, Chọn, view switch) in its docs preview: one list, so its search is the route header's icon
// (round 114d, F1: a SearchPill of a StickyContextBar under AppShell's header) and the bar is the filter row alone; nothing passes
// the bar, the chips keep a width
for (const width of [1024, 1280, 1440]) {
  test(`list-page example at ${width}px: the bar is the filter row, nothing passes it, the chips keep a width`, async ({ page }) => {
    await open(page, "/components/list-page/", width);
    const scope = '[data-example="list-page/page"]';
    await page.locator(`${scope} ${BAR}`).scrollIntoViewIfNeeded();
    await expect(page.locator(`${scope} ${BAR} [data-field-frame]`)).toHaveCount(0);
    await expect(page.locator("[data-route-search] button[aria-expanded]")).toBeVisible();
    const g = await page.evaluate((sel) => {
      const bar = document.querySelector<HTMLElement>(sel)!;
      const controls = [...bar.querySelectorAll("button, input")].filter((e) => {
        const scroller = e.closest(".overflow-x-auto");
        return e.getClientRects().length > 0 && !(scroller && bar.contains(scroller));
      });
      return {
        scrolls: bar.scrollWidth - bar.clientWidth,
        right: bar.getBoundingClientRect().right,
        maxRight: Math.max(...controls.map((e) => e.getBoundingClientRect().right)),
        chips: [...bar.querySelectorAll("[data-filter-chips]")].filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect().width),
      };
    }, `${scope} ${BAR}`);
    expect(g.chips.length).toBe(1);
    expect(g.scrolls).toBeLessThanOrEqual(0);
    expect(g.maxRight).toBeLessThanOrEqual(g.right + 1);
    for (const w of g.chips) expect(w).toBeGreaterThan(0);
  });
}

/** Scrolls the page past the bar's place, so the browser sticks it. */
async function stick(page: Page) {
  await pinReady(page);
  const pin = await stickAt(page);
  await page.evaluate((y) => { document.getElementById("main")!.scrollTop = y; }, pin + 100);
  await expect(page.locator(BAR)).toHaveAttribute("data-stuck", "");
}

test("the stuck bar keeps the one row: the search and the slot keep their place", async ({ page }) => {
  await open(page, "/demo/sticky-list/?search=bar", 1280, 600);
  const before = await geometry(page);
  await stick(page);
  await page.locator(`${BAR} input`).first().focus();
  await page.waitForTimeout(300);
  const after = await geometry(page);
  for (const g of [before, after]) expectOneRow(g);
  expect(Math.abs(after.first.x - before.first.x)).toBeLessThan(2);
  expect(Math.abs(after.rest[0].x - before.rest[0].x)).toBeLessThan(2);
});

test("stuck without focus: the actions share the search's 16rem, the filters do not move", async ({ page }) => {
  await open(page, "/demo/sticky-list/?search=bar", 1280, 600);
  const before = await geometry(page);
  await stick(page);
  const actions = page.locator(BAR).getByRole("button", { name: /thao tác|actions/i });
  await expect(actions).toBeVisible();
  await page.waitForTimeout(500);
  const g = await geometry(page);
  expectOneRow(g);
  expectInside(g);
  const button = (await actions.boundingBox())!;
  expect(g.pill.w).toBeLessThan(before.pill.w - button.width);
  expect(button.x).toBeGreaterThan(g.pill.right - 1);
  expect(button.x + button.width).toBeLessThanOrEqual(g.first.right + 1);
  expect(Math.abs(g.rest[0].x - before.rest[0].x)).toBeLessThan(2);
});

test("a search whose slot is hidden fills the whole row, without a resize", async ({ page }) => {
  await open(page, "/demo/sticky-list/?search=bar", 1280, 700);
  await geometry(page);
  await page.evaluate((sel) => {
    for (const c of [...document.querySelector(sel)!.children].slice(1)) (c as HTMLElement).style.display = "none";
  }, BAR);
  const g = await geometry(page);
  expect(g.first.w).toBeGreaterThan(g.inner - 2);
});

for (const width of [820, 768, 390, 320]) {
  test(`list page at ${width}px: stacked, the search fills the row`, async ({ page }) => {
    await open(page, "/demo/sticky-list/?search=bar", width);
    const g = await geometry(page);
    expect(g.pill.w).toBeGreaterThan(g.bar.w * 0.8);
  });
}
