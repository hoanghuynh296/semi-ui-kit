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
const rows = (page: Page) => chat(page).getByRole("list", { name: "Các cuộc trò chuyện" }).getByRole("button");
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
    await expect(rows(page)).toHaveText("Đơn nào đang chờ giao?");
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
    await expect(rows(page).first()).toHaveText("Câu thứ hai"); // newest first
    await expect(row(page, "Câu thứ hai")).toBeFocused();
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
    await expect(rows(page).nth(1)).toHaveText("Chuyện cũ");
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
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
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
