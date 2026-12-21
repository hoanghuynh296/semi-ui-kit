// C-180: a detail panel's header from md (ReaderHeader, DetailOverlay). At rest the whole title, however long, beside the
// panel's actions; once the content scrolls, one line with … in a row that never resizes. A narrow panel draws the main
// action as its icon, or moves it into ⋯. Phones: phone-headers.spec.ts. Fixture: app/demo/detail-title.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

const TOUCH = [{ width: 820, height: 1180 }, { width: 1180, height: 820 }];
const MOUSE = [{ width: 1280, height: 800 }, { width: 1440, height: 900 }];
/** Pane widths, and whether the labelled action still leaves the title 240px. */
const PANES = [[352, false], [412, false], [520, true], [676, true]] as const;

async function open(browser: Browser, query: string, viewport = MOUSE[0], touch = false, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion });
  const page = await context.newPage();
  await page.goto(`/demo/detail-title/${query}`);
  return page;
}
const box = async (l: Locator) => (await l.boundingBox())!;
const pane = (p: Page) => p.locator("[data-reader-pane]");
const header = (p: Page) => p.locator("[data-reader-header]");
const heading = (p: Page) => p.locator("[data-reader-title] h2");
const copy = (p: Page) => header(p).locator("[data-bar-title]");
/** What fades: the header copy's first line (title, and the state mark where there is one). */
const line = (head: Locator) => head.locator("[data-bar-lines] > span").first();
const actions = (p: Page) => header(p).locator("[data-reader-actions]");
const scroll = (l: Locator, y: number) => l.evaluate((el, top) => void (el.scrollTop = top), y);
const resize = (p: Page, width: number) => pane(p).evaluate((el: HTMLElement, w) => void Object.assign(el.style, { width: `${w}px`, justifySelf: "start" }), width);

/** Level-2 headings as assistive technology has them. */
async function headings(p: Page) {
  const c = await p.context().newCDPSession(p);
  const { nodes } = (await c.send("Accessibility.getFullAXTree")) as { nodes: { ignored: boolean; role?: { value: string }; properties?: { name: string; value: { value: unknown } }[] }[] };
  await c.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === "heading" && n.properties?.some((x) => x.name === "level" && x.value.value === 2)).length;
}

/** Whole, clear of the actions, its first line on their row. */
async function atRest(p: Page, title: Locator, beside: Locator) {
  const shape = await title.evaluate((el) => {
    const s = getComputedStyle(el);
    return { clamp: s.webkitLineClamp, cut: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, line: parseFloat(s.lineHeight), pad: parseFloat(s.paddingTop) };
  });
  expect(shape.clamp).toBe("none");
  expect(shape.cut).toBe(false);
  const [t, a] = [await box(title), await box(beside)];
  expect(t.x + t.width).toBeLessThanOrEqual(a.x);
  expect(Math.abs(t.y + shape.pad + shape.line / 2 - (a.y + a.height / 2))).toBeLessThanOrEqual(3);
  await expect(p.locator("[data-title-toggle]")).toHaveCount(0);
}

for (const [width, labelled] of PANES)
  test(`ReaderHeader, a 160-character title in a ${width}px pane: whole beside the actions, one line once scrolled`, async ({ browser }) => {
    const page = await open(browser, "?open=1");
    await expect(heading(page)).toHaveText(/^.{160}$/);
    await resize(page, width);
    const reply = actions(page).getByRole("button", { name: "Trả lời" });
    // narrow: the icon alone, the label still its name and tooltip
    await expect(reply).toHaveText(labelled ? "Trả lời" : "");
    if (!labelled) await expect(reply).toHaveAttribute("title", "Trả lời");
    await expect(line(header(page))).toHaveCSS("opacity", "0");
    await atRest(page, heading(page), actions(page));
    const [p, a, h] = [await box(pane(page)), await box(actions(page)), await box(header(page))];
    expect(p.x + p.width - (a.x + a.width)).toBeLessThanOrEqual(22);
    expect(h.height).toBe(56);
    expect(await headings(page)).toBe(1);

    await scroll(pane(page), 300);
    await expect(line(header(page))).toHaveCSS("opacity", "1");
    await expect(copy(page)).toHaveCSS("text-overflow", "ellipsis");
    await expect(copy(page)).toHaveCSS("white-space", "nowrap");
    expect(await copy(page).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(header(page).locator("[data-bar-sub]")).toHaveText("Gia vị Tây Nguyên · 09:12");
    // nothing moved or grew
    expect(await box(header(page))).toEqual(h);
    expect(await box(actions(page))).toEqual(a);
    expect((await box(copy(page))).x + (await box(copy(page))).width).toBeLessThanOrEqual(a.x);
    expect(await headings(page)).toBe(1);

    await scroll(pane(page), 0);
    await expect(line(header(page))).toHaveCSS("opacity", "0");
    await page.context().close();
  });

test("ReaderHeader: the narrow action comes back with its label when the pane widens", async ({ browser }) => {
  const page = await open(browser, "?open=1");
  const reply = actions(page).getByRole("button", { name: "Trả lời" });
  await resize(page, 360);
  await expect(reply).toHaveText("");
  await resize(page, 700);
  await expect(reply).toHaveText("Trả lời");
  await page.context().close();
});

test("ReaderHeader: an action without an icon goes into ⋯ in a narrow pane", async ({ browser }) => {
  const page = await open(browser, "?open=1&action=plain");
  await resize(page, 676);
  await expect(actions(page).getByRole("button", { name: "Trả lời" })).toBeVisible();
  await resize(page, 352);
  await expect(actions(page).getByRole("button")).toHaveCount(1);
  await actions(page).getByRole("button", { name: "Thao tác khác" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Trả lời", "Lưu trữ"]);
  await page.getByRole("menuitem", { name: "Trả lời" }).click();
  await expect(page.locator("[data-sent]")).toHaveText("Trả lời");
  await page.context().close();
});

for (const viewport of [...TOUCH, ...MOUSE])
  test(`ReaderHeader and DetailOverlay at ${viewport.width}x${viewport.height}: at rest, then scrolled`, async ({ browser }) => {
    const touch = TOUCH.includes(viewport);
    const page = await open(browser, "?open=1", viewport, touch);
    await atRest(page, heading(page), actions(page));
    const h = await box(header(page));
    await scroll(pane(page), 300);
    await expect(line(header(page))).toHaveCSS("opacity", "1");
    expect(await box(header(page))).toEqual(h);
    // the buttons take the pointer in both states
    await actions(page).getByRole("button", { name: "Trả lời" }).click();
    await expect(page.locator("[data-sent]")).toHaveText("Trả lời");

    await page.goto("/demo/detail-title/?quick=1");
    const dialog = page.getByRole("dialog");
    const head = dialog.locator("[data-detail-header]");
    const title = dialog.locator("[data-detail-title] h2");
    const main = dialog.locator("[data-detail-scroll]").first();
    const close = head.getByRole("button", { name: "Đóng" });
    await expect(line(head)).toHaveCSS("opacity", "0");
    await atRest(page, title, head.locator("[data-detail-nav]"));
    expect((await box(title)).x).toBeGreaterThanOrEqual((await box(close)).x + (await box(close)).width);
    const rest = await box(head);
    expect(rest.height).toBe(56);
    expect(await headings(page)).toBe(1);
    // one scroller below lg, the main column from lg
    await dialog.evaluate((d) => d.querySelectorAll<HTMLElement>("*").forEach((el) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === "auto" && (el.scrollTop = 300)));
    await expect(main).toBeVisible();
    await expect(line(head)).toHaveCSS("opacity", "1");
    await expect(head.locator("[data-bar-sub]")).toHaveText("Gia vị Tây Nguyên · 09:12");
    expect(await box(head)).toEqual(rest);
    expect(await headings(page)).toBe(1);
    await close.click();
    await expect(dialog).toBeHidden();
    await page.context().close();
  });

test("ReaderHeader: a thread that opens at its newest message starts on one line", async ({ browser }) => {
  const page = await open(browser, "?open=1&thread=1");
  await expect(line(header(page))).toHaveCSS("opacity", "1");
  expect(await pane(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(300);
  expect((await box(header(page))).height).toBe(56);
  await page.context().close();
});

test("ReaderHeader on a page that scrolls: the row sticks under the bar at one height", async ({ browser }) => {
  // narrower than the split: the reader is part of the page, and the page scrolls
  const page = await open(browser, "?open=1&page=1", { width: 780, height: 700 });
  await atRest(page, heading(page), actions(page));
  await page.mouse.move(390, 500);
  await page.mouse.wheel(0, 600);
  await expect(line(header(page))).toHaveCSS("opacity", "1");
  expect((await box(header(page))).height).toBe(56);
  await expect(actions(page).getByRole("button", { name: "Trả lời" })).toBeInViewport();
  await page.context().close();
});

test("ReaderHeader with the list hidden by the width: Back beside the title, and it works", async ({ browser }) => {
  const page = await open(browser, "?open=1", { width: 900, height: 700 });
  await page.locator("[data-list-reader]").evaluate((el: HTMLElement) => void (el.style.width = "600px"));
  const back = header(page).getByRole("button", { name: "Về danh sách" });
  await expect(back).toBeVisible();
  await expect.poll(async () => (await box(heading(page))).x - ((await box(back)).x + (await box(back)).width)).toBeGreaterThanOrEqual(0);
  await atRest(page, heading(page), actions(page));
  await back.click();
  await expect(header(page)).toHaveCount(0);
  await page.context().close();
});

for (const reducedMotion of ["reduce", "no-preference"] as const)
  test(`the crossfade ${reducedMotion === "reduce" ? "is off under reduced motion" : "changes opacity and colour only"}`, async ({ browser }) => {
    const page = await open(browser, "?open=1", MOUSE[0], false, reducedMotion);
    const moves = await header(page).evaluate((el) => [el, el.querySelector("[data-bar-lines] > span")!].map((e) => getComputedStyle(e).transitionProperty));
    expect(moves).toEqual(reducedMotion === "reduce" ? ["all", "all"] : ["background-color, border-color", "opacity"]);
    expect(await header(page).evaluate((el) => getComputedStyle(el).transitionDuration)).toMatch(reducedMotion === "reduce" ? /^0s$/ : /^0\.\d+s/);
    await page.context().close();
  });
