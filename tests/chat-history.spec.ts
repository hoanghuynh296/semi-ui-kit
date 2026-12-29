// Round 113w W3-W5: a chat with a history has two levels, the list of conversations and one of them, at phone and desktop
// size; a phone has × only; closing keeps the place and a reload starts a new conversation (tests/prerender-app
// chat-history). The browser's Back closes a phone's whole chat from either level and leaves the floating desktop one
// alone. The keyboard is an emulated visualViewport: a real iPhone is UNVERIFIED, its edge swipe too.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}/chat-history`;
const BEFORE = `http://127.0.0.1:${PRERENDER_PORT}/filters/a`;

async function ready(page: Page, query = "") {
  await page.goto(`${APP}${query}`);
  await page.waitForFunction(() => Object.keys(document.querySelector("button") ?? {}).some((k) => k.startsWith("__reactFiber$")));
}
const chat = (page: Page) => page.getByRole("dialog", { name: "Trợ lý" });
const opener = (page: Page) => page.getByRole("button", { name: "Mở trợ lý" });
const field = (page: Page) => chat(page).getByRole("textbox");
const back = (page: Page) => chat(page).getByRole("button", { name: "Các cuộc trò chuyện" });
const fresh = (page: Page) => chat(page).getByRole("button", { name: "Cuộc trò chuyện mới" });
const rows = (page: Page) => chat(page).getByRole("list", { name: "Lịch sử" }).locator("[data-chat-row]");
const row = (page: Page, first: string) => rows(page).filter({ hasText: first });
const log = (page: Page) => chat(page).getByRole("log");
const answer = (page: Page, text: string) => page.evaluate((t) => window.__answer(t), text);
async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}
async function open(page: Page) {
  await opener(page).click();
  await expect(chat(page)).toBeVisible();
}
/** Wait out the kit's own traversal and the moment an owner has to close. */
const settle = (page: Page) => page.waitForTimeout(300);
const browserBack = async (page: Page) => {
  await page.goBack();
  await settle(page);
};
const entries = (page: Page) => page.evaluate(() => ({ length: history.length, state: JSON.stringify(history.state), url: location.href }));
const axe = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).include("aside[data-semi-chat]").withTags(["wcag2a", "wcag2aa"]).analyze();
  return violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
};

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("first open: an empty conversation, no +; the first message makes it an item titled by it", async ({ page }) => {
    await ready(page);
    await open(page);
    await expect(chat(page).getByRole("heading", { name: "Trợ lý" })).toBeVisible();
    await expect(chat(page).getByText("Hỏi gì cũng được.")).toBeVisible();
    await expect(field(page)).toBeFocused();
    await expect(chat(page).getByRole("button", { name: "Cuộc trò chuyện mới" })).toHaveCount(0);
    await back(page).click();
    await expect(chat(page).getByText("Chưa có cuộc trò chuyện nào")).toBeVisible();
    await expect(chat(page).getByRole("heading", { name: "Trợ lý" })).toBeVisible();
    await expect(back(page)).toHaveCount(0);
    await expect(field(page)).toHaveCount(0); // out of the tab order and of assistive tech
    expect(await axe(page)).toEqual([]);

    await fresh(page).click();
    await ask(page, "Đơn nào đang chờ giao?");
    await answer(page, "Có 3 đơn.");
    await expect(log(page).getByText("Có 3 đơn.")).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await back(page).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Đơn nào đang chờ giao?");
    await expect(rows(page)).toHaveAttribute("aria-current", "true");
    await expect(chat(page).getByRole("heading", { name: "Trợ lý" })).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });

  test("by keyboard: back, an old conversation, a new one; focus goes with the level", async ({ page }) => {
    await ready(page);
    await open(page);
    await ask(page, "Câu thứ nhất");
    await answer(page, "Một.");
    await back(page).focus();
    await page.keyboard.press("Enter");
    await expect(row(page, "Câu thứ nhất")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(fresh(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(field(page)).toBeFocused();
    await expect(log(page).getByText("Câu thứ nhất")).toHaveCount(0);
    await ask(page, "Câu thứ hai");
    await answer(page, "Hai.");
    await back(page).focus();
    await page.keyboard.press("Space");
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText("Câu thứ hai"); // newest first
    await expect(row(page, "Câu thứ hai")).toBeFocused();
    await page.keyboard.press("Tab"); // the row's ⋯ menu is between the two rows
    await expect(row(page, "Câu thứ hai").locator("xpath=following-sibling::*").first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(row(page, "Câu thứ nhất")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(field(page)).toBeFocused();
    await expect(log(page).getByText("Một.")).toBeVisible();
    await expect(log(page).getByText("Hai.")).toHaveCount(0);
    // Escape closes the chat from either level
    await back(page).click();
    await page.keyboard.press("Escape");
    await expect(chat(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
  });

  for (const query of ["", "?mount=1", "?parts=1"]) {
    test(`close and reopen: the same place, a reload: a new conversation, the history kept ${query}`, async ({ page }) => {
      await ready(page, query);
      await open(page);
      await ask(page, "Giữ chỗ này");
      await answer(page, "Đã giữ.");
      await field(page).fill("chưa gửi");
      await chat(page).getByRole("button", { name: "Đóng" }).click();
      await expect(chat(page)).toBeHidden();
      await open(page);
      await expect(log(page).getByText("Đã giữ.")).toBeVisible();
      await expect(field(page)).toHaveValue("chưa gửi");
      await back(page).click();
      await chat(page).getByRole("button", { name: "Đóng" }).click();
      await expect(chat(page)).toBeHidden();
      await open(page);
      await expect(row(page, "Giữ chỗ này")).toBeVisible();
      await expect(row(page, "Giữ chỗ này")).toBeFocused();

      await page.reload();
      await ready(page, query);
      await open(page);
      await expect(log(page)).toBeVisible();
      await expect(log(page).getByText("Đã giữ.")).toHaveCount(0);
      await expect(field(page)).toHaveValue("");
      await back(page).click();
      await row(page, "Giữ chỗ này").click();
      await expect(log(page).getByText("Đã giữ.")).toBeVisible();
    });
  }

  test("an answer that streams on while the person is elsewhere stays in its conversation", async ({ page }) => {
    await ready(page);
    await open(page);
    await ask(page, "Câu lâu");
    await expect(chat(page).getByRole("button", { name: "Gửi" })).toBeDisabled();
    await back(page).click();
    await expect(row(page, "Câu lâu")).toContainText("Đang trả lời…");
    await fresh(page).click();
    await ask(page, "Câu nhanh"); // the other one does not hold this one up
    await back(page).click();
    await expect(rows(page)).toHaveCount(2);
    await answer(page, "Xong câu lâu.");
    await expect(row(page, "Câu lâu")).not.toContainText("Đang trả lời…");
    await expect(chat(page).getByRole("status").filter({ hasText: "Đã trả lời xong" })).toHaveCount(1);
    await answer(page, "Xong câu nhanh.");
    await row(page, "Câu lâu").click();
    await expect(log(page).getByText("Xong câu lâu.")).toBeVisible();
    await expect(log(page).getByText("Xong câu nhanh.")).toHaveCount(0);
  });

  test("a reload during an answer: not pending for ever", async ({ page }) => {
    await ready(page);
    await open(page);
    await ask(page, "Đóng giữa chừng");
    await page.reload();
    await ready(page);
    await open(page);
    await back(page).click();
    await expect(row(page, "Đóng giữa chừng")).not.toContainText("Đang trả lời…");
    await row(page, "Đóng giữa chừng").click();
    await expect(chat(page).getByRole("alert")).toContainText("Câu trả lời bị gián đoạn");
    await expect(chat(page).getByRole("button", { name: "Dừng" })).toHaveCount(0);
  });

  test("a store that answers late: the list waits, nothing is lost, a message sent meanwhile joins it", async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("spec:conversations")) localStorage.setItem("spec:conversations", JSON.stringify([{ id: "old", at: 1, messages: [{ id: 1, role: "user", content: "Chuyện cũ" }] }]));
    });
    await ready(page, "?store=slow");
    await open(page);
    await ask(page, "Gửi trước khi tải xong");
    await back(page).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(0)).toContainText("Gửi trước khi tải xong");
    await expect(rows(page).nth(1)).toContainText("Chuyện cũ");
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("spec:conversations")!).length)).toBe(2);
  });

  test("a long first message is two lines in the list", async ({ page }) => {
    await ready(page);
    await open(page);
    await ask(page, "Đơn của Tiệm Lá Xanh đặt hôm qua bao giờ giao được, và có đổi sang giao buổi sáng được không? ".repeat(4));
    await back(page).click();
    const lines = await rows(page).locator("span").first().evaluate((el) => ({ box: el.clientHeight, all: el.scrollHeight, line: parseFloat(getComputedStyle(el).lineHeight) }));
    expect(lines.all).toBeGreaterThan(lines.box);
    expect(Math.round(lines.box / lines.line)).toBe(2);
  });

  test("minimise is there, and coming back keeps the level", async ({ page }) => {
    await ready(page);
    await open(page);
    await back(page).click();
    await chat(page).getByRole("button", { name: "Thu nhỏ" }).click();
    await expect(chat(page).getByRole("button", { name: "Mở rộng" })).toBeFocused();
    await expect(back(page)).toHaveCount(0);
    await expect(fresh(page)).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(fresh(page)).toBeVisible();
    await expect(fresh(page)).toBeFocused();
  });

  test("the floating chat ignores Back: the page under it goes back, the chat stays where it was", async ({ page }) => {
    await ready(page);
    await page.evaluate(() => history.pushState(null, "", "?step=2"));
    const before = await entries(page);
    await open(page);
    await ask(page, "Cửa sổ nổi");
    await answer(page, "Vẫn ở đây.");
    expect(await entries(page)).toEqual(before); // no entry of its own
    await back(page).click();
    await browserBack(page);
    await expect(page).toHaveURL(APP);
    await expect(row(page, "Cửa sổ nổi")).toBeVisible();
    await page.goForward();
    await settle(page);
    await expect(page).toHaveURL(`${APP}?step=2`);
    await row(page, "Cửa sổ nổi").click();
    await browserBack(page);
    await expect(page).toHaveURL(APP);
    await expect(log(page).getByText("Vẫn ở đây.")).toBeVisible();
  });

  test("a chat without a history is as before: its new chat button, no list", async ({ page }) => {
    await ready(page);
    await page.getByRole("button", { name: "Hỏi về trang" }).click();
    const panel = page.getByRole("dialog", { name: "Hỏi về trang này" });
    await panel.getByRole("textbox").fill("Trang này là gì?");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel.getByRole("button", { name: "Các cuộc trò chuyện" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Cuộc trò chuyện mới" }).click();
    await expect(panel.getByRole("log").getByText("Trang này là gì?")).toHaveCount(0);
  });
});

const PHONE = { width: 375, height: 667 };
const phone = async (browser: Browser, viewport = PHONE) => (await browser.newContext({ viewport, isMobile: true, hasTouch: true })).newPage();

async function fakeKeyboard(page: Page) {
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
    (window as unknown as { __kb: (h: number) => void }).__kb = (height) => {
      kb = height;
      vv.dispatchEvent(new Event("resize"));
    };
  });
}

test.describe("phone", () => {
  test("× only, a 44px back button, and no keyboard popping up on the way between the levels", async ({ browser }) => {
    const page = await phone(browser);
    await ready(page);
    await open(page);
    await expect(chat(page).getByRole("button", { name: "Đóng" })).toBeVisible();
    await expect(chat(page).getByRole("button", { name: "Thu nhỏ" })).toHaveCount(0);
    await ask(page, "Trên điện thoại");
    await answer(page, "Đây.");
    const size = (await back(page).boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(43.99); // 44, less the browser's rounding (43.99997 on CI)
    expect(size.x).toBeLessThan((await chat(page).getByRole("heading", { name: "Trợ lý" }).boundingBox())!.x);
    await back(page).tap();
    await expect(row(page, "Trên điện thoại")).toBeFocused();
    await fresh(page).tap();
    await expect(back(page)).toBeFocused();
    await expect(field(page)).not.toBeFocused();
    await back(page).tap();
    await row(page, "Trên điện thoại").tap();
    await expect(log(page).getByText("Đây.")).toBeVisible();
    await expect(field(page)).not.toBeFocused();
    await chat(page).getByRole("button", { name: "Đóng" }).tap();
    await expect(chat(page)).toBeHidden();
  });

  for (const query of ["", "?mount=1", "?parts=1"]) {
    test(`Back closes the whole chat from a conversation and from the list, the page stays, reopening keeps the level ${query}`, async ({ browser }) => {
      const page = await phone(browser);
      await page.goto(BEFORE);
      await ready(page, query);
      await page.evaluate(() => void ((window as unknown as { __same: boolean }).__same = true));
      const unchanged = async () => {
        await expect(chat(page)).toBeHidden();
        await expect(page).toHaveURL(`${APP}${query}`);
        await expect(opener(page)).toBeVisible();
        expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true); // not loaded again
      };

      await open(page);
      await ask(page, "Lùi từ đây");
      await answer(page, "Đã nhận ý này.");
      await field(page).fill("chưa gửi");
      await browserBack(page);
      await unchanged();

      await open(page);
      await expect(log(page).getByText("Đã nhận ý này.")).toBeVisible();
      await expect(field(page)).toHaveValue("chưa gửi");
      // the header's back button: a level, not a step of the browser's history
      const before = await entries(page);
      await back(page).tap();
      await expect(row(page, "Lùi từ đây")).toBeVisible();
      await settle(page);
      expect(await entries(page)).toEqual(before);
      await browserBack(page);
      await unchanged();

      await open(page);
      await expect(row(page, "Lùi từ đây")).toBeVisible();
      await expect(log(page)).toBeHidden();
      // there and back between the levels, then one Back for all of it
      await row(page, "Lùi từ đây").tap();
      await back(page).tap();
      await fresh(page).tap();
      await browserBack(page);
      await unchanged();

      await open(page);
      await expect(back(page)).toBeVisible();
      await expect(log(page).getByText("Đã nhận ý này.")).toHaveCount(0);
      // closing by hand leaves no step either: the next Back leaves the page
      await back(page).tap();
      await chat(page).getByRole("button", { name: "Đóng" }).tap();
      await unchanged();
      await settle(page);
      await browserBack(page);
      await expect(page).toHaveURL(BEFORE);
      await page.close();
    });
  }

  test("a reload starts a new, empty conversation with the old ones kept, and Back still closes the chat", async ({ browser }) => {
    const page = await phone(browser);
    await ready(page);
    await open(page);
    await ask(page, "Trước khi tải lại");
    await answer(page, "Đã lưu.");
    await back(page).tap();
    await page.reload(); // with the list up
    await ready(page);
    await open(page);
    await expect(back(page)).toBeVisible();
    await expect(log(page).getByText("Đã lưu.")).toHaveCount(0);
    await expect(field(page)).toHaveValue("");
    await back(page).tap();
    await row(page, "Trước khi tải lại").tap();
    await expect(log(page).getByText("Đã lưu.")).toBeVisible();
    await browserBack(page);
    await expect(chat(page)).toBeHidden();
    await expect(page).toHaveURL(APP);
    await page.close();
  });

  test("with the keyboard up the header stays and the box rides it; the list takes the screen again", async ({ browser }) => {
    const page = await phone(browser);
    await fakeKeyboard(page);
    await ready(page);
    await open(page);
    await field(page).tap();
    await page.evaluate(() => (window as unknown as { __kb: (h: number) => void }).__kb(291));
    const bottom = async () => Math.round((await chat(page).locator("form").boundingBox())!.y + (await chat(page).locator("form").boundingBox())!.height);
    await expect.poll(bottom).toBe(667 - 291);
    expect((await back(page).boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await back(page).tap();
    await page.evaluate(() => (window as unknown as { __kb: (h: number) => void }).__kb(0));
    await expect.poll(async () => Math.round((await chat(page).boundingBox())!.height)).toBe(667);
  });

  test("320px: a long chat name, back and × fit", async ({ browser }) => {
    const page = await phone(browser, { width: 320, height: 568 });
    await ready(page);
    await open(page);
    for (const button of [back(page), chat(page).getByRole("button", { name: "Đóng" })]) {
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
    await ask(page, "a".repeat(200));
    await back(page).tap();
    expect(await chat(page).locator("[data-chat-history]").evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  });
});

// Round 113x X3: the list is a plain "new conversation" row, a gap, the label "Lịch sử", then rows with the first message
// and the time of the last one, each with a ⋯ menu whose Delete can be undone.
test.describe("history list", () => {
  test.use({ viewport: { width: 1280, height: 800 }, timezoneId: "Asia/Ho_Chi_Minh" });
  // Friday 20 November 2026, 15:30 in Ho Chi Minh City
  const NOW = new Date("2026-11-20T15:30:00+07:00");
  const at = (iso: string) => new Date(`${iso}+07:00`).getTime();
  const conv = (id: string, first: string, last: number | undefined, conversationAt = last ?? 0) => ({
    id,
    at: conversationAt,
    messages: [
      { id: 1, role: "user", content: first, ...(last === undefined ? {} : { at: last - 1000 }) },
      { id: 2, role: "assistant", content: "Trả lời.", ...(last === undefined ? {} : { at: last }) },
    ],
  });
  const seed = [
    conv("c1", "Hôm nay", at("2026-11-20T14:05:00")),
    conv("c2", "Hôm qua", at("2026-11-19T14:05:00")),
    conv("c3", "Hôm kia", at("2026-11-18T09:12:00")),
    conv("c4", "Trong tuần", at("2026-11-16T08:00:00")),
    conv("c5", "Tuần trước", at("2026-11-12T09:12:00")),
    conv("c6", "Năm ngoái", at("2025-12-31T23:05:00")),
    conv("c7", "Chưa có giờ riêng", undefined, at("2026-11-20T10:00:00")),
  ];
  async function listed(page: Page) {
    await page.clock.setFixedTime(NOW);
    await page.addInitScript((kept) => {
      if (!localStorage.getItem("semi-chat:spec:assistant")) localStorage.setItem("semi-chat:spec:assistant", JSON.stringify(kept));
    }, seed);
    await ready(page);
    await open(page);
    await back(page).click();
    await expect(rows(page)).toHaveCount(seed.length);
  }

  test("a plain new-conversation row, a gap, the label, then the rows newest first", async ({ page }) => {
    await listed(page);
    const heading = chat(page).getByRole("heading", { name: "Lịch sử", level: 3 });
    await expect(heading).toBeVisible();
    await expect(chat(page).getByRole("list", { name: "Lịch sử" })).toBeVisible();
    const box = async (l: ReturnType<typeof fresh>) => (await l.boundingBox())!;
    const newRow = await box(fresh(page));
    const label = await box(heading);
    const first = await box(rows(page).first());
    expect(newRow.y + newRow.height).toBeLessThan(label.y); // the label is under the new row ...
    expect(label.y - (newRow.y + newRow.height)).toBeGreaterThanOrEqual(16); // ... with a gap
    expect(label.y + label.height).toBeLessThanOrEqual(first.y + 1);
    // lighter than a button: no fill and no border while idle
    const look = await fresh(page).evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopWidth }));
    expect(look).toEqual({ bg: "rgba(0, 0, 0, 0)", border: "0px" });
    await expect(rows(page).first()).toContainText("Hôm nay"); // newest first
    await expect(rows(page).last()).toContainText("Năm ngoái");
    expect(await axe(page)).toEqual([]);
  });

  test("each row shows the time of its last message: today, yesterday, the day before, a weekday, a date, a year", async ({ page }) => {
    await listed(page);
    const time = (first: string) => row(page, first).locator("time");
    await expect(time("Hôm nay")).toHaveText("14:05");
    await expect(time("Hôm qua")).toHaveText("Hôm qua 14:05");
    await expect(time("Hôm kia")).toHaveText("Hôm kia 09:12");
    await expect(time("Trong tuần")).toHaveText("Thứ hai 08:00");
    await expect(time("Tuần trước")).toHaveText("12/11 09:12");
    await expect(time("Năm ngoái")).toHaveText("31/12/2025 23:05");
    await expect(time("Chưa có giờ riêng")).toHaveText("10:00"); // none of its messages has an `at`: the conversation's
    await expect(time("Hôm nay")).toHaveAttribute("datetime", "2026-11-20T07:05:00.000Z");
  });

  test("a message sent now is stamped, and an answer that ends moves the conversation up with its time", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await ready(page);
    await open(page);
    await ask(page, "Vừa hỏi");
    await answer(page, "Xong.");
    await back(page).click();
    await expect(row(page, "Vừa hỏi").locator("time")).toHaveText("15:30");
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("semi-chat:spec:assistant")!)[0].messages.map((m: { at?: number }) => m.at));
    expect(kept).toEqual([NOW.getTime(), NOW.getTime()]);
  });

  test("Delete in the row's ⋯ menu removes it at once, from the store too, and Hoàn tác brings it back", async ({ page }) => {
    await listed(page);
    const menu = chat(page).getByRole("button", { name: /Hôm qua"$/ });
    await menu.click();
    await expect(page.getByRole("menuitem")).toHaveCount(1); // Delete only: no rename, pin or search
    await page.getByRole("menuitem", { name: "Xoá" }).click();
    await expect(rows(page)).toHaveCount(seed.length - 1);
    await expect(row(page, "Hôm qua")).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("semi-chat:spec:assistant")!).map((c: { id: string }) => c.id))).not.toContain("c2");
    await expect(page.getByText("Đã xoá cuộc trò chuyện")).toBeVisible();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect(rows(page)).toHaveCount(seed.length);
    await expect(row(page, "Hôm qua").locator("time")).toHaveText("Hôm qua 14:05");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("semi-chat:spec:assistant")!).map((c: { id: string }) => c.id))).toContain("c2");
  });

  test("by keyboard: Tab to the ⋯, Enter, Enter on Xoá, and focus goes to the next row", async ({ page }) => {
    await listed(page);
    await row(page, "Hôm nay").focus();
    await page.keyboard.press("Tab");
    await expect(chat(page).getByRole("button", { name: /Hôm nay"$/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Xoá" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(row(page, "Hôm nay")).toHaveCount(0);
    await expect(row(page, "Chưa có giờ riêng")).toBeFocused(); // the row that took its place (10:00 today)
    // Escape closes the menu and gives focus back to the ⋯
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(chat(page).getByRole("button", { name: /riêng"$/ })).toBeFocused();
    await expect(page.getByRole("menuitem")).toHaveCount(0);
  });

  test("deleting the conversation on screen starts a new one; the last row leaves the empty text", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await ready(page);
    await open(page);
    await ask(page, "Chỉ một");
    await answer(page, "Ừ.");
    await back(page).click();
    await chat(page).getByRole("button", { name: /Chỉ một"$/ }).click();
    await page.getByRole("menuitem", { name: "Xoá" }).click();
    await expect(chat(page).getByText("Chưa có cuộc trò chuyện nào")).toBeVisible();
    await expect(fresh(page)).toBeFocused();
    await expect(chat(page).getByRole("heading", { name: "Lịch sử" })).toHaveCount(0);
  });

  // Round 113y Y2: a row and its ⋯ are one panel; the ⋯ has no fill of its own
  test("a row and its ⋯ are one panel: the fill is on the row, the ⋯ has none, and it shows on hover and focus", async ({ page }) => {
    await listed(page);
    const li = row(page, "Hôm qua").locator("xpath=..");
    const more = chat(page).getByRole("button", { name: /Hôm qua"$/ });
    const fill = (el: ReturnType<Page["locator"]>) => el.evaluate((n) => getComputedStyle(n).backgroundColor);
    const rest = await fill(li);
    expect(await fill(more)).toBe("rgba(0, 0, 0, 0)");
    expect(await more.evaluate((n) => getComputedStyle(n).opacity)).toBe("0");
    await more.hover(); // on the ⋯ itself the whole row takes the hover fill
    await expect.poll(() => fill(li)).not.toBe(rest); // the fill fades in (150ms)
    await page.waitForTimeout(300);
    const hovered = await fill(li);
    expect(await fill(more)).toBe("rgba(0, 0, 0, 0)");
    await expect.poll(() => more.evaluate((n) => getComputedStyle(n).opacity)).toBe("1");
    const [a, b] = await Promise.all([li.boundingBox(), more.boundingBox()]);
    expect(b!.x + b!.width).toBeLessThanOrEqual(a!.x + a!.width);
    // keyboard focus on the row's button fills the row too, and shows the ⋯
    await page.mouse.move(0, 0);
    await row(page, "Hôm kia").focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(row(page, "Hôm kia")).toBeFocused();
    await expect.poll(() => fill(row(page, "Hôm kia").locator("xpath=.."))).toBe(hovered);
    await expect.poll(() => chat(page).getByRole("button", { name: /Hôm kia"$/ }).evaluate((n) => getComputedStyle(n).opacity)).toBe("1");
  });

  // Round 113y Y3: an icon beside a label is centred on the label's line
  test("the new-conversation row: the + is centred on its text", async ({ page }) => {
    await listed(page);
    const mid = (el: ReturnType<Page["locator"]>) => el.evaluate((n) => {
      const r = n.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    const icon = fresh(page).locator("svg");
    const text = fresh(page).locator("span");
    expect(Math.abs((await mid(icon)) - (await mid(text)))).toBeLessThan(0.5);
    expect(Math.abs((await mid(icon)) - (await mid(fresh(page))))).toBeLessThan(0.5);
  });

  test("a phone: the same list, 44px touch rows and ⋯", async ({ browser }) => {
    const page = await phone(browser);
    await page.clock.setFixedTime(NOW);
    await page.addInitScript((kept) => {
      if (!localStorage.getItem("semi-chat:spec:assistant")) localStorage.setItem("semi-chat:spec:assistant", JSON.stringify(kept));
    }, seed);
    await ready(page);
    await open(page);
    await back(page).tap();
    await expect(rows(page)).toHaveCount(seed.length);
    const small = await chat(page).getByRole("list", { name: "Lịch sử" }).locator("button").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)).filter((h) => h < 44));
    expect(small).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // on touch the ⋯ is always there (no hover to show it), 44px, with no fill of its own
    const more = chat(page).getByRole("button", { name: /Hôm qua"$/ });
    expect(await more.evaluate((n) => getComputedStyle(n).opacity)).toBe("1");
    expect(await more.evaluate((n) => getComputedStyle(n).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    const box = await more.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
    await page.close();
  });
});

// Round 113x X4: a Back the browser already animated (the iPhone's edge swipe slides the page itself) closes the chat with
// no slide of ours. Chromium's goBack has no such animation: `hasUAVisualTransition` is set by hand. A real iPhone is
// UNVERIFIED.
test.describe("a Back the browser animated", () => {
  const watch = (page: Page) =>
    page.evaluate(() => {
      const names: string[] = [];
      (window as unknown as { __played: string[] }).__played = names;
      document.addEventListener("animationstart", (e) => names.push((e as AnimationEvent).animationName), true);
    });
  const played = (page: Page) => page.evaluate(() => (window as unknown as { __played: string[] }).__played);
  const claim = (visual: boolean | "absent") =>
    `for (const E of [PopStateEvent, window.NavigateEvent]) E && Object.defineProperty(E.prototype, "hasUAVisualTransition", { configurable: true, get: () => ${visual === "absent" ? "undefined" : visual} });`;

  for (const [visual, instant] of [[true, true], [false, false]] as const) {
    test(`hasUAVisualTransition ${visual}: the chat ${instant ? "is gone at once" : "slides out as before"}`, async ({ browser }) => {
      const page = await phone(browser);
      await page.addInitScript(claim(visual));
      await page.goto(BEFORE);
      await ready(page);
      await open(page);
      await watch(page);
      await page.goBack();
      if (instant) {
        // no frame of an exit: hidden before the animation of a slide could start
        await expect(chat(page)).toBeHidden({ timeout: 150 });
        await settle(page);
        expect(await played(page)).not.toContain("semi-chat-out");
      } else {
        await expect.poll(() => played(page)).toContain("semi-chat-out");
      }
      await expect(chat(page)).toBeHidden();
      await expect(page).toHaveURL(APP);
      // and it opens and closes by hand as always, with its slide
      await open(page);
      await chat(page).getByRole("button", { name: "Đóng" }).tap();
      await expect(chat(page)).toBeHidden();
      expect(await played(page)).toContain("semi-chat-out");
      await page.close();
    });
  }

  test("where the browser cannot tell: a touch screen skips the slide, a mouse keeps it", async ({ browser, page: desktop }) => {
    const touch = await phone(browser);
    for (const [page, instant] of [[touch, true], [desktop, false]] as const) {
      await page.addInitScript(claim("absent"));
      await page.goto(BEFORE);
      await ready(page);
      if (page === desktop) await page.setViewportSize({ width: 390, height: 700 }); // narrow enough to cover the screen
      await open(page);
      await watch(page);
      await page.goBack();
      await expect(chat(page)).toBeHidden();
      await settle(page);
      expect((await played(page)).includes("semi-chat-out")).toBe(!instant);
    }
    await touch.close();
  });
});
