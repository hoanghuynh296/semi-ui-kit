// Every pressable reacts while it is pressed (round 113z, Z3; DESIGN_SYSTEM.md §4g): the docs site's pages are swept for
// an enabled button, link, tab, menu item, option, switch, checkbox or radio that no `:active` rule changes (lint/press-audit.mjs).
import { expect, test } from "@playwright/test";
import { pressAudit } from "../lint/press-audit.mjs";
import docs from "../examples/list.generated.json" with { type: "json" };

// (The showcase, app/demo/showcase, is a test product that judges Semi and is not edited: its own bare buttons are not swept.)
const PAGES = ["/", "/components/", "/foundations/", "/icons/", "/demo/app-shell/", ...docs.map((d) => `/components/${d.id}/`)];

test("every pressable on the docs site reacts while pressed", async ({ page }) => {
  test.setTimeout(240_000);
  const found: Record<string, string[]> = {};
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const hits = await page.evaluate(pressAudit, { classes: Number(process.env.PRESS_CLASSES || 6) });
    for (const h of hits) (found[`${h.semi || "-"} ${h.tag}${h.role ? `[${h.role}]` : ""} ${h.cls}`] ??= []).push(`${path} "${h.name}"`);
  }
  if (process.env.PRESS_OUT) (await import("node:fs")).writeFileSync(process.env.PRESS_OUT, JSON.stringify(found, null, 1));
  const lines = Object.entries(found).map(([k, v]) => `${k}  (${v.length}) e.g. ${v[0]}`);
  console.log(lines.join("\n"));
  expect(lines, "pressables with no :active reaction").toEqual([]);
});

// The selection reaction of a nav (Z3): pressed, an item's content settles to 96%; when another item is chosen it plays
// once (`data-nav-pop`, the selected mark `data-mark-pop`), always (also with the page-animation setting off), never under
// reduced motion, and nothing moves (no layout shift).
test("nav items: pressed content settles to 96%, a chosen item pops once, none under reduced motion", async ({ page }) => {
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
  expect(await kid.evaluate((el) => getComputedStyle(el).scale)).toBe("0.96");
  expect((await other.boundingBox())!.width).toBeCloseTo(box.width, 0); // the row itself does not shrink
  await page.mouse.up();
  await page.mouse.move(0, 0);
  // choosing: the observer marks the new item once
  await page.evaluate(() => {
    (window as unknown as { pops: number }).pops = 0;
    new MutationObserver((rs) => rs.forEach((r) => { if ((r.target as Element).hasAttribute("data-nav-pop")) (window as unknown as { pops: number }).pops++; })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-nav-pop"] });
  });
  const second = page.locator("[data-nav-item]:not([data-nav-on]):visible").first();
  await second.click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { pops: number }).pops)).toBeGreaterThan(0);
  expect(await page.locator("[data-nav-pop]").count()).toBe(0); // ended
  // reduced motion: no press settle
  await page.emulateMedia({ reducedMotion: "reduce" });
  const again = page.locator("[data-nav-item]:not([data-nav-on]):visible").first();
  const b2 = (await again.boundingBox())!;
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(260);
  expect(await again.locator("> *").first().evaluate((el) => getComputedStyle(el).scale)).toBe("none");
  await page.mouse.up();
});
