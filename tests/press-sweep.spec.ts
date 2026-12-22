// Every pressable reacts while it is pressed (round 113z, Z3; DESIGN_SYSTEM.md §4g): the docs site's pages are swept for
// an enabled button, link, tab, menu item, option, switch, checkbox or radio that no `:active` rule changes (lint/press-audit.mjs).
import { expect, test } from "@playwright/test";
import { pressAudit } from "../lint/press-audit.mjs";
import docs from "../examples/list.generated.json" with { type: "json" };

// (The showcase, app/demo/showcase, is a test product that judges Semi and is not edited: its own bare buttons are not swept.)
const PAGES = ["/", "/components/", "/foundations/", "/icons/", "/demo/app-shell/", ...docs.map((d) => `/components/${d.id}/`)];

// In chunks of 10 pages, so each is a test of its own: one test of all 120 pages took 85s alone and passed 240s on a loaded runner,
// and a chunk of 20 (13s here, no request left open) passed the 120s limit of a loaded CI shard
const CHUNK = 10;
for (let i = 0; i < PAGES.length; i += CHUNK)
  test(`every pressable on the docs site reacts while pressed (pages ${i + 1}-${Math.min(i + CHUNK, PAGES.length)})`, async ({ page }) => {
    test.setTimeout(120_000);
    const found: Record<string, string[]> = {};
    for (const path of PAGES.slice(i, i + CHUNK)) {
      await page.goto(path);
      // a page that never goes idle names itself, not the whole chunk's timeout
      await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => { throw new Error(`${path} did not go network-idle in 30s`); });
      const hits = await page.evaluate(pressAudit, { classes: Number(process.env.PRESS_CLASSES || 6) });
      for (const h of hits) (found[`${h.semi || "-"} ${h.tag}${h.role ? `[${h.role}]` : ""} ${h.cls}`] ??= []).push(`${path} "${h.name}"`);
    }
    // PRESS_OUT: one file for every chunk, a line of JSON per chunk ({ pages, found }). Chunks run in parallel workers, and an append of one
    // line is safe where read-merge-write is not. Delete the file before a run: it is appended to.
    if (process.env.PRESS_OUT) (await import("node:fs")).appendFileSync(process.env.PRESS_OUT, JSON.stringify({ pages: `${i + 1}-${Math.min(i + CHUNK, PAGES.length)}`, found }) + "\n");
    const lines = Object.entries(found).map(([k, v]) => `${k}  (${v.length}) e.g. ${v[0]}`);
    console.log(lines.join("\n"));
    expect(lines, "pressables with no :active reaction").toEqual([]);
  });

// One reaction per tap (round 114c, E4): a nav item pressed goes to its press scale ON THE ITEM (0.99 a wide row; never its
// text span, so a label cannot shift); when the route commits the pressed item does NOT replay; an item chosen without a
// press on it (the keyboard) settles once, however many attributes flip; the mark never pops; none under reduced motion.
test("nav items: the item presses to 99% itself, a pressed item never replays, a chosen one settles once", async ({ page }) => {
  await page.goto("/demo/app-shell/");
  await page.waitForLoadState("networkidle");
  const items = page.locator("[data-nav-item]:visible");
  expect(await items.count()).toBeGreaterThan(2);
  const other = page.locator("[data-nav-item]:not([data-nav-on]):visible").first();
  const kid = other.locator("> *").first();
  const box = (await other.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(260);
  expect(await other.evaluate((el) => getComputedStyle(el).scale)).toBe("0.99");
  expect(await kid.evaluate((el) => getComputedStyle(el).scale)).toBe("none"); // the text span does not scale
  await page.mouse.up();
  await page.mouse.move(0, 0);
  // counts how many times an animation is started: `data-nav-pop` set (old value null), the mark's `data-mark-pop` never
  await page.evaluate(() => {
    const w = window as unknown as { pops: number; markPops: number };
    w.pops = 0;
    w.markPops = 0;
    new MutationObserver((rs) =>
      rs.forEach((r) => {
        if (r.attributeName === "data-nav-pop" && r.oldValue === null && (r.target as Element).hasAttribute("data-nav-pop")) w.pops++;
        if (r.attributeName === "data-mark-pop") w.markPops++;
      }),
    ).observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["data-nav-pop", "data-mark-pop"] });
  });
  const second = page.locator("button[data-nav-item]:not([data-nav-on]):visible").first();
  await second.click(); // pressed: it already answered
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as unknown as { pops: number }).pops)).toBe(0);
  // chosen without a press (Enter on the keyboard): one settle, and the pop ends
  const third = page.locator("button[data-nav-item]:not([data-nav-on]):visible").first();
  await third.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as unknown as { pops: number }).pops)).toBe(1);
  expect(await page.evaluate(() => (window as unknown as { markPops: number }).markPops)).toBe(0);
  expect(await page.locator("[data-nav-pop]").count()).toBe(0); // ended
  // reduced motion: no press
  await page.emulateMedia({ reducedMotion: "reduce" });
  const again = page.locator("[data-nav-item]:not([data-nav-on]):visible").first();
  const b2 = (await again.boundingBox())!;
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(260);
  expect(await again.evaluate((el) => getComputedStyle(el).scale)).toBe("none");
  await page.mouse.up();
});

// The three press sizes (E4): the tab bar and tabs use 0.98, an icon-only control 0.95, a button 0.98 (the tokens).
test("press tokens: 0.95 icon-only, 0.98 button, 0.99 wide row", async ({ page }) => {
  await page.goto("/components/button/");
  const v = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return ["--motion-press-icon", "--motion-press", "--motion-press-row"].map((n) => cs.getPropertyValue(n).trim());
  });
  expect(v.map(Number)).toEqual([0.95, 0.98, 0.99]);
});

// A rail holds icon-only items: the main nav's below 120px and a SubNav's beside the content press to the icon token (E4, 0.95)
test("rail items press to 0.95, the expanded nav's rows to 0.99", async ({ page }) => {
  const scaleWhilePressed = async (sel: string) => {
    const item = page.locator(sel).first();
    const box = (await item.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(260);
    const scale = await item.evaluate((el) => getComputedStyle(el).scale);
    await page.mouse.up();
    await page.mouse.move(0, 0);
    return scale;
  };
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/demo/app-shell/");
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.querySelector("[data-semi-nav-panel]")!.getBoundingClientRect().width)).toBeLessThan(120);
  expect(await scaleWhilePressed("[data-semi-nav-panel] [data-nav-item]:not([data-nav-on]):visible")).toBe("0.95");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo/app-shell/");
  await page.waitForLoadState("networkidle");
  expect(await scaleWhilePressed("[data-semi-nav-panel] [data-nav-item]:not([data-nav-on]):visible")).toBe("0.99");
});
