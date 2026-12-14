// The density audit's contract outside the browser (its behaviour on pages is tests/density.spec.ts, in test:ui):
// every budget it reports is documented, the source a browser tool evaluates parses on its own, and the CLI explains
// itself without Playwright.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DENSITY_RULES, byLevel, chromium, densityAudit, densitySnippet, launchChromium, summary } from "../density.mjs";

const root = join(import.meta.dirname, "../..");
const source = readFileSync(join(root, "lint/density.mjs"), "utf8");
const design = readFileSync(join(root, "docs/DESIGN_SYSTEM.md"), "utf8");

test("density: every rule it reports has a budget text and a row in DESIGN_SYSTEM.md §4c", () => {
  const section = design.slice(design.indexOf("## 4c."), design.indexOf("## 5. Card"));
  const reported = new Set([...source.matchAll(/hit\("([a-z-]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...reported].sort(), DENSITY_RULES.map(([id]) => id).sort());
  for (const [id] of DENSITY_RULES) assert.match(section, new RegExp(`\\| \`${id}\` \\|`), `${id} missing from §4c`);
});

test("density: the audit is self-contained, so a browser tool can evaluate its source", () => {
  assert.doesNotThrow(() => new Function(`return ${densitySnippet({ scope: "main" })}`));
  // Only browser globals: no import, require or reference to this module's other names.
  const body = densityAudit.toString();
  assert.doesNotMatch(body, /\b(?:import|require)\s*\(|DENSITY_RULES|runDensity|densitySnippet/);
});

test("density: the CLI prints its usage, and --snippet the expression", () => {
  const cli = (args) => spawnSync(process.execPath, [join(root, "cli/semi.mjs"), "density", ...args], { encoding: "utf8" });
  const help = cli([]);
  assert.equal(help.status, 2);
  assert.match(help.stdout, /semi density <url…>.*--theme dark,light/);
  assert.match(help.stdout, /820px and 375px/);
  assert.match(cli(["--snippet", "--scope", "#app"]).stdout, /^\(function densityAudit\(opts\)[\s\S]*\(\{"scope":"#app"\}\)\s*$/);
});

test("density: hits are the errors, warnings their own list", () => {
  const hit = { rule: "tight-box" };
  const warning = { rule: "action-off-screen", level: "warning" };
  assert.deepEqual(byLevel([warning, hit, warning]), { hits: [hit], warnings: [warning, warning] });
  assert.deepEqual(byLevel([]), { hits: [], warnings: [] });
  assert.equal(summary([], []), "ok");
  assert.equal(summary([], [warning]), "ok, 1 warning");
  assert.equal(summary([hit, hit], []), "2 hits");
  assert.equal(summary([hit], [warning, warning]), "1 hit, 2 warnings");
});

const PAGES = {
  // Unfolded 6-column table (980px wide): fits at 1280px, overflows action column (button, switch, styled link) at 820px and 375px.
  "/unfolded": `<main id="app"><div style="border:1px solid #ccc;border-radius:12px;overflow:hidden">
    <div style="overflow-x:auto"><table style="border-collapse:collapse;min-width:980px">
      <thead><tr><th><button style="border:0;background:none">Mã đơn</button></th><th>Khách hàng</th><th>Nguồn</th><th>Phụ trách</th><th><button style="border:0;background:none">Tổng</button></th><th>Thao tác</th></tr></thead>
      <tbody><tr>
        <td style="padding:10px 16px"><a href="#order">SO-1042</a></td>
        <td style="padding:10px 16px;min-width:220px">Cửa hàng Minh An</td>
        <td style="padding:10px 16px;min-width:180px">Website</td>
        <td style="padding:10px 16px;min-width:180px">Nguyễn Lan</td>
        <td style="padding:10px 16px;min-width:160px"><a href="#inv">1.250.000 ₫</a></td>
        <td style="padding:10px 16px;white-space:nowrap">
          <button id="edit-btn" style="height:34px;padding:0 12px">Sửa</button>
          <button id="row-switch" role="switch" aria-checked="true" style="width:36px;height:20px">Bật</button>
          <a id="styled-link" href="#approve" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border:1px solid #888;border-radius:8px">Duyệt</a>
        </td>
      </tr></tbody>
    </table></div>
  </div></main>`,
  // Same off-screen table paired with a tight-box error.
  "/unfolded-and-tight": `<main><div style="border:1px solid #ccc;border-radius:8px;width:320px;padding:2px 4px;height:56px"><p style="margin:0">Hộp chật</p></div>
    <div style="overflow-x:auto"><table style="min-width:980px"><tbody><tr><td style="min-width:860px">SO-1042</td><td><button>Xoá</button></td></tr></tbody></table></div></main>`,
  // Priority columns fold on touch <= 820px (requires BOTH <= 820px viewport width AND coarse pointer touch emulation to fit).
  "/folded": `<style>
    .p-col { min-width: 250px; }
    .folded-line { display: none; }
    @media (max-width: 900px) and (pointer: coarse) {
      .p-col { display: none; }
      .folded-line { display: block; font-size: 12px; color: #666; }
    }
  </style><main><div style="border:1px solid #ccc;border-radius:12px;overflow:hidden">
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">
      <thead><tr><th>Mã đơn</th><th class="p-col">Nguồn</th><th class="p-col">Phụ trách</th><th class="p-col">Ghi chú</th><th>Thao tác</th></tr></thead>
      <tbody><tr>
        <td style="padding:10px 16px"><div>SO-1042</div><div class="folded-line">Website · Nguyễn Lan</div></td>
        <td class="p-col" style="padding:10px 16px">Website</td>
        <td class="p-col" style="padding:10px 16px">Nguyễn Lan</td>
        <td class="p-col" style="padding:10px 16px">Giao giờ hành chính</td>
        <td style="padding:10px 16px;white-space:nowrap"><button style="height:34px;padding:0 12px">Sửa</button></td>
      </tr></tbody>
    </table></div>
  </div></main>`,
  // Non-wrapping horizontal toolbars: <input> + action button group (straddling 820px and 375px), SegmentedControl + buttons,
  // Tabs (including an in-tablist button) + sibling toolbar button, and Carousel + sibling toolbar button.
  "/toolbars": `<main style="display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
      <input type="search" aria-label="Tìm đơn rộng" style="flex:0 0 460px;height:34px;padding:0 12px;border:1px solid #ccc;border-radius:8px" />
      <div style="display:flex;gap:8px;flex:0 0 auto">
        <button style="height:34px;padding:0 14px;white-space:nowrap">Bộ lọc</button>
        <button style="height:34px;padding:0 14px;white-space:nowrap">Sắp xếp</button>
        <button style="height:34px;padding:0 14px;white-space:nowrap">Xuất CSV</button>
        <button id="tb-wide-create" style="height:34px;padding:0 14px;white-space:nowrap">Tạo đơn mới</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
      <input type="search" aria-label="Tìm đơn gọn" style="flex:0 0 180px;height:34px;padding:0 12px;border:1px solid #ccc;border-radius:8px" />
      <div style="display:flex;gap:8px;flex:0 0 auto">
        <button style="height:34px;padding:0 12px;white-space:nowrap">Bộ lọc</button>
        <button style="height:34px;padding:0 12px;white-space:nowrap">Xuất CSV</button>
        <button id="tb-narrow-create" style="height:34px;padding:0 12px;white-space:nowrap">Tạo đơn</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
      <div data-semi="SegmentedControl" style="flex:0 0 auto">
        <div role="radiogroup" aria-label="Trạng thái" style="display:inline-flex;gap:4px;padding:4px;background:#f2f2f2;border-radius:8px">
          ${["Tất cả (48)", "Chờ duyệt (12)", "Đang đóng gói (9)", "Đang giao (19)", "Hoàn tất (15)", "Đổi trả (4)", "Đã huỷ (2)"].map((lbl, i) => `<button role="radio" aria-checked="${i === 0}" style="min-width:105px;height:26px;padding:0 12px;white-space:nowrap">${lbl}</button>`).join("")}
        </div>
      </div>
      <div style="display:flex;gap:8px;flex:0 0 auto;margin-left:auto">
        <button style="height:34px;padding:0 14px;white-space:nowrap">Xuất báo cáo</button>
        <button id="tb-seg-create" style="height:34px;padding:0 14px;white-space:nowrap">Tạo phiếu</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
      <div role="tablist" aria-label="Phân loại" style="display:inline-flex;align-items:center;gap:12px;flex:0 0 auto">
        ${Array.from({ length: 8 }, (_, i) => `<button role="tab" aria-selected="${i === 0}" style="min-width:96px;height:34px;padding:0 12px;white-space:nowrap">Nhóm ${i + 1}</button>`).join("")}
        <button id="in-tablist-btn" style="height:28px;padding:0 10px;white-space:nowrap">+</button>
      </div>
      <button id="tb-tabs-export" style="flex:0 0 auto;height:34px;padding:0 14px;white-space:nowrap">Xuất danh sách</button>
    </div>
    <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
      <div style="display:flex;gap:8px;flex:0 0 auto">
        <div role="group" aria-roledescription="slide" style="width:360px;padding:12px"><button style="height:30px;padding:0 10px">Xem 1</button></div>
        <div role="group" aria-roledescription="slide" style="width:360px;padding:12px">Ảnh 2</div>
      </div>
      <button id="tb-slide-manage" style="flex:0 0 auto;height:34px;padding:0 14px;white-space:nowrap">Quản lý ảnh</button>
    </div>
  </main>`,
  // Intended scrollers (chip row, FilterChipRow, tablist, wrapped radiogroup, carousel/slide track) whose first action is visible, plus data-density-skip.
  "/scrollers": `<main style="display:flex;flex-direction:column;gap:16px">
    <div data-filter-row><div style="display:flex;gap:8px;overflow-x:auto">
      ${Array.from({ length: 10 }, (_, i) => `<button style="flex:0 0 auto;height:34px;padding:0 14px;border-radius:999px">Bộ lọc ${i + 1}</button>`).join("")}
    </div></div>
    <div data-filter-row><div style="display:flex;gap:8px;overflow-x:auto">
      <div role="radiogroup" style="display:flex;flex:0 0 auto">
        ${Array.from({ length: 8 }, (_, i) => `<button role="radio" aria-checked="${i === 0}" style="flex:0 0 auto;width:120px;height:30px">Kho ${i + 1}</button>`).join("")}
      </div>
      <button style="flex:0 0 auto;height:34px;padding:0 14px">Xoá lọc</button>
    </div></div>
    <div style="display:flex;gap:8px;overflow-x:auto">
      ${Array.from({ length: 10 }, (_, i) => `<button style="flex:0 0 auto;height:34px;padding:0 14px;border-radius:999px">Nhãn ${i + 1}</button>`).join("")}
    </div>
    <div role="tablist" style="display:flex;gap:16px;overflow-x:auto">
      ${Array.from({ length: 10 }, (_, i) => `<button role="tab" aria-selected="${i === 0}" style="flex:0 0 auto;height:36px">Mục ${i + 1}</button>`).join("")}
    </div>
    <div style="overflow-x:auto"><div role="radiogroup" style="display:inline-flex;gap:4px">
      ${Array.from({ length: 10 }, (_, i) => `<button role="radio" aria-checked="${i === 0}" style="flex:0 0 auto;height:30px;padding:0 12px">Kênh ${i + 1}</button>`).join("")}
    </div></div>
    <div style="display:flex;gap:12px;overflow-x:auto">
      ${Array.from({ length: 5 }, (_, i) => `<div role="group" aria-roledescription="slide" style="flex:0 0 240px;border:1px solid #ccc;border-radius:12px;padding:16px"><button style="height:34px;padding:0 12px">Slide ${i + 1}</button></div>`).join("")}
    </div>
    <div style="display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory">
      ${Array.from({ length: 5 }, (_, i) => `<div style="flex:0 0 240px;scroll-snap-align:start;border:1px solid #ccc;border-radius:12px;padding:16px"><button style="height:34px;padding:0 12px">Xem ${i + 1}</button></div>`).join("")}
    </div>
    <div data-density-skip="specimen" style="overflow-x:auto">
      <table style="min-width:980px"><tbody><tr><td style="min-width:860px">Mẫu</td><td><button>Ẩn</button></td></tr></tbody></table>
    </div>
  </main>`,
};

test("density: action-off-screen warns (exit 0) at 820/375 touch across dark,light, passes folded tables and chip rows, respects data-density-skip and --snippet (#305)", async (t) => {
  const pw = await chromium();
  const probe = pw && (await launchChromium(pw).catch((e) => void t.diagnostic(e.message)));
  if (!probe) return t.skip(process.env.PW_CHROMIUM ? `the browser in PW_CHROMIUM (${process.env.PW_CHROMIUM}) did not start` : "no Chrome / Playwright browser here");
  await probe.close();

  const dir = mkdtempSync(join(tmpdir(), "semi-density-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(PAGES)) {
    writeFileSync(
      join(dir, `${name.slice(1)}.html`),
      `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>th{padding:8px 16px;text-align:left}</style></head><body style="font:14px/1.5 sans-serif;margin:0;padding:20px;background:#fff;color:#222">${body}</body></html>`,
    );
  }
  const url = (path) => pathToFileURL(join(dir, `${path.slice(1)}.html`)).href;
  const cli = (args) => spawnSync(process.execPath, [join(root, "cli/semi.mjs"), "density", ...args], { encoding: "utf8" });

  // 1. Default run: dark,light × 1280, 820 (touch), 375 (touch). Warnings only -> exit 0.
  const unfolded = cli([url("/unfolded"), "--json"]);
  assert.equal(unfolded.status, 0, unfolded.stderr || unfolded.stdout);
  const rows = JSON.parse(unfolded.stdout);
  assert.deepEqual(
    rows.map((r) => [r.theme, r.width, r.hits.length, r.warnings.length > 0]),
    [
      ["dark", 1280, 0, false],
      ["dark", 820, 0, true],
      ["dark", 375, 0, true],
      ["light", 1280, 0, false],
      ["light", 820, 0, true],
      ["light", 375, 0, true],
    ],
  );
  const at820 = rows.find((r) => r.theme === "dark" && r.width === 820);
  assert.ok(at820.warnings.every((w) => w.rule === "action-off-screen" && w.level === "warning"));
  assert.deepEqual(at820.warnings.map((w) => w.where).sort(), ["button#edit-btn", "button#row-switch", "a#styled-link"].sort());

  // Markdown output names warning level and still exits 0; paired with a blocking budget hit it exits 1.
  const textOut = cli([url("/unfolded"), "--width", "820", "--theme", "dark"]);
  assert.equal(textOut.status, 0);
  assert.match(textOut.stdout, /· dark · 820px: ok, 3 warnings/);
  assert.match(textOut.stdout, /- warning `action-off-screen`/);

  const mixed = cli([url("/unfolded-and-tight"), "--width", "820", "--theme", "dark", "--json"]);
  assert.equal(mixed.status, 1);
  const [mixedRow] = JSON.parse(mixed.stdout);
  assert.deepEqual(mixedRow.hits.map((h) => h.rule), ["tight-box"]);
  assert.deepEqual(mixedRow.warnings.map((w) => [w.rule, w.level]), [["action-off-screen", "warning"]]);

  // 2. Folded table (priority columns hidden on 820px/375px touch) is clean across 1280, 820 and 375.
  const folded = cli([url("/folded"), "--width", "1280,820,375", "--theme", "dark,light", "--json"]);
  assert.equal(folded.status, 0);
  assert.deepEqual(JSON.parse(folded.stdout).map((r) => [r.theme, r.width, r.hits.length, r.warnings.length]), [
    ["dark", 1280, 0, 0],
    ["dark", 820, 0, 0],
    ["dark", 375, 0, 0],
    ["light", 1280, 0, 0],
    ["light", 820, 0, 0],
    ["light", 375, 0, 0],
  ]);

  // 2b. Non-wrapping horizontal toolbars (<input> + button group, SegmentedControl/Tabs/Carousel + right-side actions)
  //     fit at 1280px and warn action-off-screen at real 820px and 375px widths without flagging in-tablist buttons.
  const toolbars = cli([url("/toolbars"), "--width", "1280,820,375", "--theme", "light", "--json"]);
  assert.equal(toolbars.status, 0, toolbars.stderr || toolbars.stdout);
  const tbRows = JSON.parse(toolbars.stdout);
  assert.deepEqual(tbRows.find((r) => r.width === 1280).warnings, []);
  const tb820 = tbRows.find((r) => r.width === 820).warnings.map((w) => w.where);
  for (const id of ["button#tb-wide-create", "button#tb-seg-create", "button#tb-tabs-export", "button#tb-slide-manage"])
    assert.ok(tb820.includes(id), `expected ${id} in 820px toolbar warnings: ${tb820.join(", ")}`);
  assert.ok(!tb820.includes("button#in-tablist-btn"), "in-tablist button must stay exempt");
  const tb375 = tbRows.find((r) => r.width === 375).warnings.map((w) => w.where);
  for (const id of ["button#tb-wide-create", "button#tb-narrow-create", "button#tb-seg-create", "button#tb-tabs-export", "button#tb-slide-manage"])
    assert.ok(tb375.includes(id), `expected ${id} in 375px toolbar warnings: ${tb375.join(", ")}`);
  assert.ok(!tb375.includes("button#in-tablist-btn"), "in-tablist button must stay exempt at 375px");

  // 3. Chip rows, FilterChipRow, tablists, carousels and data-density-skip are clean at 820 and 375.
  const scrollers = cli([url("/scrollers"), "--width", "820,375", "--theme", "light", "--json"]);
  assert.equal(scrollers.status, 0);
  assert.deepEqual(JSON.parse(scrollers.stdout).map((r) => [r.width, r.hits.length, r.warnings.length]), [
    [820, 0, 0],
    [375, 0, 0],
  ]);

  // 4. --snippet evaluates cleanly in the browser at real 820px/375px widths, and /folded actually hides .p-col via @media (max-width: 900px).
  const expr = cli(["--snippet", "--scope", "#app"]).stdout.trim();
  const browser = await launchChromium(pw);
  try {
    for (const width of [820, 375]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true });
      await page.goto(url("/folded"));
      assert.deepEqual(
        await page.evaluate(() => [document.documentElement.clientWidth, getComputedStyle(document.querySelector(".p-col")).display]),
        [width, "none"],
      );
      await page.goto(url("/unfolded"));
      assert.equal(await page.evaluate(() => document.documentElement.clientWidth), width);
      const snippetHits = await page.evaluate((code) => (0, eval)(code), expr);
      assert.deepEqual(
        snippetHits.map((h) => [h.rule, h.where, h.level]),
        [
          ["action-off-screen", "button#edit-btn", "warning"],
          ["action-off-screen", "button#row-switch", "warning"],
          ["action-off-screen", "a#styled-link", "warning"],
        ],
      );
      await page.evaluate(() => document.querySelector("#app").setAttribute("data-density-skip", "specimen"));
      assert.deepEqual(await page.evaluate((code) => (0, eval)(code), expr), []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test("density: a layout's page column (<main>) is the page whatever its height; a card with the same text is not (#428)", async (t) => {
  const pw = await chromium();
  const browser = pw && (await launchChromium(pw).catch((e) => void t.diagnostic(e.message)));
  if (!browser) return t.skip(process.env.PW_CHROMIUM ? `the browser in PW_CHROMIUM (${process.env.PW_CHROMIUM}) did not start` : "no Chrome / Playwright browser here");
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const text = [30, 24, 20, 16, 12].map((px, i) => `<p style="margin:0;font-size:${px}px;color:${["#c00", "#080", "#00c", "#a0a", "#222"][i]}">Đơn hàng</p>`).join("");
  // AppShell's shape: a rounded surface under 90% of the viewport.
  const frame = "height:600px;padding:16px;background:#fff;border:1px solid #ccc;border-radius:16px";
  const rules = async (tag, attrs = "") => {
    await page.setContent(`<body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#eee"><${tag}${attrs} style="${frame}">${text}</${tag}></body>`);
    return (await page.evaluate(densityAudit, {})).map((h) => h.rule);
  };
  assert.deepEqual(await rules("main"), []);
  assert.deepEqual(await rules("div", ' role="main"'), []);
  assert.deepEqual(await rules("div"), ["type-mix", "colour-noise"]);
});
