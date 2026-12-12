// One focus look (#357): outline 2px with offset 2 reaches 4px outside the element. Inside a scroller that clips
// (overflow-x-auto, so overflow-y is clipped too) or a p-0.5 track, that is cut off, so FilterChipRow chips and
// SegmentedControl items use the inset form (-outline-offset-2). Checks the classes in the sources and, with the real
// CSS, that the inset outline stays inside a clipped scroller with 2px padding.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { classCss } from "./text-sizes";

const src = (f: string) => readFileSync(`src/${f}.tsx`, "utf8");

test("FilterChipRow chips and clear button and SegmentedControl items use the inset focus outline (they sit in a clipping scroller)", () => {
  const chips = src("FilterChipRow");
  const chipClass = /const CHIP =\s*"([^"]+)"/.exec(chips)![1];
  const clear = /className="(shrink-0 h-(?:8|control)[^"]*focus-visible:outline-2[^"]*)"/.exec(chips)![1];
  const seg = /className=\{cn\(\s*"(relative z-10 inline-flex[^"]*)"/.exec(src("SegmentedControl"))![1];
  for (const [name, c] of Object.entries({ "FilterChip": chipClass, "clear button": clear, "SegmentedControl item": seg })) {
    expect(c, name).toContain("focus-visible:-outline-offset-2");
    expect(c, name).not.toMatch(/(?<!-)focus-visible:outline-offset-2/);
  }
});

test("the inset focus outline stays inside a clipping scroller; the outset form is cut off", async ({ page }) => {
  const inset = "focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid";
  const outset = "focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid";
  const css = await classCss(process.cwd(), `${inset} ${outset} flex overflow-x-auto overflow-y-hidden py-0.5 px-0.5 h-8 px-3 outline-none`.split(" "));
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div id="s" class="flex overflow-x-auto overflow-y-hidden py-0.5 px-0.5"><button id="a" class="h-8 px-3 outline-none ${inset}">A</button><button id="b" class="h-8 px-3 outline-none ${outset}">B</button></div></body></html>`);
  const reach = async (id: string) => {
    await page.focus(`#${id}`);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    return page.evaluate((i) => {
      const el = document.getElementById(i)!;
      const s = getComputedStyle(el);
      const out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
      const r = el.getBoundingClientRect();
      const box = document.getElementById("s")!.getBoundingClientRect();
      return { out, top: r.top - out - box.top, bottom: box.bottom - (r.bottom + out), focused: document.activeElement === el };
    }, id);
  };
  const a = await reach("a");
  expect(a.focused).toBe(true);
  expect(a.top).toBeGreaterThanOrEqual(0);
  expect(a.bottom).toBeGreaterThanOrEqual(0);
  const b = await reach("b");
  expect(b.top, "the outset outline would be clipped by the scroller: the reason for the inset form").toBeLessThan(0);
});
