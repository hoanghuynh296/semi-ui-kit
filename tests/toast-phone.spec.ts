// The banner toast (round 113z, C-154; round 114a, C-161; DESIGN_SYSTEM §14c): an iOS-style banner, on a touch device at any width. It slides down from the top edge, follows a
// finger swipe up and leaves upward, pauses its timer while touched, keeps the close and action buttons, has a blurred
// translucent material (opaque under reduced transparency / more contrast) that keeps text at 4.5:1 in both themes, and
// a fine pointer from sm up is the plain card. Touch is the primary pointer being coarse (`hasTouch` reports it; asserted below). A swipe needs real touch events: they come from CDP `Input.dispatchTouchEvent`.
import { expect, test, type CDPSession, type Page } from "@playwright/test";

const STACK = (page: Page) => page.getByRole("region", { name: "Thông báo nổi" });
const CARD = (page: Page) => STACK(page).locator("[data-toast-id]");

async function open(page: Page) {
  await page.goto("/components/toast/");
  const root = page.locator('[data-example="toast/tones"]');
  await expect(root).toBeVisible();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-example="toast/tones"] button');
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
  return root;
}

const warn = (page: Page) => page.getByRole("button", { name: "Cảnh báo" }).click(); // 4 s, no action
const withAction = (page: Page) => page.getByRole("button", { name: "Thành công + hoàn tác" }).click(); // 8 s, "Hoàn tác" action

/** A finger on the first card: down at its middle, one move per step (px up from where it landed), then the lift. `dtMs` is the
 *  finger's own time between moves (sent as the event time stamp, so a flick is a flick whatever the test machine's speed);
 *  `hold` keeps the finger down for that long (real time); `lift: false` leaves it down (end it with `lift(cdp)`). */
async function swipe(page: Page, cdp: CDPSession, steps: number[], { dtMs = 16, hold = 0, lift = true } = {}) {
  await page.waitForTimeout(420); // the slide-in (340 ms) has ended: the card is where the finger lands
  const box = (await CARD(page).first().boundingBox())!;
  const x = box.x + box.width / 2;
  const y0 = box.y + box.height / 2;
  let at = Date.now() / 1000;
  const send = (type: string, y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y, id: 1 }], timestamp: at } as never);
  await send("touchStart", y0);
  for (const dy of steps) {
    at += dtMs / 1000;
    await send("touchMove", y0 + dy);
    await page.waitForTimeout(8);
  }
  if (hold) await page.waitForTimeout(hold);
  if (lift) {
    at += dtMs / 1000;
    await send("touchEnd");
  }
}
const liftFinger = (cdp: CDPSession) => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

const lum = (c: number[]) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test.describe("phone (375x667, touch)", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

  test("it slides down from above the top edge and rests under the safe area, with a blurred translucent material", async ({ page }) => {
    await open(page);
    await warn(page);
    const card = CARD(page).first();
    await expect(card).toBeVisible();
    // right after it appears the card is still above the screen (the slide), then it rests at the top
    const start = await card.evaluate((el) => ({ name: getComputedStyle(el).animationName, running: el.getAnimations().length > 0 }));
    expect(start.name).toBe("semi-toast-in");
    await expect.poll(async () => (await card.boundingBox())!.y, { timeout: 2000 }).toBeGreaterThanOrEqual(11);
    const rest = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { top: el.getBoundingClientRect().top, filter: cs.backdropFilter || cs.webkitBackdropFilter, bg: cs.backgroundColor, anim: el.getAnimations().length };
    });
    expect(rest.top).toBeLessThan(20);
    expect(rest.anim).toBe(0);
    expect(rest.filter).toContain("blur(20px)");
    const alpha = Number(/rgba?\(.*?,\s*([\d.]+)\)|\/\s*([\d.]+)\)/.exec(rest.bg)?.slice(1).find(Boolean) ?? 1);
    expect(alpha).toBeGreaterThan(0.8);
    expect(alpha).toBeLessThan(1);
  });

  test("a swipe up follows the finger, springs back when short, and dismisses past the distance (the card leaves upward)", async ({ page }) => {
    await open(page);
    await warn(page);
    const card = CARD(page).first();
    await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThanOrEqual(11);
    const rest = (await card.boundingBox())!.y;
    const cdp = await page.context().newCDPSession(page);
    // 20px up, held: the card is 20px higher (follows the finger), then a slow lift springs it back
    await swipe(page, cdp, [-4, -10, -20], { hold: 120, lift: false });
    expect(rest - (await card.boundingBox())!.y).toBeGreaterThan(14);
    await liftFinger(cdp);
    await page.waitForTimeout(500);
    await expect(card).toBeVisible();
    expect(Math.abs((await card.boundingBox())!.y - rest)).toBeLessThan(2);
    // 70px up: dismissed; it moves up while it leaves, then it is gone
    await swipe(page, cdp, [-10, -25, -45, -70], { dtMs: 40 });
    await expect(card).toHaveCount(0, { timeout: 2000 });
  });

  test("a quick flick of a few pixels dismisses; a swipe down or sideways does not", async ({ page }) => {
    await open(page);
    await warn(page);
    const cdp = await page.context().newCDPSession(page);
    await expect(CARD(page)).toHaveCount(1);
    await swipe(page, cdp, [30, 50], { dtMs: 20 }); // down
    await swipe(page, cdp, [], { dtMs: 20 });
    await page.waitForTimeout(400);
    await expect(CARD(page)).toHaveCount(1);
    await swipe(page, cdp, [-8, -16, -24], { dtMs: 6 }); // 24px in 18 ms of finger time: a flick
    await expect(CARD(page)).toHaveCount(0, { timeout: 2000 });
  });

  test("the timer is paused while a finger is on the toast, and restarts when it lifts", async ({ page }) => {
    await open(page);
    await warn(page); // 4 s
    const card = CARD(page).first();
    await expect(card).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    await swipe(page, cdp, [], { hold: 4600, lift: false }); // touching for longer than its 4 s
    await expect(card).toBeVisible();
    await liftFinger(cdp);
    await page.waitForTimeout(1500);
    await expect(card).toBeVisible(); // the 4 s start again from the lift
    await expect(card).toHaveCount(0, { timeout: 4000 });
  });

  test("the close button and the action stay: Hoàn tác is tapped, × closes, both with the keyboard too", async ({ page }) => {
    await open(page);
    await withAction(page);
    const card = CARD(page).first();
    await expect(card.getByRole("button", { name: "Hoàn tác" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Bỏ qua" })).toBeVisible();
    await card.getByRole("button", { name: "Hoàn tác" }).tap();
    await expect(page.getByText("Đã hoàn tác")).toBeVisible();
    await expect(card.filter({ hasText: "Đã lưu thay đổi" })).toHaveCount(0, { timeout: 2000 });
    // keyboard: focus the close button and press Enter
    await warn(page);
    const closer = STACK(page).getByRole("button", { name: "Bỏ qua" }).last();
    await closer.focus();
    await page.keyboard.press("Enter");
    await expect(STACK(page).getByText("Mất kết nối máy in")).toHaveCount(0, { timeout: 2000 });
  });

  test("a closed banner leaves upward before it is removed: hidden from assistive tech and untouchable meanwhile", async ({ page }) => {
    await open(page);
    await warn(page);
    const card = CARD(page).first();
    await page.waitForTimeout(420);
    const top = (await card.boundingBox())!.y;
    await card.getByRole("button", { name: "Bỏ qua" }).tap();
    await expect(card).toHaveAttribute("data-leaving", "");
    await expect(card).toHaveAttribute("aria-hidden", "true");
    await page.waitForTimeout(110);
    expect((await card.boundingBox())!.y).toBeLessThan(top - 20); // on its way up
    expect(await card.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    await expect(card).toHaveCount(0, { timeout: 1000 });
  });

  test("a swipe that starts on the action button does not press it", async ({ page }) => {
    await open(page);
    await withAction(page);
    const cdp = await page.context().newCDPSession(page);
    await page.waitForTimeout(450);
    const btn = (await CARD(page).first().getByRole("button", { name: "Hoàn tác" }).boundingBox())!;
    const x = btn.x + btn.width / 2;
    const y = btn.y + btn.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
    for (const dy of [-10, -30, -60]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + dy, id: 1 }] });
      await page.waitForTimeout(40);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(CARD(page)).toHaveCount(0, { timeout: 2000 });
    await expect(page.getByText("Đã hoàn tác")).toHaveCount(0); // the action did not run
  });

  test("a dismissed undo toast commits (a swipe is a dismissal like ×)", async ({ page }) => {
    await page.goto("/components/toast/");
    const root = page.locator('[data-example="toast/undo"]');
    await expect(root).toBeVisible();
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-example="toast/undo"] button');
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
    });
    const rows = root.locator("[data-undo-list] li").filter({ hasText: "Bản in mẫu" });
    await rows.nth(1).getByRole("button", { name: "Lưu trữ" }).tap();
    await expect(rows).toHaveCount(2);
    await page.waitForTimeout(450);
    const cdp = await page.context().newCDPSession(page);
    await swipe(page, cdp, [-10, -30, -60], { dtMs: 40 });
    await expect(CARD(page)).toHaveCount(0, { timeout: 2000 });
    await expect(rows).toHaveCount(2); // not undone
  });

  test("reduced motion: no slide, and a dismissal removes the card at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await warn(page);
    const card = CARD(page).first();
    await expect(card).toBeVisible();
    expect(await card.evaluate((el) => ({ anim: el.getAnimations().length, name: getComputedStyle(el).animationName }))).toEqual({ anim: 0, name: "none" });
    expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(11);
    await card.getByRole("button", { name: "Bỏ qua" }).tap();
    await expect(card).toHaveCount(0, { timeout: 150 }); // no 220 ms exit
  });

  test("reduced transparency and more contrast: the card is opaque, no blur", async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await open(page);
    const surface = async () => {
      await warn(page);
      const card = CARD(page).first();
      await expect(card).toBeVisible();
      const r = await card.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { filter: cs.backdropFilter || cs.webkitBackdropFilter, bg: cs.backgroundColor };
      });
      await card.getByRole("button", { name: "Bỏ qua" }).tap();
      await expect(card).toHaveCount(0, { timeout: 2000 });
      return r;
    };
    const normal = await surface();
    expect(normal.filter).toContain("blur");
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-contrast", value: "more" }] });
    const more = await surface();
    expect(more.filter).toBe("none");
    expect(more.bg).not.toMatch(/\/|rgba/); // an opaque colour
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-contrast", value: "no-preference" }, { name: "prefers-reduced-transparency", value: "reduce" }] });
    // a browser that does not know prefers-reduced-transparency keeps the blur (the media query is then false); where it does, it is opaque
    const supported = await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches);
    if (supported) expect((await surface()).filter).toBe("none");
    else test.info().annotations.push({ type: "note", description: "this Chromium has no prefers-reduced-transparency; the rule is covered by prefers-contrast: more above" });
  });

  for (const theme of ["dark", "light"] as const) {
    test(`${theme}: title, description and the action keep 4.5:1 over the worst background behind the card (${theme === "dark" ? "white" : "black"} page)`, async ({ page }) => {
      await open(page);
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await page.getByRole("button", { name: "Cảnh báo" }).click();
      await page.getByRole("button", { name: "Thành công + hoàn tác" }).click();
      const card = CARD(page).filter({ hasText: "Đã lưu thay đổi" });
      await expect(card).toBeVisible();
      await page.waitForTimeout(450);
      // a uniform backdrop is not changed by a blur, so the composite is the card's own rgba over the worst colour
      const behind = theme === "dark" ? [255, 255, 255] : [0, 0, 0];
      const m = await card.evaluate((el) => {
        // `color(srgb 1 1 1 / 0.88)` (a colour-mix result) is 0..1, `rgb(…)` is 0..255
        const num = (s: string) => ((s.match(/[\d.]+/g) ?? []).map(Number)).map((v, i) => (s.startsWith("color(srgb") && i < 3 ? v * 255 : v));
        const bg = num(getComputedStyle(el).backgroundColor);
        const text = (sel: string) => num(getComputedStyle(el.querySelector(sel)!).color).slice(0, 3);
        return { bg, title: text(".text-strong"), action: text("[data-toast-action]") };
      });
      const a = m.bg.length > 3 ? m.bg[3] : 1;
      const eff = m.bg.slice(0, 3).map((v, i) => v * a + behind[i] * (1 - a));
      expect(ratio(m.title, eff)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(m.action, eff)).toBeGreaterThanOrEqual(4.5);
      // text-muted (the description) is the tightest colour: read it from the token itself
      const muted = await page.evaluate(() => {
        const p = document.createElement("p");
        p.className = "text-muted";
        document.body.append(p);
        const c = getComputedStyle(p).color;
        p.remove();
        return (c.match(/[\d.]+/g) ?? []).map(Number).slice(0, 3);
      });
      expect(ratio(muted, eff)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

test.describe("desktop (1280x800)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("unchanged: a plain opaque card at the bottom right, no slide, no blur, removed at once", async ({ page }) => {
    await open(page);
    await warn(page);
    const card = CARD(page).first();
    await expect(card).toBeVisible();
    const r = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return { anim: cs.animationName, filter: cs.backdropFilter || cs.webkitBackdropFilter || "none", bg: cs.backgroundColor, touch: cs.touchAction, right: innerWidth - b.right, bottom: innerHeight - b.bottom };
    });
    expect(r.anim).toBe("none");
    expect(r.filter).toBe("none");
    expect(r.bg).not.toMatch(/\/|rgba/);
    expect(r.touch).toBe("auto");
    expect(r.bottom).toBeLessThan(40);
    expect(r.right).toBeLessThan(40);
    await card.getByRole("button", { name: "Bỏ qua" }).click();
    await expect(card).toHaveCount(0, { timeout: 150 });
  });
});

// A touch device is the banner at any width (iPad portrait and landscape), the same behaviour as the phone; a fine pointer is not.
for (const [name, width, height] of [["iPad portrait", 820, 1180], ["iPad landscape", 1180, 820], ["a wide touch screen", 1440, 900]] as const) {
  test.describe(`${name} (${width}x${height}, touch)`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("the context is a touch device, and the toast is the banner: top, slides down, blurred, no wider than a phone's banner, centred", async ({ page }) => {
      await open(page);
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
      await warn(page);
      const card = CARD(page).first();
      await expect(card).toBeVisible();
      expect(await card.evaluate((el) => getComputedStyle(el).animationName)).toBe("semi-toast-in");
      await expect.poll(async () => (await card.boundingBox())!.y, { timeout: 2000 }).toBeGreaterThanOrEqual(11);
      const r = await card.evaluate((el) => {
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        return { top: b.top, width: b.width, centre: b.left + b.width / 2 - innerWidth / 2, filter: cs.backdropFilter || cs.webkitBackdropFilter, touch: cs.touchAction };
      });
      expect(r.top).toBeLessThan(20);
      expect(r.width).toBeLessThanOrEqual(448);
      expect(r.width).toBeGreaterThan(300);
      expect(Math.abs(r.centre)).toBeLessThan(2);
      expect(r.filter).toContain("blur(20px)");
      expect(r.touch).toBe("none");
    });

    test("a swipe up dismisses it, the timer is paused while a finger is on it, the × and the action stay", async ({ page }) => {
      await open(page);
      await warn(page);
      const card = CARD(page).first();
      await expect(card).toBeVisible();
      const cdp = await page.context().newCDPSession(page);
      await swipe(page, cdp, [], { hold: 4600, lift: false }); // longer than its 4 s
      await expect(card).toBeVisible();
      await liftFinger(cdp);
      await expect(card).toBeVisible();
      await expect(card).toHaveCount(0, { timeout: 6000 });
      await warn(page);
      await swipe(page, cdp, [-10, -30, -60], { dtMs: 40 });
      await expect(card).toHaveCount(0, { timeout: 2000 });
      await withAction(page);
      await expect(CARD(page).first().getByRole("button", { name: "Hoàn tác" })).toBeVisible();
      await expect(CARD(page).first().getByRole("button", { name: "Bỏ qua" })).toBeVisible();
    });
  });
}

test.describe("a phone width with a fine pointer (375x667, no touch)", () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test("below sm the banner stays, whatever the pointer (unchanged)", async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(false);
    await warn(page);
    const card = CARD(page).first();
    await expect(card).toBeVisible();
    expect(await card.evaluate((el) => getComputedStyle(el).animationName)).toBe("semi-toast-in");
    expect((await card.boundingBox())!.y).toBeLessThan(40);
  });
});
