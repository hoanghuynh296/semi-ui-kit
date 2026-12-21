// #385: FilterChipRow `inline` shows one filter's options (at most 10) on the row: segmented or chips, state in the URL,
// keyboard, one row at any width, the usual chip above the limit (tests/prerender-app/app/inline-filter).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/inline-filter`;
const row = (page: Page, id: string) => page.getByTestId(id).locator('[data-semi="FilterChipRow"]');
const bar = (page: Page, id: string) => page.getByTestId(id).locator("[data-sticky-bar]");

async function open(page: Page, width = 1280, query = "") {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(URL + query);
  await expect(row(page, "seg").getByRole("radiogroup")).toBeVisible();
}

test("single, up to 5 options: a segmented control; arrows move, Enter picks, one history entry, All clears", async ({ page }) => {
  await open(page);
  const group = row(page, "seg").getByRole("radiogroup", { name: "Trạng thái" });
  const all = group.getByRole("radio", { name: "Tất cả" });
  await expect(all).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("seg").getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await expect(all).toBeFocused();
  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(/seg\./); // manual activation: arrows only move
  await expect(group.getByRole("radio", { name: "Đóng gói" })).toBeFocused();
  expect(await group.getByRole("radio", { name: "Đóng gói" }).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?seg\.seg=packing$/);
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
  await page.keyboard.press("Home");
  await page.keyboard.press("Space");
  await expect(page).not.toHaveURL(/seg\./);
  await page.goBack();
  await expect(group.getByRole("radio", { name: "Đóng gói" })).toHaveAttribute("aria-checked", "true");
  await row(page, "seg").getByRole("button", { name: "Xoá lọc" }).click();
  await expect(all).toHaveAttribute("aria-checked", "true");
});

test("single, 6 to 10 options: one-of-N chips operated with Space and Enter", async ({ page }) => {
  await open(page);
  const group = row(page, "one").getByRole("group", { name: "Kho", exact: true });
  const chip = (name: string) => group.getByRole("button", { name, exact: true });
  await expect(chip("Tất cả")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("one").getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await expect(chip("Tất cả")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/\?one\.one=v1$/);
  await page.keyboard.press("Tab");
  await expect(chip("Kho 2")).toBeFocused();
  expect(await chip("Kho 2").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?one\.one=v2$/);
  await expect(chip("Kho 1")).toHaveAttribute("aria-pressed", "false");
  await chip("Tất cả").press("Enter");
  await expect(page).not.toHaveURL(/one\./);
});

test("multi: a toggle chip per option, kept in the options' order in the URL; Xoá lọc resets", async ({ page }) => {
  await open(page);
  const chip = (name: string) => row(page, "multi").getByRole("button", { name, exact: true });
  await chip("Kênh 3").press("Space");
  await chip("Kênh 1").press("Enter");
  await expect(page).toHaveURL(/\?multi\.multi=v1&multi\.multi=v3$/);
  await chip("Kênh 3").press("Enter");
  await expect(page).toHaveURL(/\?multi\.multi=v1$/);
  await chip("Xoá lọc").click();
  await expect(page).not.toHaveURL(/multi\./);
});

test("10 options are inline, 11 keep the usual chip and popover", async ({ page }) => {
  await open(page);
  await expect(row(page, "ten").locator("[aria-pressed]")).toHaveCount(10);
  await expect(row(page, "over").locator("[aria-pressed]")).toHaveCount(0);
  await row(page, "over").getByRole("button", { name: "Vùng" }).click();
  await expect(page.getByRole("dialog", { name: "Vùng" }).getByRole("checkbox")).toHaveCount(11);
});

for (const width of [320, 390, 1024]) {
  test(`one row at ${width}px: no wrap, nothing past the bar, the height holds after a pick`, async ({ page }, info) => {
    await open(page, width);
    const measured: string[] = [];
    for (const id of ["seg", "one", "multi", "ten"]) {
      const m = await row(page, id).evaluate((el) => {
        const scroller = el.querySelector('[role="group"]')!;
        const items = [...scroller.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0);
        const tops = items.map((b) => Math.round(b.getBoundingClientRect().top));
        const bar = el.closest("[data-sticky-bar]")!;
        return {
          row: el.getBoundingClientRect().width,
          height: el.getBoundingClientRect().height,
          view: scroller.clientWidth,
          content: scroller.scrollWidth,
          lines: Math.max(...tops) - Math.min(...tops),
          spill: bar.scrollWidth - bar.clientWidth,
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      measured.push(`${id}: row ${Math.round(m.row)}x${Math.round(m.height)}, choices ${m.content}px in ${m.view}px`);
      expect(m.lines, id).toBeLessThanOrEqual(8); // one line (the Xoá lọc button and segments differ by their insets)
      expect(m.spill, id).toBeLessThanOrEqual(0);
      expect(m.page, id).toBeLessThanOrEqual(0);
      if (width === 1024) expect(m.content, `${id} fits beside the search`).toBeLessThanOrEqual(m.view + 1);
    }
    info.annotations.push({ type: "widths", description: measured.join("; ") });
    console.log(`${width}px ${measured.join("; ")}`);
    const height = async (id: string) => (await bar(page, id).boundingBox())!.height;
    for (const [id, name] of [["one", "Kho 8"], ["multi", "Kênh 6"], ["ten", "Ca 10"]]) {
      const before = await height(id);
      await row(page, id).getByRole("button", { name, exact: true }).click();
      await expect(row(page, id).getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
      expect(await height(id), id).toBe(before);
    }
    const before = await height("seg");
    await row(page, "seg").getByRole("radio", { name: "Đóng gói" }).click();
    await expect(page).toHaveURL(/seg\.seg=packing/);
    expect(await height("seg"), "seg").toBe(before);
  });
}

async function selectionKeepsHeight(page: Page, id: string) {
  const height = async () => (await bar(page, id).boundingBox())!.height;
  const before = await height();
  await page.getByRole("checkbox", { name: `Đơn 1 (${id})` }).check();
  await expect(row(page, id).getByRole("status")).toBeVisible();
  expect(await height(), `${id} selecting`).toBe(before);
  return async () => {
    await row(page, id).getByRole("button", { name: "Xong" }).click();
    await expect(row(page, id).getByRole("status")).toBeHidden();
    expect(await height(), `${id} done`).toBe(before);
  };
}

for (const touch of [false, true]) {
  test.describe(`phone selection, ${touch ? "touch" : "mouse"}`, () => {
    test.use({ hasTouch: touch, isMobile: touch });
    for (const width of [320, 390]) {
      test(`at ${width}px the selection bar takes the choices' place on the same line`, async ({ page }) => {
        await open(page, width);
        await expect(page.locator('[data-semi="PhoneFilterBar"]')).toHaveCount(0);
        for (const id of ["seg", "multi"]) {
          const choice = row(page, id).locator('[role="radio"], [aria-pressed]').first();
          await expect(choice).toBeVisible();
          const done = await selectionKeepsHeight(page, id);
          await expect(choice).toBeHidden();
          const spill = await row(page, id).evaluate((el) => {
            const right = el.getBoundingClientRect().right;
            return Math.max(...[...el.querySelectorAll("[data-selection-bar] button")].map((b) => b.getBoundingClientRect().right - right));
          });
          expect(spill, id).toBeLessThanOrEqual(0.5);
          await done();
          await expect(choice).toBeVisible();
        }
      });
    }
  });
}

test("on a phone no Xoá lọc squeezes the segmented control; chips keep it", async ({ page }) => {
  await open(page, 320, "?seg.seg=new&multi.multi=v1");
  await expect(row(page, "seg").getByRole("radio", { name: "Mới" })).toHaveAttribute("aria-checked", "true");
  await expect(row(page, "seg").getByRole("button", { name: "Xoá lọc" })).toBeHidden();
  await expect(row(page, "multi").getByRole("button", { name: "Xoá lọc" })).toHaveCount(1);
});

const scrollLeft = (page: Page, id: string) => row(page, id).locator('[role="group"]').evaluate((e) => e.scrollLeft);

test("a multi pick leaves the row where it is, with the first chosen chip off the edge", async ({ page }) => {
  await open(page, 390, "?multi.multi=v1");
  const group = row(page, "multi").locator('[role="group"]');
  await group.evaluate((e) => e.scrollTo({ left: e.scrollWidth, behavior: "instant" }));
  const at = await scrollLeft(page, "multi");
  expect(at).toBeGreaterThan(50);
  for (const name of ["Kênh 6", "Kênh 5", "Kênh 6"]) {
    const chip = row(page, "multi").getByRole("button", { name, exact: true });
    await chip.click();
    await page.waitForTimeout(400); // a smooth scroll would show by now
    expect(await scrollLeft(page, "multi"), name).toBe(at);
    await expect(chip).toBeFocused();
  }
});

test("without inline a pressed chip off the edge never scrolls the row", async ({ page }) => {
  await open(page, 320, "?plain.v6=1");
  await page.getByTestId("plain").getByRole("button", { name: "Hiện" }).click();
  const chip = page.getByTestId("plain").getByRole("button", { name: "Chỉ đơn 6" });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(400);
  expect(await scrollLeft(page, "plain")).toBe(0);
});

test("a change of the option count leaves the row where it is (#411)", async ({ page }) => {
  await open(page, 390, "?grow.grow=v1");
  const group = row(page, "grow").locator('[role="group"]');
  await group.evaluate((e) => e.scrollTo({ left: e.scrollWidth, behavior: "instant" }));
  const at = await scrollLeft(page, "grow");
  expect(at).toBeGreaterThan(50);
  await page.getByTestId("grow").getByRole("button", { name: "Nhiều hơn" }).click();
  await expect(row(page, "grow").getByRole("button", { name: "Mục 9", exact: true })).toBeAttached();
  await page.waitForTimeout(400); // a smooth scroll would show by now
  expect(await scrollLeft(page, "grow")).toBe(at);
});

test("at 320px a long bulk label is cut: the count stays whole and Done stays in the row (#411)", async ({ page }) => {
  await open(page, 320);
  await page.getByRole("checkbox", { name: "Đơn 1 (seg)" }).check();
  const bulk = row(page, "seg").locator("[data-selection-bar]");
  await bulk.getByRole("button", { name: "Đóng gói" }).evaluate((el) => ((el.querySelector("span") ?? el).textContent = "Đánh dấu đã giao cho đơn vị vận chuyển"));
  const m = await row(page, "seg").evaluate((el) => {
    const count = el.querySelector('[data-selection-bar] [role="status"]')!;
    const right = el.getBoundingClientRect().right;
    return { cut: count.scrollWidth - count.clientWidth, spill: Math.max(...[...el.querySelectorAll("[data-selection-bar] button")].map((b) => b.getBoundingClientRect().right - right)) };
  });
  expect(m.cut).toBeLessThanOrEqual(0);
  expect(m.spill).toBeLessThanOrEqual(0.5);
});

test("options that load later: no popover chip first, the height holds", async ({ page }) => {
  await open(page, 390);
  const late = row(page, "late");
  await expect(late.getByRole("button")).toHaveCount(0);
  await expect(late.getByRole("radio")).toHaveCount(0);
  const before = (await late.boundingBox())!.height;
  await page.getByTestId("late").getByRole("button", { name: "Tải" }).click();
  await expect(late.getByRole("radiogroup")).toBeVisible();
  expect((await late.boundingBox())!.height).toBe(before);
});

// control size tiers (#383): the inline choices follow the row's tier, and selecting does not change the bar's height
for (const [size, px] of [["small", 28], ["regular", 34]] as const) {
  for (const width of [390, 1024]) {
    // below 640px the 44px touch floor wins in every tier (chips 44, the segmented track 44 + its 6px inset)
    const [track, chip] = width < 640 ? [50, 44] : [px, px];
    test(`${size} tier at ${width}px: the choices are ${chip}px high and the bar keeps its height`, async ({ page }) => {
      await open(page, width);
      await page.evaluate((s) => (document.documentElement.dataset.controlSize = s), size);
      const group = row(page, "seg").getByRole("radiogroup");
      await expect.poll(async () => (await group.boundingBox())!.height).toBe(track);
      expect((await row(page, "multi").getByRole("button", { name: "Kênh 1", exact: true }).boundingBox())!.height).toBe(chip);
      for (const id of ["seg", "multi"]) await (await selectionKeepsHeight(page, id))();
    });
  }
}

// the same-row layout (#429) with `inline`: beside the search while every choice and control fits, else under it; the bar has no Chọn by default, so 800px fits beside
for (const [width, beside] of [[1100, true], [700, false]] as const) {
  test(`inline in a ${width}px bar at lg: ${beside ? "one row" : "stacked"}, also while selecting`, async ({ page }) => {
    await open(page, 1280);
    await page.getByTestId("seg").evaluate((e, w) => (e.style.width = `${w}px`), width);
    const search = (await page.getByTestId("seg").locator("[data-field-frame]").boundingBox())!;
    const filters = (await row(page, "seg").boundingBox())!;
    if (beside) expect(filters.x).toBeGreaterThan(search.x + search.width - 1);
    else expect(filters.y).toBeGreaterThan(search.y + search.height - 1);
    const done = await selectionKeepsHeight(page, "seg");
    await done();
  });
}

// the same with `enterButton` (a list that hides its checkboxes) and a sort: Chọn takes room. The width where the row flips depends
// on the font metrics (CI differs from a Mac), so it is measured here by bisection, and the cases sit 100px on each side of it.
test("inline with Chọn and a sort: stacked 100px below the width where it fits beside, one row 100px above, Chọn inside the bar", async ({ page }) => {
  await open(page, 1280);
  const host = page.getByTestId("enter");
  const stacked = async (w: number) => {
    await host.evaluate((e, w) => (e.style.width = `${w}px`), w);
    const search = (await host.locator("[data-field-frame]").boundingBox())!;
    const filters = (await row(page, "enter").boundingBox())!;
    return filters.y > search.y + search.height - 1;
  };
  let [lo, hi] = [400, 1200]; // stacked at lo, beside at hi
  expect(await stacked(lo), "stacked at 400px").toBe(true);
  expect(await stacked(hi), "beside at 1200px").toBe(false);
  while (hi - lo > 4) {
    const mid = Math.round((lo + hi) / 2);
    if (await stacked(mid)) lo = mid;
    else hi = mid;
  }
  for (const [width, isStacked] of [[hi - 100, true], [hi + 100, false]] as const) {
    expect(await stacked(width), `${width}px (the row flips at ${hi}px)`).toBe(isStacked);
    const chon = (await row(page, "enter").getByRole("button", { name: "Chọn", exact: true }).boundingBox())!;
    const bar = (await host.boundingBox())!;
    expect(chon.x + chon.width, `${width}px`).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
    expect(chon.x, `${width}px`).toBeGreaterThanOrEqual(bar.x - 0.5);
  }
});

test("a shared link scrolls the chosen chip into the row on a phone", async ({ page }) => {
  await open(page, 320, "?one.one=v8");
  const chip = row(page, "one").getByRole("button", { name: "Kho 8", exact: true });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => chip.evaluate((e) => {
      const [c, s] = [e.getBoundingClientRect(), e.closest('[role="group"]')!.getBoundingClientRect()];
      return c.left >= s.left - 1 && c.right <= s.right + 1;
    }))
    .toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("on a phone the sort and Chọn leave the row to the choices; wider, they are on it (Chọn only for a list that hides its checkboxes)", async ({ page }) => {
  await open(page, 390);
  await expect(row(page, "enter").getByRole("button", { name: "Chọn", exact: true })).toBeHidden();
  await open(page, 1024);
  await expect(row(page, "enter").getByRole("button", { name: "Chọn", exact: true })).toBeVisible();
  // by default (checkboxes shown) there is no Chọn button
  await expect(row(page, "seg").getByRole("button", { name: "Chọn", exact: true })).toHaveCount(0);
});

test.describe("touch phone", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("every inline option is at least 44px high", async ({ page }) => {
    await open(page, 390);
    for (const id of ["seg", "multi"]) {
      for (const h of await row(page, id).locator('[role="radio"], [aria-pressed]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
        expect(h, id).toBeGreaterThanOrEqual(43.5);
      }
    }
  });
});
