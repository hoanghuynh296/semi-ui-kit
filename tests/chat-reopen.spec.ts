// ChatPanel tells the app of a close only once the window is out: a press meanwhile finds the app already closed, so
// every "open the chat" button works during the slide-out (tests/prerender-app (float), chat-history).
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const APP = `http://127.0.0.1:${PRERENDER_PORT}`;
const phone = async (browser: Browser) => (await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })).newPage();
const ready = async (page: Page, path: string) => {
  await page.goto(APP + path);
  await page.waitForFunction(() => Object.keys(document.querySelector("button") ?? {}).some((k) => k.startsWith("__reactFiber$")));
};
const chat = (page: Page) => page.locator("aside[data-semi-chat]");
const out = (page: Page) => page.locator("aside[data-semi-chat].semi-chat-out");
const shown = async (page: Page) => {
  await expect(chat(page)).toBeVisible();
  await expect(chat(page)).not.toHaveAttribute("inert");
};
/** The slide-out, slowed so the press lands well inside it. */
const slow = (page: Page) => page.addStyleTag({ content: ".semi-chat-out { animation-duration: 3s !important; }" });
/** Past the slide-out: the close that was on its way has not taken the chat again. */
const stays = async (page: Page) => {
  await page.waitForTimeout(3500);
  await shown(page);
};
/** A press at the button's place while the window slides out, without waiting for it to hold still. */
async function during(page: Page, button: Locator, how: "tap" | "click") {
  await expect(out(page)).toHaveCount(1);
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (how === "tap") await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

for (const by of ["×", "Back"] as const) {
  test(`phone: the float button brings the chat back while it slides out after ${by}`, async ({ browser }) => {
    const page = await phone(browser);
    await ready(page, "/float/tabs");
    const float = page.locator("[data-float-button][aria-label='Trợ lý']");
    await float.tap();
    await shown(page);
    await slow(page);
    if (by === "×") await chat(page).getByRole("button", { name: "Đóng" }).tap();
    else await page.goBack();
    await during(page, float, "tap");
    await shown(page);
    await stays(page);
    // and it is a layer again: Back closes it, on the same page
    await page.goBack();
    await expect(chat(page)).toHaveCount(0);
    await expect(page).toHaveURL(`${APP}/float/tabs`);
  });
}

test("desktop: the header's button brings the chat back while the minimised bar slides out", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, "/float/tabs");
  const button = page.getByRole("button", { name: "Trợ lý", exact: true });
  await button.click();
  await chat(page).getByRole("button", { name: "Thu nhỏ" }).click();
  await slow(page);
  await chat(page).getByRole("button", { name: "Đóng" }).click();
  await during(page, button, "click");
  await shown(page);
  await stays(page);
});

test("a chat kept mounted (`shown`) comes back too, by keyboard as well", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, "/chat-history");
  const button = page.getByRole("button", { name: "Mở trợ lý" });
  await button.click();
  await shown(page);
  await slow(page);
  await chat(page).getByRole("button", { name: "Đóng" }).click();
  await expect(out(page)).toHaveCount(1);
  await button.press("Enter");
  await shown(page);
  await stays(page);
});
