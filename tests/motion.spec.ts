// Motion wiring (#151, T9, rule X5): the page change animation is OFF until a person turns it on (a setting in the shell's account
// menu), and then plays only for a tab, nav or SubNav switch: the page content as one group, the title words when the title's
// text changed, rows that arrive after a skeleton. Also: shell stillness, display: contents fixed-height chain, Skeleton
// motion-pulse, Tooltip motion-tooltip, Accordion / Collapsible motion-disclosure, and reduced motion.
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const BASE = `http://127.0.0.1:${PRERENDER_PORT}`;

/** The page on screen (a page that was left stays mounted, hidden: Next keeps it alive). */
const PAGE = '[data-motion-enter]:not([style*="display: none"])';
type P = import("@playwright/test").Page;
/** How many animations of this name run right now. */
const running = (page: P, name: string) =>
  page.evaluate((n) => document.getAnimations().filter((a) => "animationName" in a && (a as CSSAnimation).animationName === n).length, name);
/** The page content group (and the rows that rise after a skeleton). */
const enterCount = (page: P) => running(page, "semi-page-in");
/** The title words. */
const wordCount = (page: P) => running(page, "semi-word-up");
const settled = (page: P) => expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done", { timeout: 4000 });
/** A person who turned the animation on (the stored choice, as the setting writes it). */
const turnOn = (page: P) => page.addInitScript(() => localStorage.setItem("semi-page-motion", "on"));
const MENU = '[aria-label^="Tài khoản"]';
/** An app with no Settings: the avatar menu's one item "Giao diện" opens a dialog with the switch (C-149). Returns the switch. */
async function openSwitch(page: P) {
  await page.locator(MENU).click();
  await page.getByRole("menuitem", { name: "Giao diện" }).click();
  const dialog = page.getByRole("dialog", { name: "Giao diện" });
  await expect(dialog).toBeVisible();
  return dialog.getByRole("switch", { name: "Hiệu ứng chuyển trang" });
}
const closeSwitch = (page: P) => page.keyboard.press("Escape");

test("Page change animation is off by default: no setting chosen, a nav link, a SubNav item and a Workspace tab play nothing (rule X5)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  await page.locator("aside").getByRole("link", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");

  await page.locator("aside").getByRole("link", { name: "Workspace" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Công cụ" })).toBeVisible();
  await page.getByRole("radio", { name: "Phần B" }).click();
  await expect(page.getByText("b dòng 1", { exact: true })).toBeVisible();
  expect(await enterCount(page)).toBe(0);

  await page.locator("aside").getByRole("link", { name: "Sub" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hộp thư" })).toBeVisible();
  await page.locator("[data-page-subnav]").getByRole("button", { name: "Đã gửi" }).click();
  await expect(page.getByText("sent thư 1", { exact: true })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
});

test("The setting 'Hiệu ứng chuyển trang' is in the 'Giao diện' dialog of the account menu (an app with no Settings), off at first, stored in the browser, and turns the animation on and off (rule X5)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  // the avatar menu keeps account things: no theme and no switch in it
  await page.locator(MENU).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Hiệu ứng chuyển trang" })).toHaveCount(0);
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await page.keyboard.press("Escape");
  const item = await openSwitch(page);
  await expect(item).toHaveAttribute("aria-checked", "false");
  await item.click();
  expect(await page.evaluate(() => localStorage.getItem("semi-page-motion"))).toBe("on");
  await closeSwitch(page);

  await page.locator("aside").getByRole("link", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  await settled(page);

  // it is kept: a reload still has it on, and the menu shows it checked; turning it off plays nothing again
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  const again = await openSwitch(page);
  await expect(again).toHaveAttribute("aria-checked", "true");
  await again.click();
  expect(await page.evaluate(() => localStorage.getItem("semi-page-motion"))).toBe("off");
  await closeSwitch(page);
  await page.locator("aside").getByRole("link", { name: "Orders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
});

test("A product that sets <PageEnter defaultOn> has it on for a person who never chose; their own choice still wins (rule X5)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/default-on`);
  await expect(page.getByRole("heading", { level: 1, name: "Mặc định bật" })).toBeVisible();
  const sw = await openSwitch(page);
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  expect(await page.evaluate(() => localStorage.getItem("semi-page-motion"))).toBe("off");
});

test("Page change, setting on: the content is one group (450ms, 6px, expo out, after 80ms), the title words lead it (500ms, 35ms apart, no rotation), the header and the shell stay still (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  // the first open of the app plays nothing, whatever the setting
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");

  await page.locator("aside").getByRole("link", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();

  const shotDir = process.env.SEMI_MOTION_SHOT_DIR;
  if (shotDir) await page.screenshot({ path: `${shotDir}/page-enter-mid.png` });

  const now = await page.evaluate(() => {
    const all = document.getAnimations().filter((a): a is CSSAnimation => "animationName" in a);
    const info = (a: CSSAnimation) => {
      const t = a.effect!.getTiming();
      const kf = (a.effect as KeyframeEffect).getKeyframes();
      return { duration: Number(t.duration), delay: Number(t.delay), easing: kf[0]?.easing, from: String(kf[0]?.transform ?? ""), fromOpacity: kf[0]?.opacity };
    };
    const group = all.filter((a) => a.animationName === "semi-page-in");
    const words = all.filter((a) => a.animationName === "semi-word-up");
    const animated = (sel: string) => Array.from(document.querySelectorAll(sel)).filter((el) => el.getAnimations().some((a) => "animationName" in a)).length;
    return {
      groups: group.length,
      groupTargets: group.map((a) => (a.effect as KeyframeEffect).target instanceof Element ? ((a.effect as KeyframeEffect).target as Element).matches("[data-page-body]") : false),
      group: group[0] ? info(group[0]) : null,
      words: words.map(info),
      header: animated("[data-page-header]"),
      grid: animated("[data-page-grid] > *"),
      shell: animated("aside") + animated("[data-shell-card]"),
      shellMounts: (window as unknown as { __motionShellMounts?: number }).__motionShellMounts,
    };
  });
  expect(now.groups).toBe(1); // one group: the body; the 14 cards in it do not fade again
  expect(now.groupTargets).toEqual([true]);
  expect(now.group).toMatchObject({ duration: 450, delay: 80, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fromOpacity: "0" });
  expect(now.group!.from).toContain("6px");
  expect(now.words.length).toBe(2); // "Danh mục"
  expect(now.words.map((w) => w.delay)).toEqual([0, 35]);
  for (const w of now.words) {
    expect(w.duration).toBe(500);
    expect(w.from).toContain("60%");
    expect(w.from).not.toContain("rotate");
  }
  expect(now.header).toBe(0);
  expect(now.grid).toBe(0);
  expect(now.shell).toBe(0);
  expect(now.shellMounts).toBe(1);
  await settled(page);
  if (shotDir) await page.screenshot({ path: `${shotDir}/page-enter-settled.png` });

  // not a tab / nav / SubNav switch: an ordinary link in the page plays nothing
  await page.getByRole("link", { name: "Mở trang cố định" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cuộn nội bộ" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);

  // back to Orders by the nav: a new page again
  await page.locator("aside").getByRole("link", { name: "Orders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBe(1);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "active");

  // a ?tab= change inside the window cancels it at once; a filter, a tab and a late row play nothing
  await page.getByRole("tab", { name: "Đang mở" }).click();
  await expect(page).toHaveURL(/\/motion\/orders\?tab=open$/);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");
  expect(await enterCount(page)).toBe(0);
  await page.getByRole("tab", { name: "Tất cả" }).click();
  await expect(page).toHaveURL(/\/motion\/orders$/);
  expect(await enterCount(page)).toBe(0);
  await page.getByTestId("motion-tooltip-trigger").click();
  expect(await enterCount(page)).toBe(0);
  await page.getByRole("button", { name: "Thêm dòng chậm" }).click();
  expect(await enterCount(page)).toBe(0);
});

test("PageEnter adds no layout box (display: contents), preserving fixed-height inner scrollers (#151)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/fixed`);
  await expect(page.getByRole("heading", { level: 1, name: "Cuộn nội bộ" })).toBeVisible();

  const layout = await page.evaluate(() => {
    const wrapper = document.querySelector("[data-motion-enter]")!;
    const scroller = document.querySelector('[data-testid="inner-scroller"]')!;
    return {
      display: getComputedStyle(wrapper).display,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
    };
  });
  expect(layout.display).toBe("contents");
  expect(layout.scrollHeight).toBeGreaterThan(layout.clientHeight);
});

test("Skeleton pulse, Tooltip entrance, and Accordion / Collapsible disclosure use T1 motion tokens (#151)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/slow`);
  await expect(page.getByRole("heading", { level: 1, name: "Dữ liệu chậm" })).toBeVisible();

  // Skeleton uses motion-pulse: 2.5s ease-in-out infinite, opacity 1 -> 0.6 -> 1
  const pulse = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="motion-skeleton"] .shimmer')!;
    const anim = el.getAnimations().find((a): a is CSSAnimation => "animationName" in a && (a as CSSAnimation).animationName === "semi-pulse");
    if (!anim) return null;
    const timing = anim.effect!.getTiming();
    const kf = (anim.effect as KeyframeEffect).getKeyframes();
    return { duration: timing.duration, easing: kf[0]?.easing, iterations: timing.iterations, opacities: kf.map((k) => k.opacity) };
  });
  expect(pulse).not.toBeNull();
  expect(pulse!.duration).toBe(2500);
  expect(pulse!.easing).toBe("ease-in-out");
  expect(pulse!.iterations).toBe(Infinity);
  expect(pulse!.opacities).toContain("0.6");

  // Tooltip uses motion-tooltip: 200ms cubic-bezier(0.16, 1, 0.3, 1)
  await page.goto(`${BASE}/motion/orders`);
  await page.getByTestId("motion-tooltip-trigger").focus();
  await expect(page.getByRole("tooltip", { name: "Gợi ý thao tác" })).toBeVisible();
  const tooltipAnim = await page.evaluate(() => {
    const tip = document.querySelector('[role="tooltip"]')!;
    const anim = tip.getAnimations().find((a): a is CSSAnimation => "animationName" in a);
    if (!anim) return null;
    const t = anim.effect!.getTiming();
    const kf = (anim.effect as KeyframeEffect).getKeyframes();
    return { name: anim.animationName, duration: t.duration, easing: kf[0]?.easing };
  });
  expect(tooltipAnim).not.toBeNull();
  expect(tooltipAnim!.duration).toBe(200);
  expect(tooltipAnim!.easing).toBe("cubic-bezier(0.16, 1, 0.3, 1)");

  // Accordion & Collapsible use motion-disclosure (300ms ease-out open, 300ms ease-in close) and collapse to 0px when closed
  const accBtn = page.getByTestId("motion-accordion").getByRole("button", { name: "Chính sách đổi trả" });
  const closedStyle = await page.evaluate(() => {
    const accPanel = document.querySelector('[data-testid="motion-accordion"] .semi-disclosure')!;
    const colPanel = document.querySelector('[data-testid="motion-collapsible"] .semi-disclosure')!;
    const cs = getComputedStyle(accPanel);
    return {
      duration: cs.transitionDuration,
      timing: cs.transitionTimingFunction,
      open: accPanel.getAttribute("data-open"),
      accHeight: accPanel.getBoundingClientRect().height,
      colHeight: colPanel.getBoundingClientRect().height,
    };
  });
  expect(closedStyle.open).toBe("false");
  expect(closedStyle.accHeight).toBe(0);
  expect(closedStyle.colHeight).toBe(0);
  expect(closedStyle.duration).toContain("0.3s");
  expect(closedStyle.timing).toContain("ease-in");

  await accBtn.click();
  const openStyle = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="motion-accordion"] .semi-disclosure')!;
    const cs = getComputedStyle(panel);
    return { duration: cs.transitionDuration, timing: cs.transitionTimingFunction, open: panel.getAttribute("data-open") };
  });
  expect(openStyle.open).toBe("true");
  expect(openStyle.duration).toContain("0.3s");
  expect(openStyle.timing).toContain("ease-out");

  const colBtn = page.getByTestId("motion-collapsible").getByRole("button", { name: "Chi tiết vận chuyển" });
  await colBtn.click();
  await expect(page.getByTestId("motion-collapsible").locator(".semi-disclosure")).toHaveAttribute("data-open", "true");
});

test("Under prefers-reduced-motion: reduce, the setting is forced off: a switch plays nothing even with it on, and the skeleton pulse stops (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/slow`);
  await expect(page.getByRole("heading", { level: 1, name: "Dữ liệu chậm" })).toBeVisible();

  // Skeleton pulse stops
  const skeletonAnims = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="motion-skeleton"] .shimmer')!;
    return el.getAnimations().length;
  });
  expect(skeletonAnims).toBe(0);

  // the setting says on, reduced motion wins: nothing moves or fades
  await page.locator("aside").getByRole("link", { name: "Catalog" }).click();
  await expect(page).toHaveURL(/\/motion\/catalog$/);
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");

  // Tooltip under reduced motion: opacity only, no scale / transform
  await page.locator("aside").getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(/\/motion\/orders$/);
  await page.getByTestId("motion-tooltip-trigger").focus();
  await expect(page.getByRole("tooltip", { name: "Gợi ý thao tác" })).toBeVisible();

  const reducedTooltip = await page.evaluate(() => {
    const tip = document.querySelector('[role="tooltip"]')!;
    const anims = tip.getAnimations();
    const hasTransform = anims.some((a) =>
      ((a.effect as KeyframeEffect)?.getKeyframes() ?? []).some((kf) => "transform" in kf && kf.transform !== undefined),
    );
    return { count: anims.length, hasTransform };
  });
  expect(reducedTooltip.count).toBeGreaterThan(0);
  expect(reducedTooltip.hasTransform).toBe(false);
});

test("Page change, setting on: Back and Forward play nothing, a nav link after a Back is a new page again (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await page.locator("aside").getByRole("link", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  await settled(page);
  await page.locator("aside").getByRole("link", { name: "Orders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  await settled(page);

  // Back and Forward: the page comes back as it was, nothing rises in
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  await page.locator("aside").getByRole("link", { name: "Fixed" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cuộn nội bộ" })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
});

test("Page change, setting on: rows that arrive after a skeleton rise (at most 8, 30ms apart, nothing waits more than 150ms); rows that arrive later do not (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await page.locator("aside").getByRole("link", { name: "Slow" }).click();
  await expect(page.getByTestId("motion-skeleton")).toBeVisible();
  // slower than the 1s window: the window waits for the rows
  await page.waitForTimeout(1600);
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "active");

  await page.getByRole("button", { name: "Tải dữ liệu" }).click();
  const tr = page.locator(`${PAGE} tbody > tr`);
  await expect(tr).toHaveCount(15);
  const rows = await page.evaluate(() => {
    const marked = Array.from(document.querySelectorAll("tbody > tr[data-row-in]"));
    return marked.map((el) => {
      const a = el.getAnimations().find((x) => "animationName" in x && (x as CSSAnimation).animationName === "semi-page-in")!;
      return Number(a.effect!.getTiming().delay);
    });
  });
  expect(rows.length).toBe(8);
  expect(rows[0]).toBe(0);
  expect(rows[1]).toBe(30);
  expect(Math.max(...rows)).toBeLessThanOrEqual(150);
  await settled(page);
  expect(await page.locator("[data-row-in]").count()).toBe(0);

  // a row that arrives after the window (a chunk, a refetch): no animation
  await page.getByRole("button", { name: "Thêm dòng muộn" }).click();
  await expect(tr).toHaveCount(16);
  expect(await enterCount(page)).toBe(0);
});

test("Page change, setting on: a Workspace tab plays, the same tab again does not; a SubNav item on a desktop keeps the title still and animates the content (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await page.locator("aside").getByRole("link", { name: "Workspace" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Công cụ" })).toBeVisible();
  await settled(page);
  await page.getByRole("radio", { name: "Phần B" }).click();
  await expect(page.getByText("b dòng 1", { exact: true })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  await settled(page);
  await page.getByRole("radio", { name: "Phần B" }).click();
  expect(await enterCount(page)).toBe(0);

  // the nav to a page with a new title: the title words rise too
  await page.locator("aside").getByRole("link", { name: "Sub" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hộp thư" })).toBeVisible();
  expect(await wordCount(page)).toBeGreaterThan(0);
  await settled(page);

  // a SubNav item: "Hộp thư" does not change, so it stays still (apart from the chosen item's own `semi-select` reaction); the content pane animates
  await page.locator("[data-page-subnav]").getByRole("button", { name: "Đã gửi" }).click();
  await expect(page.getByText("sent thư 1", { exact: true })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  expect(await wordCount(page)).toBe(0);
  const still = await page.evaluate(() => ({
    header: Array.from(document.querySelectorAll("[data-page-header], [data-page-subnav]")).filter((el) => el.getAnimations({ subtree: true }).some((a) => "animationName" in a && (a as CSSAnimation).animationName !== "semi-select")).length,
    animated: Array.from(document.querySelectorAll("[data-page-body]")).filter((el) => el.getAnimations().some((a) => "animationName" in a)).length,
  }));
  expect(still.header).toBe(0);
  expect(still.animated).toBe(1);
  await settled(page);

  // Back out of the page, then Forward onto it: nothing plays
  await page.goBack();
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: "Hộp thư" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
});

test("Page change, setting on, 375x667 phone: a tab bar tab plays nothing (no tab-change motion at all, like iOS, no sliding mark), Back neither, and nothing shifts or scrolls (rule X5, C-150)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${BASE}/motion/orders`);
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  await expect(page.locator(PAGE)).toHaveAttribute("data-motion-enter", "done");
  expect(await enterCount(page)).toBe(0);

  const geometry = () =>
    page.evaluate(() => {
      // the page box and the card never move; only the content group rises by a transform, which takes no room
      const box = document.querySelector('[data-page-layout]:not([style*="display: none"])')!.getBoundingClientRect();
      const scroller = document.querySelector("[data-shell-card]") as HTMLElement | null;
      return { box: [box.x, box.y, box.width, box.height].map(Math.round), content: scroller?.scrollHeight ?? 0, scrollWidth: document.documentElement.scrollWidth, scrolled: scroller?.scrollTop ?? 0, winY: window.scrollY };
    });
  await page.locator('[data-semi="MobileTabBar"]').getByRole("link", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
  await expect(page.locator('[data-semi="MobileTabBar"] [data-slide-mark]')).toHaveCount(0);
  // the tab bar does not blink (the chosen tab's own press reaction, `semi-select`, is not a tab-change motion: DESIGN_SYSTEM §4g)
  expect(await page.evaluate(() => document.querySelector('[data-semi="MobileTabBar"]')!.getAnimations({ subtree: true }).filter((a) => "animationName" in a && (a as CSSAnimation).animationName !== "semi-select").length)).toBe(0);
  // layout is final from the first frame: same geometry while animating and after
  const during = await geometry();
  await settled(page);
  const after = await geometry();
  expect(after).toEqual(during);
  expect(after.scrollWidth).toBeLessThanOrEqual(375);
  expect(after.scrolled).toBe(0);
  expect(after.winY).toBe(0);

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Đơn hàng" })).toBeVisible();
  expect(await enterCount(page)).toBe(0);
});

test("Page change, setting on: <Page enter={false}> opts that page out even under a layout-level PageEnter; the same page without it plays (rule X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/orders`);
  await page.locator("aside").getByRole("link", { name: "Under" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ngoài layout" })).toBeVisible();
  expect(await enterCount(page)).toBeGreaterThan(0);
  await settled(page);

  await page.locator("aside").getByRole("link", { name: "Off" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ngoài layout" })).toBeVisible();
  await expect(page.locator(PAGE).getByText("Dòng 1")).toBeVisible();
  expect(await enterCount(page)).toBe(0);
  expect(await wordCount(page)).toBe(0);
});

test("The setting is also on a phone's 'Giao diện' screen, as a switch that turns the animation on (rule X5)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`http://127.0.0.1:${PRERENDER_PORT}/phone/data/settings?sub=appearance`);
  const screen = page.locator("[data-page-appearance]");
  const sw = screen.getByRole("switch", { name: "Hiệu ứng chuyển trang" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => localStorage.getItem("semi-page-motion"))).toBe("on");
});

test("Page change, setting on, phone: a SubNav item opens its screen with iOS's push, not the rise of the words and the content (rule X5, Z5: never both)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${BASE}/motion/sub`);
  await expect(page.locator("[data-page-subnav]").getByRole("button", { name: "Đã gửi" })).toBeVisible();
  expect(await wordCount(page)).toBe(0);
  await page.evaluate(() => {
    (window as unknown as { __pushed: boolean }).__pushed = false;
    new MutationObserver(() => {
      if (document.querySelector("[data-push]")) (window as unknown as { __pushed: boolean }).__pushed = true;
    }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-push"] });
  });
  await page.locator("[data-page-subnav]").getByRole("button", { name: "Đã gửi" }).click();
  await expect(page.getByText("sent thư 1", { exact: true }).first()).toBeVisible();
  expect(await wordCount(page)).toBe(0);
  expect(await enterCount(page)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __pushed: boolean }).__pushed)).toBe(true);
});

// Round 113y, where the nav (Y1 mark), motion (X5 / C-147) and Giao diện (Y7) drafts meet.
test("Setting on, a SubNav item: the selected mark slides to it AND the content animates AND the title (unchanged) stays still (Y1 + X5)", async ({ page }) => {
  await turnOn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/motion/sub`);
  const nav = page.locator("[data-page-subnav]");
  await expect(page.getByRole("heading", { level: 1, name: "Hộp thư" })).toBeVisible();
  const mark = nav.locator("[data-slide-mark]");
  await expect(mark).toHaveCount(1);
  const y0 = await mark.evaluate((el) => el.getBoundingClientRect().y);
  await expect(page.getByText("inbox thư 1", { exact: true })).toBeVisible();
  expect(await wordCount(page)).toBe(0);
  const sent = nav.getByRole("button", { name: "Đã gửi" });
  await sent.click();
  await expect(page.getByText("sent thư 1", { exact: true })).toBeVisible();
  // the content is one group that rises in; the title text did not change, so no word moves
  expect(await enterCount(page)).toBeGreaterThan(0);
  expect(await wordCount(page)).toBe(0);
  // the mark is the same element and ends on the chosen item (the click did not break it, nor the intent that starts the animation)
  await expect(mark).toHaveCount(1);
  await expect(sent).toHaveAttribute("data-subnav-active", "");
  await expect
    .poll(async () => {
      const m = await mark.evaluate((el) => el.getBoundingClientRect());
      const s = (await sent.boundingBox())!;
      return Math.abs(m.y - s.y) < 2 && m.y > y0 + 10;
    })
    .toBe(true);
});

test("Setting 'Hiệu ứng chuyển trang' is in the 'Giao diện' item pane of a phone's Settings, reached from its row (Y7 + X5)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${BASE}/phone/data/settings`);
  await page.getByRole("button", { name: "Giao diện" }).click();
  await expect(page).toHaveURL(/sub=appearance/);
  const pane = page.locator("[data-page-appearance]").filter({ visible: true });
  await expect(pane).toBeVisible();
  await expect(pane.getByRole("switch", { name: "Hiệu ứng chuyển trang" })).toHaveAttribute("aria-checked", "false");
  // it sits in the pane under the tab bar, not in an overlay
  await expect(page.locator("nav[data-semi=MobileTabBar]").filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole("dialog", { name: "Giao diện" })).toHaveCount(0);
});
