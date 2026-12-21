// Button's phone touch size (#146, review of #157): on a phone with a touch screen every Button is at least 44 × 44px
// as real size (BTN_HIT), so a tap lands on the button it is on, never on a neighbour, and a scroll row does not
// grow a vertical overflow. Buttons are built with buttonClass() into the docs page, so the real CSS applies.
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";
import { buttonClass } from "../styles/buttons";
import type { Page } from "@playwright/test";

/** Waits for React to adopt the page (hydration can replace nodes on a slow CI runner), then puts `html` in a fixed
 *  box on <body>, outside React's tree, at the top left of the viewport (on screen, so a tap reaches it). */
async function probe(page: Page, html: string) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  });
  await page.evaluate((h) => {
    const box = Object.assign(document.createElement("div"), { id: "btn-probes", innerHTML: h });
    box.style.cssText = "position:fixed;top:8px;left:8px;right:8px;z-index:9999;background:var(--color-panel, #fff)";
    document.body.append(box);
  }, html);
}

const icon = buttonClass("ghost", "sm", { iconOnly: true });

test("Button on a touch phone: 44px real size, adjacent icon buttons get their own taps, a scroll row has no vertical overflow", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await page.goto("/components/button/");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  await probe(
    page,
    `<div id="pair" class="flex items-center gap-1"><button id="a" class="${icon}" aria-label="A">A</button><button id="b" class="${icon}" aria-label="B">B</button></div>
     <div id="row" class="flex items-center gap-2 overflow-x-auto py-0.5">${`<button class="${icon}" aria-label="x">x</button>`.repeat(20)}</div>`,
  );
  await page.evaluate(() => {
    (window as unknown as { taps: string[] }).taps = [];
    for (const id of ["a", "b"]) document.getElementById(id)!.addEventListener("click", () => (window as unknown as { taps: string[] }).taps.push(id));
  });
  const [a, b] = [await page.locator("#a").boundingBox(), await page.locator("#b").boundingBox()];
  for (const r of [a!, b!]) expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
  expect(b!.x - (a!.x + a!.width)).toBeGreaterThanOrEqual(3); // the gap stays: nothing covers it
  await page.touchscreen.tap(a!.x + a!.width - 2, a!.y + a!.height / 2);
  await page.touchscreen.tap(b!.x + 2, b!.y + b!.height / 2);
  expect(await page.evaluate(() => (window as unknown as { taps: string[] }).taps)).toEqual(["a", "b"]);
  const row = page.locator("#row");
  expect(await row.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  await page.close();
});

// C-128: main buttons are neutral in both themes; data-buttons="brand" (a brand kit's "buttons": "brand" sets the same
// variables) gives them the brand, also inside a nested theme scope; variant="brand" is the brand either way.
test("main button: neutral by default, the brand by opt-in; the brand variant is always the brand", async ({ page }) => {
  await page.goto("/components/button/");
  const two = (theme: string) =>
    `<div data-theme="${theme}">${(["primary", "brand", "inverse"] as const).map((v) => `<button id="${theme}-${v}" class="${buttonClass(v)}">Lưu</button>`).join("")}<i id="${theme}-fill" class="bg-primary">x</i></div>`;
  await probe(page, two("dark") + two("light"));
  const fill = (id: string) => page.locator(`#${id}`).evaluate((el) => getComputedStyle(el).backgroundColor);
  for (const theme of ["dark", "light"]) {
    expect(await fill(`${theme}-primary`)).toBe(await fill(`${theme}-inverse`));
    expect(await fill(`${theme}-primary`)).not.toBe(await fill(`${theme}-fill`));
    expect(await fill(`${theme}-brand`)).toBe(await fill(`${theme}-fill`));
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-buttons", "brand"));
  for (const theme of ["dark", "light"]) await expect.poll(() => fill(`${theme}-primary`)).toBe(await fill(`${theme}-fill`));
  for (const theme of ["dark", "light"]) expect(await fill(`${theme}-inverse`)).not.toBe(await fill(`${theme}-fill`));
});

test("Button with a mouse: the drawn size (sm icon 28px), no touch growth", async ({ page }) => {
  await page.goto("/components/button/");
  await probe(page, `<button id="m" class="${icon}" aria-label="M">M</button>`);
  const r = await page.locator("#m").boundingBox();
  expect([Math.round(r!.width), Math.round(r!.height)]).toEqual([28, 28]);
});

test("Button badge: the drawn count is aria-hidden; with an aria-label the label says it, without one the count is screen-reader text", async ({ page }) => {
  await page.goto("/components/badge/");
  const ex = page.locator('[data-example="badge/attention"]');
  await expect(ex.getByRole("button", { name: "Thông báo, 3 chưa đọc", exact: true })).toBeVisible();
  const text = ex.getByRole("button", { name: "Duyệt (2)", exact: true });
  await expect(text).toBeVisible();
  // in a button with text the count follows the text, inside the button; on an icon button it hangs over the corner
  const box = await text.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const c = el.querySelector("span[aria-hidden]")!.getBoundingClientRect();
    const r = document.createRange();
    r.selectNodeContents([...el.childNodes].find((n) => n.nodeType === 3)!);
    const t = r.getBoundingClientRect();
    return { inside: c.left >= b.left && c.right <= b.right && c.top >= b.top && c.bottom <= b.bottom, gap: c.left - t.right };
  });
  expect(box.inside).toBe(true);
  expect(box.gap).toBeGreaterThanOrEqual(4);
  const icon = ex.getByRole("button", { name: "Thông báo, 3 chưa đọc" });
  expect(await icon.evaluate((el) => el.querySelector("span[aria-hidden]")!.getBoundingClientRect().right > el.getBoundingClientRect().right)).toBe(true);
});

// #162: CodeBlock's copy button at 44px on a touch phone stays inside its title row (above the border) and, with no
// title, inside the block and clear of the code.
test("CodeBlock on a touch phone: the 44px copy button stays in its title row, or clear of the code with no title (#162)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await page.goto("/components/code-block/");
  const ex = page.locator('[data-example="code-block/basic"]');
  const [plain, titled] = [ex.locator("pre").nth(0).locator(".."), ex.locator("pre").nth(1).locator("..")];
  // titled: the row holds the button; the border-b sits under it
  const head = titled.locator("div.border-b").first();
  const [h, b1] = [await head.boundingBox(), await head.getByRole("button").boundingBox()];
  expect(Math.min(b1!.width, b1!.height)).toBeGreaterThanOrEqual(44);
  expect(b1!.y).toBeGreaterThanOrEqual(h!.y - 0.5);
  expect(b1!.y + b1!.height).toBeLessThanOrEqual(h!.y + h!.height - 1 + 0.5); // above the 1px border
  // plain: the button sits inside the block, the code's padding keeps text clear of it
  const [box, b2] = [await plain.boundingBox(), await plain.getByRole("button").boundingBox()];
  expect(Math.min(b2!.width, b2!.height)).toBeGreaterThanOrEqual(44);
  expect(b2!.y + b2!.height).toBeLessThanOrEqual(box!.y + box!.height + 0.5);
  const textRight = await plain.locator("pre").evaluate((el) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight));
  expect(textRight).toBeLessThanOrEqual(b2!.x + 0.5);
  await page.close();
});

const outlined = (el: Element) => {
  const s = getComputedStyle(el);
  return `${s.outlineStyle} ${s.outlineWidth}`;
};

// #162: hand-made brand buttons take Button's focus look (2px outline), not the old ring or none.
test("FilterPanel apply and NumPadPopup confirm: a 2px focus outline, like Button (#162)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true });
  await page.goto("/components/filter-panel/");
  const open = page.locator('[data-example="filter-panel/phone"]').getByRole("button", { name: /^Bộ lọc/ });
  const panel = page.getByRole("dialog", { name: "Bộ lọc" });
  await expect(async () => {
    await open.click();
    await expect(panel).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const apply = panel.getByRole("button", { name: /kết quả|^Đóng$/ }).last();
  await page.keyboard.press("Tab"); // keyboard modality, so focus() shows :focus-visible
  await apply.focus();
  expect(await apply.evaluate(outlined)).toBe("solid 2px");

  await page.goto("/components/number-input/");
  const input = page.locator('[data-example="number-input/basic"] input');
  const pad = page.getByRole("dialog");
  await expect(async () => {
    await input.click();
    await expect(pad).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const ok = pad.getByRole("button", { name: "Xác nhận" });
  await page.keyboard.press("Tab");
  await ok.focus();
  expect(await ok.evaluate(outlined)).toBe("solid 2px");
  await page.close();
});

// #162: Button's focus outline is drawn (outline-solid with outline-2: Tailwind 4's outline-none sets the style to none).
test("Button: a visible 2px focus outline on every variant and on a MODAL_* (modal size) button", async ({ page }) => {
  await page.goto("/components/button/");
  // the first row of the variants example: one enabled Button per variant (the second row is disabled)
  const VARIANTS = ["Làm mới", "Mời", "Thêm", "Chia sẻ", "Xem thêm", "Lưu", "Gửi", "Xoá", "Gỡ khỏi nhóm"];
  const variants = page.locator('[data-example="button/variants"]');
  const modal = page.locator('[data-example="button/sizes"]').getByRole("button", { name: "Xác nhận", exact: true });
  const buttons = [...VARIANTS.map((name) => variants.getByRole("button", { name, exact: true }).first()), modal];
  await expect(buttons[0]).toBeVisible();
  for (const btn of buttons) {
    await page.keyboard.press("Tab"); // keyboard modality, so focus() shows :focus-visible
    await btn.focus();
    const name = await btn.innerText();
    expect(await btn.evaluate(outlined), name).toBe("solid 2px");
    // drawn in a colour, not transparent
    expect(await btn.evaluate((el) => getComputedStyle(el).outlineColor), name).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  }
  expect(buttons.length).toBe(10);
});

const rgb = (el: Element) => {
  const s = getComputedStyle(el);
  return [s.backgroundColor, s.color];
};

// #189: lg 40px and pill 24px fully rounded with a mouse; md stays 34; danger is solid red with white text, danger-subtle the tint.
test("Button sizes lg / pill and danger variants: drawn sizes with a mouse, solid red danger, keyboard focus and activation (#189)", async ({ page }) => {
  await page.goto("/components/button/");
  const sizes = page.locator('[data-example="button/sizes"]');
  const lg = sizes.getByRole("button", { name: "Tạo đơn (lg)" });
  const md = sizes.getByRole("button", { name: "Sửa (md)" });
  const pill = sizes.getByRole("button", { name: "Mời (pill)" });
  await expect(lg).toBeVisible();
  expect(Math.round((await lg.boundingBox())!.height)).toBe(40);
  expect(Math.round((await md.boundingBox())!.height)).toBe(34);
  expect(Math.round((await pill.boundingBox())!.height)).toBe(24);
  // nothing set is dense (#287): lg takes text-ui (15 on desktop), pill text-control (13); the opt-out keeps v1.4.0's 14 / 12.
  // The heights do not change.
  for (const [size, font, small] of [[null, "15px", "13px"], ["legacy", "14px", "12px"]] as const) {
    await page.evaluate((s) => (s ? document.documentElement.setAttribute("data-text-size", s) : document.documentElement.removeAttribute("data-text-size")), size);
    expect(Math.round((await lg.boundingBox())!.height), `${size}`).toBe(40);
    expect(await lg.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).fontWeight, getComputedStyle(el).borderTopLeftRadius]), `${size}`).toEqual([font, "500", "8px"]);
    expect(await pill.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).fontWeight]), `${size}`).toEqual([small, "500"]);
  }
  await page.evaluate(() => document.documentElement.removeAttribute("data-text-size"));
  expect(await pill.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(12);

  const variants = page.locator('[data-example="button/variants"]');
  const danger = variants.getByRole("button", { name: "Xoá", exact: true }).first();
  const subtle = variants.getByRole("button", { name: "Gỡ khỏi nhóm", exact: true }).first();
  for (const theme of ["dark", "light"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    expect(await danger.evaluate(rgb), theme).toEqual(["rgb(220, 38, 38)", "rgb(255, 255, 255)"]);
    const [bg, fg] = await subtle.evaluate(rgb);
    expect(fg, theme).not.toBe("rgb(255, 255, 255)");
    expect(bg, theme).not.toBe("rgb(220, 38, 38)");
  }

  // keyboard: Tab reaches the lg and pill buttons with the 2px outline; Enter and Space activate them
  await page.evaluate(() => {
    (window as unknown as { hits: string[] }).hits = [];
    for (const b of document.querySelectorAll('[data-example="button/sizes"] button'))
      b.addEventListener("click", () => (window as unknown as { hits: string[] }).hits.push(b.textContent!.trim()));
  });
  await md.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(lg).toBeFocused();
  expect(await lg.evaluate(outlined)).toBe("solid 2px");
  await page.keyboard.press("Enter");
  await pill.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(pill).toBeFocused();
  expect(await pill.evaluate(outlined)).toBe("solid 2px");
  await page.keyboard.press(" ");
  expect(await page.evaluate(() => (window as unknown as { hits: string[] }).hits)).toEqual(["Tạo đơn (lg)", "Mời (pill)"]);
});

test("Button lg and pill on a touch phone: at least 44 × 44px (#189)", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await page.goto("/components/button/");
  const sizes = page.locator('[data-example="button/sizes"]');
  for (const name of ["Tạo đơn (lg)", "Mời (pill)", "Gỡ (pill)"]) {
    const r = (await sizes.getByRole("button", { name }).boundingBox())!;
    expect(Math.min(r.width, r.height), name).toBeGreaterThanOrEqual(44);
  }
  await page.close();
});

// The badge of a button with text follows the text at its full width, in every variant; over an icon child, a label that is
// hidden at some width or drawn by a component, and an icon-only button it stays on the corner (tests/prerender-app/app/text-fit).
test("Button badge: in the row and unsqueezed after text, on the corner over anything else, with nothing set (dense), under the opt-out and under a text size (#249)", async ({ browser }) => {
  for (const [width, size] of [[1440, ""], [390, ""], [390, "legacy"], [390, "standard"]] as const) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: "light" });
    await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/text-fit`);
    await page.evaluate((s) => s && document.documentElement.setAttribute("data-text-size", s), size);
    const got = await page.locator("[data-badge]").evaluateAll((els) =>
      Object.fromEntries(
        els.map((el) => {
          const c = el.querySelector("[data-semi=CountBadge]");
          const [b, r] = [el.getBoundingClientRect(), c?.getBoundingClientRect()];
          return [el.getAttribute("data-badge")!, r && { text: c!.textContent, w: r.width, fits: c!.scrollWidth <= c!.clientWidth, corner: getComputedStyle(c!).position === "absolute", past: r.right > b.right, above: r.top < b.top, neutral: c!.classList.contains("bg-track") }];
        }),
      ),
    );
    const where = `${width} ${size}`;
    const inline = ["subtle", "surface", "inverse", "outline", "ghost", "primary", "secondary", "danger", "danger-subtle", "fullWidth"];
    const full = got.subtle!.w;
    expect(full, where).toBeGreaterThan(20);
    for (const n of inline) {
      expect.soft(got[n], `${where} ${n}`).toMatchObject({ text: "99+", fits: true, corner: false, above: false, neutral: ["primary", "secondary", "danger"].includes(n) });
      expect.soft(Math.abs(got[n]!.w - full), `${where} ${n}`).toBeLessThan(0.1);
    }
    expect.soft(got.nested, `${where} nested`).toMatchObject({ corner: false, past: false });
    for (const n of ["icon child", "hidden label", "sr-only label", "component label", "icon only"]) expect.soft(got[n], `${where} ${n}`).toMatchObject({ corner: true, past: true, above: true, neutral: false });
    expect(got.none, where).toBeUndefined();
    await page.close();
  }
});
