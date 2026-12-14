// Round 113u (phones): one composer box with send inside (K1), only the composer rises over the keyboard (K2), a picker
// list never covers its field (F1, F2), a chosen card carries a check (F3). The keyboard is an emulated visualViewport
// (iOS lays it over the layout viewport): a real iPhone is UNVERIFIED.
import { expect, test, type Locator, type Page } from "@playwright/test";

const SIZES = [
  { width: 375, height: 667 },
  { width: 320, height: 640 },
];
const KEYBOARD = 291;
const REPLY = "/demo/example/list-reader/reply-shell/?open=m-1";
const FORM = "/demo/example/select/form/";

declare global {
  interface Window {
    __keyboard: (height: number, pan?: number) => void;
  }
}

/** `window.__keyboard(h, pan)`: the visual viewport loses `h` px at the bottom and is panned `pan` px (0 = closed). */
async function fakeViewport(page: Page) {
  await page.addInitScript(() => {
    let kb = 0;
    let top = 0;
    const vv = new EventTarget();
    Object.defineProperties(vv, {
      height: { get: () => window.innerHeight - kb },
      width: { get: () => window.innerWidth },
      offsetTop: { get: () => top },
      offsetLeft: { get: () => 0 },
      scale: { get: () => 1 },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
    window.__keyboard = (height, pan = 0) => {
      kb = height;
      top = pan;
      vv.dispatchEvent(new Event("resize"));
      vv.dispatchEvent(new Event("scroll"));
    };
  });
}

const keyboard = (page: Page, height: number, pan = 0) => page.evaluate(([h, p]) => window.__keyboard(h, p), [height, pan] as const);
const box = async (loc: Locator) => (await loc.boundingBox())!;
const covers = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => Object.keys(document.querySelector("button, textarea, input") ?? {}).some((k) => k.startsWith("__reactFiber$")));
}

for (const size of SIZES) {
  test.describe(`${size.width}px`, () => {
    test.use({ viewport: size, hasTouch: true });

    test("K1: send sits inside the box; an empty box shows its one action there instead", async ({ page }) => {
      await ready(page, "/components/chat-messages/");
      const ex = page.locator('[data-example="chat-messages/reply"]');
      const composer = ex.locator('[data-semi="ChatComposer"]');
      const frame = composer.locator("[data-field-frame]");
      const field = composer.getByRole("combobox", { name: "Trả lời khách" });
      const draft = frame.getByRole("button", { name: "Soạn giúp" });
      const send = frame.getByRole("button", { name: "Gửi" });
      await expect(draft).toBeVisible();
      await expect(send).toHaveCount(0);
      const [f, d] = [await box(frame), await box(draft)];
      expect(d.x + d.width).toBeLessThanOrEqual(f.x + f.width + 0.5);
      expect(d.y + d.height).toBeLessThanOrEqual(f.y + f.height + 0.5);

      await field.fill("Chào bạn");
      await expect(send).toBeEnabled();
      await expect(draft).toHaveCount(0);
      await field.fill("   ");
      await expect(draft).toBeVisible();

      // keyboard: Tab to the action, press it, and go on in the field
      await field.fill("");
      await field.focus();
      await page.keyboard.press("Tab");
      await expect(draft).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(field).toHaveValue("Chào bạn, shop đã nhận được tin ạ.");
      await expect(field).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(ex.getByRole("status").first()).toContainText("Đã gửi: Chào bạn");
      await expect(field).toHaveValue("");

      // "/" snippets: the list stands above the box, Enter inserts and does not send
      await field.pressSequentially("/");
      const list = page.getByRole("listbox", { name: "để chèn câu mẫu" });
      await expect(list).toBeVisible();
      expect(covers(await box(list), await box(frame))).toBe(false);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(field).toHaveValue("Shop đổi mới miễn phí trong 7 ngày ạ. ");
      await expect(ex.getByRole("status").first()).toContainText("Đã gửi: Chào bạn");
      await field.fill("");
      await field.pressSequentially("/");
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
    });

    test("K2: with the keyboard up only the composer rises; the header stays and the thread scrolls", async ({ page }) => {
      await fakeViewport(page);
      await ready(page, REPLY);
      const shell = page.locator("[data-app-shell]");
      const composer = page.locator('[data-semi="ChatComposer"]');
      const field = composer.getByRole("textbox", { name: "Trả lời Phạm Ngọc Mai" });
      const header = page.locator("[data-reader-header]");
      await expect(field).toBeVisible();
      await field.focus();
      // Safari pans by up to the keyboard's height: the screen follows what is visible wherever it is
      for (const pan of [0, 180, KEYBOARD]) {
        await keyboard(page, KEYBOARD, pan);
        await expect.poll(async () => [Math.round((await box(shell)).y), Math.round((await box(shell)).height)]).toEqual([pan, size.height - KEYBOARD]);
        const [c, h] = [await box(composer), await box(header)];
        expect(Math.abs(c.y + c.height - (pan + size.height - KEYBOARD))).toBeLessThanOrEqual(1);
        expect(h.y).toBeGreaterThanOrEqual(pan - 0.5);
        expect(h.y + h.height).toBeLessThan(c.y);
      }
      // the content still scrolls, under the header and above the composer (a thread opens at its end)
      await page.getByText("Tin 1:").evaluate((el) => el.scrollIntoView({ block: "center" }));
      const before = (await box(page.getByText("Tin 12:"))).y;
      await page.getByText("Tin 1:").evaluate((el) => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return void (p.scrollTop = p.scrollHeight);
        }
      });
      await expect.poll(async () => (await box(page.getByText("Tin 12:"))).y).toBeLessThan(before);
      expect((await box(header)).y).toBeGreaterThanOrEqual(KEYBOARD - 0.5);
      // typing and sending by keyboard keep the box where it is
      await field.fill("Dạ được ạ");
      await page.keyboard.press("Enter");
      await expect(page.getByText("Dạ được ạ")).toBeVisible();
      await expect(field).toBeFocused();
      // closed again: the screen is whole
      await field.blur();
      await keyboard(page, 0);
      await expect(shell).not.toHaveAttribute("data-semi-kb-screen", "");
      await expect.poll(async () => Math.round((await box(shell)).height)).toBe(size.height);
    });

    test("K2: a modal and a full-screen chat fit what the keyboard leaves visible", async ({ page }) => {
      await fakeViewport(page);
      await ready(page, "/components/modal/");
      await page.locator('[data-example="modal/basic"]').getByRole("button", { name: "Cấu hình in" }).click();
      const dialog = page.getByRole("dialog", { name: "Cấu hình in nâng cao" });
      await dialog.getByRole("textbox", { name: "Độ dày lớp" }).focus();
      await keyboard(page, KEYBOARD, 120);
      await expect.poll(async () => Math.round((await box(dialog)).y)).toBe(120);
      expect(Math.round((await box(dialog)).height)).toBe(size.height - KEYBOARD);
      const save = await box(dialog.getByRole("button", { name: "Lưu" }));
      expect(save.y + save.height).toBeLessThanOrEqual(120 + size.height - KEYBOARD);
      await keyboard(page, 0);
      await expect.poll(async () => Math.round((await box(dialog)).height)).toBe(size.height);
      await page.keyboard.press("Escape");

      await ready(page, "/components/ai-chat/");
      const ex = page.locator('[data-example="ai-chat/over-modal"]');
      await ex.getByRole("button", { name: "Mở lỗi máy in" }).click();
      await page.getByRole("button", { name: "Hỏi AI về lỗi này" }).click();
      const chat = page.getByRole("dialog", { name: "Trợ lý AI" });
      await chat.locator("textarea").focus();
      await keyboard(page, KEYBOARD, 200);
      await expect.poll(async () => Math.round((await box(chat)).y)).toBe(200);
      expect(Math.round((await box(chat)).height)).toBe(size.height - KEYBOARD);
      const composer = await box(chat.locator('[data-semi="ChatComposer"]'));
      expect(Math.abs(composer.y + composer.height - (200 + size.height - KEYBOARD))).toBeLessThanOrEqual(2);
    });

    test("F1-F2: each picker's list stands beside its field, never over it, also with the keyboard up", async ({ page }) => {
      await fakeViewport(page);
      await ready(page, FORM);
      const name = page.getByRole("combobox", { name: "Tên khách" });
      const receiver = page.getByRole("button", { name: "Người nhận" });
      const channel = page.locator('[data-semi="CustomSelect"] > button');
      // the chosen channel shows its mark in the field
      await expect(channel.locator("img")).toHaveCount(1);

      const beside = async (field: Locator, list: Locator, visible: number) => {
        await expect(list).toBeVisible();
        await expect
          .poll(async () => {
            const [f, l] = [await box(field), await box(list)];
            return !covers(f, l) && l.y >= -0.5 && l.y + l.height <= visible + 0.5;
          })
          .toBe(true);
      };

      // room below: under the field, by keyboard
      await channel.focus();
      await page.keyboard.press("ArrowDown");
      const channels = page.getByRole("listbox", { name: "Kênh" });
      await beside(channel, channels, size.height);
      expect((await box(channels)).y).toBeGreaterThanOrEqual((await box(channel)).y + (await box(channel)).height);
      await expect(page.getByRole("dialog")).toHaveCount(0); // not a sheet
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(channel).toContainText("Shopee");
      await expect(channel).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Escape");
      await expect(channels).toBeHidden();

      // the field low in the view and the keyboard up: it scrolls up, the list stays under it
      await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>("[data-example-full] > div")!;
        root.style.paddingTop = "240px";
        root.style.paddingBottom = "600px";
      });
      await name.focus();
      await keyboard(page, KEYBOARD);
      const names = page.getByRole("listbox", { name: "Gõ tên khách" });
      await beside(name, names, size.height - KEYBOARD);
      expect((await box(names)).y).toBeGreaterThanOrEqual((await box(name)).y + (await box(name)).height);
      await page.keyboard.type("Ph");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(name).toHaveValue("Phạm Ngọc Mai");
      await page.keyboard.press("Tab");

      await keyboard(page, 0);
      await receiver.focus();
      await page.keyboard.press("Enter");
      const picker = page.locator("[data-semi-floating][role=dialog]");
      await keyboard(page, KEYBOARD);
      await beside(page.locator('[data-semi="MultiCombobox"]'), picker, size.height - KEYBOARD);
      await page.keyboard.type("Trần");
      await page.keyboard.press("Enter");
      await expect(page.locator('[data-semi="MultiCombobox"] button')).toContainText("Trần Quốc Bảo");
    });

    test("F1: a field that cannot scroll up gets its list above, still not over it", async ({ page }) => {
      await fakeViewport(page);
      await ready(page, FORM);
      // the end of a page: nothing below the field to scroll
      await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>("[data-example-full] > div")!;
        root.style.paddingTop = "600px";
        for (const el of [...root.children].slice(1)) (el as HTMLElement).style.display = "none";
        root.style.paddingBottom = "0";
        window.scrollTo(0, document.body.scrollHeight);
      });
      const name = page.getByRole("combobox", { name: "Tên khách" });
      await name.focus();
      const names = page.getByRole("listbox", { name: "Gõ tên khách" });
      await expect(names).toBeVisible();
      const [f, l] = [await box(name), await box(names)];
      expect(covers(f, l)).toBe(false);
      expect(l.y + l.height).toBeLessThanOrEqual(f.y + 0.5);
    });

    test("F3: the chosen card carries a check", async ({ page }) => {
      await ready(page, FORM);
      const group = page.getByRole("radiogroup", { name: "Thanh toán" });
      const checkOf = (name: string) => group.getByRole("radio", { name }).locator("[data-option-check] svg");
      await expect(checkOf("Khi nhận hàng")).toBeVisible();
      await expect(checkOf("Chuyển khoản")).toHaveCount(0);
      await group.getByRole("radio", { name: "Khi nhận hàng" }).focus();
      await page.keyboard.press("ArrowRight");
      await expect(checkOf("Chuyển khoản")).toBeVisible();
      await expect(checkOf("Khi nhận hàng")).toHaveCount(0);
    });
  });
}

test.describe("desktop unchanged", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("no check on a card, the popover where it was, the keyboard rules idle", async ({ page }) => {
    await fakeViewport(page);
    await ready(page, FORM);
    await expect(page.getByRole("radio", { name: "Khi nhận hàng" }).locator("[data-option-check]")).toBeHidden();
    const channel = page.locator('[data-semi="CustomSelect"] > button');
    await channel.click();
    const list = page.getByRole("listbox", { name: "Kênh" });
    const [f, l] = [await box(channel), await box(list)];
    expect(Math.round(l.y)).toBe(Math.round(f.y + f.height + 4));
    expect(await list.evaluate((el) => (el as HTMLElement).style.translate)).toBe("");

    await ready(page, REPLY);
    const field = page.getByRole("textbox", { name: "Trả lời Phạm Ngọc Mai" });
    await field.focus();
    await keyboard(page, KEYBOARD, 100);
    await page.waitForTimeout(100);
    await expect(page.locator("[data-semi-kb-screen]")).toHaveCount(0);
  });
});
