// Round 113v (phones, 375x667): the keyboard moves only the bottom (R1), typing never scrolls the content (R2), a
// conversation opens at its newest message and follows the user's own send (R3), a message carries its state instead of a
// toast (R4), long unbroken text never breaks the layout (R5). The keyboard is an emulated visualViewport and Safari's
// pan on focus cannot be emulated: a real iPhone is UNVERIFIED.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const SIZE = { width: 375, height: 667 };
const KEYBOARD = 291;
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const REPLY = "/demo/example/list-reader/reply-shell/?open=m-1";
const THREAD = "/components/message-thread/";
const CHAT = "/components/chat-messages/";
const LONG = "GM2041VN".repeat(30);
const LONG_THREAD = `http://127.0.0.1:${PRERENDER_PORT}/message-thread?open=long`;

declare global {
  interface Window {
    __kb: (height: number) => void;
    __landed: number[];
  }
}

async function fakeViewport(page: Page) {
  await page.addInitScript(() => {
    let kb = 0;
    const vv = new EventTarget();
    Object.defineProperties(vv, {
      height: { get: () => window.innerHeight - kb },
      width: { get: () => window.innerWidth },
      offsetTop: { get: () => 0 },
      offsetLeft: { get: () => 0 },
      scale: { get: () => 1 },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
    window.__kb = (height) => {
      kb = height;
      vv.dispatchEvent(new Event("resize"));
    };
    // where a field is drawn when focus lands on it: what Safari decides its pan from
    window.__landed = [];
    window.addEventListener("focusin", (e) => window.__landed.push((e.target as HTMLElement).getBoundingClientRect().top));
  });
}

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => Object.keys(document.querySelector("button, textarea, input") ?? {}).some((k) => k.startsWith("__reactFiber$")));
}

/** An example of a doc page, scrolled to (the page only, not inside it). */
async function example(page: Page, path: string, id: string) {
  await ready(page, path);
  const ex = page.locator(`[data-example="${id}"]`);
  await ex.locator("[data-example-preview]").scrollIntoViewIfNeeded();
  return ex;
}

/** The scroller around `inside`: where it is, and how far its end is. */
const scroller = (inside: Locator) =>
  inside.evaluate((el) => {
    let p: HTMLElement | null = el as HTMLElement;
    while (p && !(/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight)) p = p.parentElement;
    return { top: Math.round(p!.scrollTop), left: Math.round(p!.scrollHeight - p!.clientHeight - p!.scrollTop), sideways: p!.scrollWidth - p!.clientWidth };
  });
const scrollTo = (inside: Locator, top: number) =>
  inside.evaluate((el, at) => {
    let p: HTMLElement | null = el as HTMLElement;
    while (p && !(/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight)) p = p.parentElement;
    p!.scrollTop = at;
  }, top);
const atEnd = (inside: Locator) => expect.poll(async () => (await scroller(inside)).left).toBeLessThanOrEqual(1);

test.use({ viewport: SIZE, hasTouch: true });

test.describe("R1: the keyboard", () => {
  test.use({ userAgent: IPHONE });

  test("a tap focuses the field drawn far up, and only the height changes, in the same event", async ({ page }) => {
    await fakeViewport(page);
    await ready(page, REPLY);
    const field = page.locator('[data-semi="ChatComposer"] textarea');
    await field.tap();
    await expect(field).toBeFocused();
    expect(await page.evaluate(() => window.__landed.at(-1))).toBeLessThan(0);
    await expect.poll(() => field.evaluate((el: HTMLElement) => el.style.transform)).toBe("");
    // no frame between the keyboard's size and the screen's
    const shell = await page.evaluate((h) => {
      window.__kb(h);
      const r = document.querySelector("[data-app-shell]")!.getBoundingClientRect();
      return [r.top, r.height];
    }, KEYBOARD);
    expect(shell).toEqual([0, SIZE.height - KEYBOARD]);
    const box = (await field.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(SIZE.height - KEYBOARD);
    // the keyboard up, a tap stays the browser's (the caret goes where the finger is)
    await field.tap();
    await expect(field).toBeFocused();
  });

  test("a modal's field and a full-screen chat's do the same", async ({ page }) => {
    await fakeViewport(page);
    await ready(page, "/components/modal/");
    await page.locator('[data-example="modal/basic"]').getByRole("button", { name: "Cấu hình in" }).click();
    const dialog = page.getByRole("dialog", { name: "Cấu hình in nâng cao" });
    const input = dialog.getByRole("textbox", { name: "Độ dày lớp" });
    await input.tap();
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => window.__landed.at(-1))).toBeLessThan(0);
    await page.evaluate((h) => window.__kb(h), KEYBOARD);
    expect(Math.round((await dialog.boundingBox())!.y)).toBe(0);

    await page.evaluate(() => window.__kb(0));
    await ready(page, "/components/ai-chat/");
    await page.locator('[data-example="ai-chat/over-modal"]').getByRole("button", { name: "Mở lỗi máy in" }).click();
    await page.getByRole("button", { name: "Hỏi AI về lỗi này" }).click();
    const ask = page.getByRole("dialog", { name: "Trợ lý AI" }).locator("textarea");
    await ask.tap();
    await expect(ask).toBeFocused();
    expect(await page.evaluate(() => window.__landed.at(-1))).toBeLessThan(0);
  });

  // round 113y, measured on an iOS 26 Simulator: a tap from one field to the next with the keyboard up panned the
  // document (scrollY 73 / 300), and a blur released the screen to full height until the next focus raised it again
  test("the keyboard up, the next field is held too, and a blur never releases the screen until the keyboard leaves", async ({ page }) => {
    await fakeViewport(page);
    await ready(page, "/components/modal/");
    await page.locator('[data-example="modal/basic"]').getByRole("button", { name: "Cấu hình in" }).click();
    const dialog = page.getByRole("dialog", { name: "Cấu hình in nâng cao" });
    const first = dialog.getByRole("textbox", { name: "Tốc độ lớp đầu" });
    const next = dialog.getByRole("textbox", { name: "Độ dày lớp" });
    await first.tap();
    await page.evaluate((h) => window.__kb(h), KEYBOARD);
    const height = async () => Math.round((await dialog.boundingBox())!.height);
    expect(await height()).toBe(SIZE.height - KEYBOARD);
    // a tap on the next field stays the browser's, and its focus is drawn far up like the first
    await next.tap();
    await expect(next).toBeFocused();
    expect(await page.evaluate(() => window.__landed.at(-1))).toBeLessThan(0);
    expect(await height()).toBe(SIZE.height - KEYBOARD);
    // blur, then a frame and more: still as tall as what the keyboard leaves, and so after the next focus
    await next.evaluate((el: HTMLElement) => el.blur());
    await page.waitForTimeout(300);
    expect(await height()).toBe(SIZE.height - KEYBOARD);
    await first.focus();
    await page.waitForTimeout(100);
    expect(await height()).toBe(SIZE.height - KEYBOARD);
    // the keyboard leaving is what releases it
    await first.evaluate((el: HTMLElement) => el.blur());
    await page.evaluate(() => window.__kb(0));
    await expect.poll(height).toBe(SIZE.height);
  });
});

for (const [name, path, id] of [
  ["in an app", REPLY, ""],
  ["in a reader", "/components/list-reader/?ticket=t-1", "list-reader/reply"],
  ["a thread of its own", THREAD, "message-thread/thread"],
]) {
  test(`R2: typing in the reply box never scrolls the thread (${name})`, async ({ page }) => {
    // short enough that every thread scrolls
    await page.setViewportSize({ width: SIZE.width, height: 420 });
    const root = id ? await example(page, path, id) : (await ready(page, path), page);
    const composer = root.locator('[data-semi="ChatComposer"]');
    const field = composer.locator("textarea");
    await composer.scrollIntoViewIfNeeded();
    const send = async (text: string) => {
      await field.fill(text);
      await field.press("Enter");
    };
    // a thread long enough to scroll, whatever the example starts with
    for (let i = 0; i < 6; i++) await send(`Dạ vâng ${i}`);
    await field.click();
    await atEnd(composer);
    for (const at of ["end", "middle"]) {
      if (at === "middle") await scrollTo(composer, 40);
      await page.waitForTimeout(100);
      const before = (await scroller(composer)).top;
      await field.pressSequentially("chào bạn");
      expect((await scroller(composer)).top).toBe(before);
    }
    // a second and third line, scrolled up: still where it was
    await field.press("Shift+Enter");
    await field.pressSequentially("hai");
    await field.press("Shift+Enter");
    await field.pressSequentially("ba");
    expect((await scroller(composer)).top).toBe(40);
    // at the end the newest message stays above the growing box
    await scrollTo(composer, 100_000);
    await page.waitForTimeout(100);
    await field.press("Shift+Enter");
    await field.pressSequentially("bốn");
    await atEnd(composer);
  });
}

test("R2: a growing field does not move a ChatList read from the middle", async ({ page }) => {
  await ready(page, CHAT);
  const ex = page.locator('[data-example="chat-messages/compose"]');
  const field = ex.locator("textarea");
  for (let i = 0; i < 12; i++) {
    await field.fill(`Ghi chú ${i}`);
    await field.press("Enter");
  }
  const log = ex.getByRole("log");
  const mine = log.getByText("Ghi chú 11");
  await scrollTo(mine, 60);
  await page.waitForTimeout(100);
  await field.press("a");
  await field.press("Shift+Enter");
  await field.press("b");
  await field.press("Shift+Enter");
  await field.pressSequentially("c d e");
  expect((await scroller(mine)).top).toBe(60);
  // at the end, three lines in the box: the list stays there (a field measured collapsed let it slip back)
  await scrollTo(mine, 100_000);
  await page.waitForTimeout(100);
  await field.pressSequentially("fgh");
  await page.waitForTimeout(100);
  await atEnd(mine);
  await expect(ex.getByRole("button", { name: "Xuống tin nhắn mới nhất" })).toHaveCount(0);
});

test("R3: a ChatList goes to the user's own message after a send, wherever they were", async ({ page }) => {
  await ready(page, CHAT);
  const ex = page.locator('[data-example="chat-messages/compose"]');
  const field = ex.locator("textarea");
  const send = async (text: string) => {
    await field.fill(text);
    await field.press("Enter");
  };
  for (let i = 0; i < 12; i++) await send(`Ghi chú ${i}`);
  const first = ex.getByRole("log").getByText("Ghi chú 0");
  await scrollTo(first, 0);
  await expect(ex.getByRole("button", { name: "Xuống tin nhắn mới nhất" })).toBeVisible();
  await send("Tin vừa gửi");
  await atEnd(first);
  await expect(ex.getByRole("button", { name: "Xuống tin nhắn mới nhất" })).toHaveCount(0);
});

test("R3, R4: a thread opens at the newest, follows a send, leaves others alone when scrolled up, and toasts nothing", async ({ page }) => {
  const ex = await example(page, THREAD, "message-thread/thread");
  const thread = ex.locator('[data-semi="MessageThread"]');
  const field = ex.locator('[data-semi="ChatComposer"] textarea');
  const newest = thread.getByText("Dạ đúng ạ, đơn đang trên đường.");
  await expect(newest).toBeInViewport();
  await atEnd(thread);

  // failed: on the message, with retry
  const failed = thread.locator('[data-message-state="failed"]');
  await expect(failed).toContainText("Chưa gửi được");
  await failed.getByRole("button", { name: "Thử lại" }).click();
  await expect(thread.locator('[data-message-state="sending"]')).toContainText("Đang gửi");
  await expect(failed).toHaveCount(0);
  await expect(thread.locator('[data-message-state="sending"]')).toHaveCount(0);

  await scrollTo(thread, 0);
  const jump = ex.getByRole("button", { name: "Xuống tin nhắn mới nhất" });
  await expect(jump).toBeVisible();
  // the jump button stands above the composer
  const [b, c] = [(await jump.boundingBox())!, (await ex.locator('[data-semi="ChatComposer"]').boundingBox())!];
  expect(b.y + b.height).toBeLessThanOrEqual(c.y);
  await field.fill("Tin mình vừa gửi");
  await field.press("Enter");
  await expect(thread.getByText("Tin mình vừa gửi")).toBeInViewport();
  await atEnd(thread);

  // the customer's answer comes while scrolled up: nothing moves
  await scrollTo(thread, 0);
  await expect(thread.getByText("Mình nhận được rồi, cảm ơn shop.")).toHaveCount(1);
  expect((await scroller(thread)).top).toBe(0);
  await jump.click();
  await atEnd(thread);
  await expect(page.locator('[data-semi="ToastHost.Toast"]')).toHaveCount(0);
});

test("R3: a thread in a reader opens at its end, and so does the next one", async ({ page }) => {
  await ready(page, REPLY);
  const thread = page.locator('[data-semi="MessageThread"]');
  await expect(thread.getByText("Tin 12:")).toBeInViewport();
  await atEnd(thread);
  await page.getByRole("button", { name: "Về danh sách" }).click();
  await page.getByRole("button", { name: /Đỗ Minh Khang/ }).click();
  await expect(thread.getByText("Tin 12: Đĩa lót")).toBeInViewport();
  await atEnd(thread);
});

// The newest message's first line below the reader's header, at most 40px of air over it.
async function atStartOfNewest(page: Page) {
  const newest = page.locator('[data-semi="ThreadMessage"]').last();
  const header = page.locator("[data-reader-header]");
  await expect
    .poll(async () => {
      const [m, h] = [await newest.boundingBox(), await header.boundingBox()];
      return m && h ? m.y - (h.y + h.height) : -1;
    })
    .toBeGreaterThanOrEqual(0);
  const [m, h] = [(await newest.boundingBox())!, (await header.boundingBox())!];
  expect(m.y - (h.y + h.height)).toBeLessThanOrEqual(40);
  await expect(page.getByRole("button", { name: "Xuống tin nhắn mới nhất" })).toBeVisible();
}

for (const [name, query, size] of [
  ["a phone", "", SIZE],
  ["a phone, history arriving late", "&late=1", SIZE],
  ["desktop", "", { width: 1280, height: 720 }],
] as const) {
  test(`R3: a long newest message is read from its start, and a send goes to what was sent (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await ready(page, `${LONG_THREAD}${query}`);
    const thread = page.locator('[data-semi="MessageThread"]');
    await atStartOfNewest(page);
    // and it stays there: nothing pulls the reader to the end afterwards
    await page.waitForTimeout(300);
    await atStartOfNewest(page);

    const field = page.locator('[data-semi="ChatComposer"] textarea');
    await field.click();
    await page.waitForTimeout(100);
    await atStartOfNewest(page);
    await field.fill(Array.from({ length: 40 }, (_, i) => `Dòng ${i + 1}`).join("\n"));
    await field.press("Enter");
    await expect(thread.locator('[data-semi="ThreadMessage"]')).toHaveCount(10);
    await atEnd(thread);
    await expect(page.getByRole("button", { name: "Xuống tin nhắn mới nhất" })).toHaveCount(0);
  });
}

test("R5: a long unbroken string wraps in a message, and a reader's list row stays one line", async ({ page }) => {
  const shown = await example(page, THREAD, "message-thread/thread");
  const thread = shown.locator('[data-semi="MessageThread"]');
  const field = shown.locator('[data-semi="ChatComposer"] textarea');
  await field.fill(LONG);
  await field.press("Enter");
  const bubble = thread.locator("[data-message-body]").last();
  await expect(bubble).toContainText(LONG);
  expect((await bubble.boundingBox())!.width).toBeLessThanOrEqual(SIZE.width * 0.85);
  expect((await scroller(thread)).sideways).toBeLessThanOrEqual(0);

  await ready(page, CHAT);
  const ex = page.locator('[data-example="chat-messages/compose"]');
  await ex.locator("textarea").fill(LONG);
  await ex.locator("textarea").press("Enter");
  expect(await ex.getByRole("log").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

  const reader = await example(page, "/components/list-reader/", "list-reader/reply");
  const row = reader.locator("[data-reader-list] [data-item-row]").first();
  const height = (await row.boundingBox())!.height;
  await row.locator("button span.truncate").evaluateAll((spans, long) => spans.forEach((s) => (s.textContent = long)), LONG);
  expect((await row.boundingBox())!.height).toBe(height);
  expect(await reader.locator("[data-reader-list]").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});
