// Every pressable reacts while it is pressed (round 113z, Z3; DESIGN_SYSTEM.md §4g): the docs site's pages are swept for
// an enabled button, link, tab, menu item, option, switch, checkbox or radio that no `:active` rule changes (lint/press-audit.mjs).
import { expect, test } from "@playwright/test";
import { pressAudit } from "../lint/press-audit.mjs";
import docs from "../examples/list.generated.json" with { type: "json" };

const PAGES = ["/", "/components/", "/foundations/", "/icons/", "/demo/app-shell/", ...["", "orders/", "inbox/", "settings/"].map((r) => `/demo/showcase/${r}`), ...docs.map((d) => `/components/${d.id}/`)];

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
