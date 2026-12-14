// The density audit (lint/density.mjs) on hand-made pages: each rule catches its bad case and stays quiet on the
// good one next to it. Plain inline styles, so the defaults apply: 4px density unit, 34px control height.
import { expect, test, type Page } from "@playwright/test";
import { densityAudit, densitySnippet } from "../lint/density.mjs";

const ACCENT = "rgb(0, 174, 66)";
const BOX = "border:1px solid #ccc;border-radius:8px;width:320px;";

const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';

async function audit(page: Page, body: string, root = "") {
  await page.setContent(
    `<html style="--color-primary:${ACCENT};${/style="([^"]*)"/.exec(root)?.[1] ?? ""}"${root.replace(/\s*style="[^"]*"/, "")}><head>${VIEWPORT}</head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main>${body}</main></body></html>`,
  );
  return (await page.evaluate(densityAudit, { scope: "main" })).map((h) => h.rule);
}

const CASES: [string, string, string][] = [
  // [rule, bad, good]
  [
    "tight-box",
    `<div style="${BOX}padding:4px 6px"><p style="margin:0">Máy in X1 · đang in</p><p style="margin:0">Còn 42 phút</p></div>`,
    `<div style="${BOX}padding:16px"><p style="margin:0">Máy in X1 · đang in</p><p style="margin:0">Còn 42 phút</p></div>`,
  ],
  [
    "tight-row",
    `<ul style="margin:0;padding:0;list-style:none;width:320px">${"<li style='border-bottom:1px solid #ddd;padding:1px 12px'>Đơn SO-1042</li>".repeat(4)}</ul>`,
    `<ul style="margin:0;padding:0;list-style:none;width:320px">${"<li style='border-bottom:1px solid #ddd;padding:10px 12px'>Đơn SO-1042</li>".repeat(4)}</ul>`,
  ],
  [
    "tight-row",
    `<nav style="width:320px">${"<a href='#' style='display:block;height:24px;padding:0 12px'>Cài đặt</a>".repeat(4)}</nav>`,
    `<nav style="width:320px">${"<a href='#' style='display:flex;align-items:center;height:36px;padding:0 12px'>Cài đặt</a>".repeat(4)}</nav>`,
  ],
  [
    "box-nesting",
    `<div style="${BOX}width:520px;padding:16px"><div style="${BOX}width:460px;padding:16px"><div style="${BOX}width:400px;padding:16px"><div style="${BOX}padding:16px;height:60px">Chi tiết</div></div></div></div>`,
    `<div style="${BOX}width:520px;padding:16px"><div style="${BOX}width:460px;padding:16px"><div style="${BOX}padding:16px;height:60px">Chi tiết</div></div></div>`,
  ],
  [
    "type-mix",
    `<div style="${BOX}padding:16px">${[26, 18, 15, 14, 11].map((s) => `<div style="font-size:${s}px">Doanh thu ${s}</div>`).join("")}</div>`,
    `<div style="${BOX}padding:16px">${[26, 14, 12, 11].map((s) => `<div style="font-size:${s}px">Doanh thu ${s}</div>`).join("")}</div>`,
  ],
  [
    "colour-noise",
    `<div style="${BOX}padding:16px">${["#d11", "#1a4", "#15c", "#a2c"].map((c) => `<div style="color:${c}">Trạng thái</div>`).join("")}</div>`,
    `<div style="${BOX}padding:16px">${["#d11", "#1a4", "#15c", "#555"].map((c) => `<div style="color:${c}">Trạng thái</div>`).join("")}</div>`,
  ],
  [
    "primary-actions",
    `<form><button style="background:${ACCENT};color:#fff">Lưu</button><button style="background:${ACCENT};color:#fff">Gửi</button></form>`,
    `<form><button style="background:${ACCENT};color:#fff">Lưu</button><button style="background:#eee">Huỷ</button><button role="switch" aria-checked="true" style="background:${ACCENT}">on</button><button data-split-menu aria-haspopup="menu" style="background:${ACCENT}">▾</button></form>`,
  ],
  [
    // Main buttons are neutral (C-128): bg-main-button says so; an inverse button of the same fill is not one.
    "primary-actions",
    `<form><button class="bg-main-button" style="background:#111;color:#fff">Lưu</button><button class="bg-main-button" style="background:#111;color:#fff">Gửi</button></form>`,
    `<form><button class="bg-main-button" style="background:#111;color:#fff">Lưu</button><button style="background:#111;color:#fff">Thêm</button></form>`,
  ],
  [
    // The same screen shown in light and in dark (nested data-theme scopes): one main button in each, not two in one view.
    "primary-actions",
    `<div data-theme="light"><button style="background:${ACCENT};color:#fff">Lưu</button><button style="background:${ACCENT};color:#fff">Gửi</button></div>`,
    `<div data-theme="light"><button style="background:${ACCENT};color:#fff">Lưu</button></div><div data-theme="dark"><button style="background:${ACCENT};color:#fff">Lưu</button></div>`,
  ],
  [
    // 1.0: nav's mainAction (<nav>) is its own scope, separate from the page's one filled brand button.
    "primary-actions",
    `<nav><button style="background:${ACCENT};color:#fff">Tạo mới</button><button style="background:${ACCENT};color:#fff">Khác</button></nav>`,
    `<nav><button style="background:${ACCENT};color:#fff">Tạo mới</button></nav><div><button style="background:${ACCENT};color:#fff">Lưu</button></div>`,
  ],
  [
    "cramped-boxes",
    `<div style="display:flex;gap:4px"><div style="${BOX}width:200px;padding:16px">Một</div><div style="${BOX}width:200px;padding:16px">Hai</div></div>`,
    `<div style="display:flex;gap:16px"><div style="${BOX}width:200px;padding:16px">Một</div><div style="${BOX}width:200px;padding:16px">Hai</div></div>`,
  ],
  [
    "double-line",
    `<div style="${BOX}overflow:hidden">${"<div style='border-bottom:1px solid #ddd;padding:10px 16px'>Hàng</div>".repeat(3)}</div>`,
    `<div style="${BOX}overflow:hidden">${"<div style='border-bottom:1px solid #ddd;padding:10px 16px'>Hàng</div>".repeat(2)}<div style="padding:10px 16px">Hàng</div></div>`,
  ],
];

for (const [rule, bad, good] of CASES) {
  test(`density · ${rule} · catches ${bad.slice(0, 40)}`, async ({ page }) => {
    expect(await audit(page, bad)).toContain(rule);
  });
  test(`density · ${rule} · passes ${good.slice(0, 40)}`, async ({ page }) => {
    expect(await audit(page, good)).toEqual([]);
  });
}

test("density · what it leaves alone: trees, field frames, specimens, clamped text, chips, scrolled tables", async ({ page }) => {
  const hits = await audit(
    page,
    `<ul role="tree" style="margin:0;padding:0;width:320px">${"<li role='treeitem' style='height:28px;cursor:pointer'>src</li>".repeat(4)}</ul>
     <div style="${BOX}border-radius:12px;padding:6px;height:90px"><textarea style="width:100%;border:0"></textarea><button>Gửi</button></div>
     <div data-density-skip="type scale" style="${BOX}padding:16px">${[26, 22, 18, 15, 14, 12, 11].map((s) => `<div style="font-size:${s}px">Aa ${s}</div>`).join("")}</div>
     <div style="${BOX}box-sizing:border-box;padding:16px;height:56px"><p style="margin:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical">Một dòng rất dài bị cắt bớt cho vừa khung thẻ này và không được tính là sát mép</p></div>
     <div style="${BOX}padding:16px"><span style="border:1px solid #ccc;border-radius:999px;padding:1px 6px">Online</span></div>
     <div style="${BOX}padding:0;overflow:hidden"><div style="overflow-x:auto;padding:12px 0"><div style="width:900px;padding:0 16px">Mã đơn · Khách hàng · Trạng thái · Tổng · Ngày tạo · Ghi chú</div></div></div>`,
  );
  expect(hits).toEqual([]);
});

test("density · lengths follow the density unit: compact allows less, airy asks for more", async ({ page }) => {
  const card = `<div style="${BOX}padding:12px;height:40px">Máy in X1</div>`;
  expect(await audit(page, card)).toEqual([]);
  await page.evaluate(() => document.documentElement.style.setProperty("--spacing", "0.2875rem"));
  expect(await page.evaluate(densityAudit, { scope: "main" })).toEqual([expect.objectContaining({ rule: "tight-box" })]);
});

test("density · type-mix: under a text size (nothing set on <html> = dense, #287) text-control and text-chrome are one step; the opt-out changes nothing", async ({ page }) => {
  const box = (label: number, extra = "") => `<div style="${BOX}padding:16px"${extra}>${[20, 16, 15, label, 12].map((s) => `<div style="font-size:${s}px">Aa ${s}</div>`).join("")}</div>`;
  const vars = (label: number, chrome: number, ui: number) => ` data-text-size="dense" style="--text-control:${label}px;--text-chrome:${chrome}px;--text-ui:${ui}px"`;
  expect(await audit(page, box(13))).toEqual(["type-mix"]); // five sizes, no text size
  expect(await audit(page, `<div style="--text-control:13px;--text-chrome:12px;--text-ui:15px">${box(13)}</div>`)).toEqual(["type-mix"]); // the variables alone do nothing
  expect(await audit(page, `<div${vars(13, 12, 15)}>${box(13)}</div>`)).toEqual([]); // label 13 counts as caption 12
  expect(await audit(page, `<div data-text-size="today" style="--text-control:13px;--text-chrome:12px;--text-ui:15px">${box(13)}</div>`)).toEqual(["type-mix"]); // an unknown value
  expect(await audit(page, `<div${vars(13, 12, 15)}>${box(14)}</div>`)).toEqual(["type-mix"]); // a fifth size that is not the label
  // touch dense: the label is the content size, so it stays a step of its own (it is already counted as text-ui)
  expect(await audit(page, `<div${vars(15, 13, 15)}>${box(13)}</div>`)).toEqual(["type-mix"]);
  // on <html>: nothing set is dense, the opt-out is one size as on v1.4.0 (a dense wrapper inside it still counts)
  const sheet = ' style="--text-control:13px;--text-chrome:12px;--text-ui:15px"';
  expect(await audit(page, box(13), sheet)).toEqual([]);
  expect(await audit(page, box(13), ` data-text-size="today"${sheet}`)).toEqual([]);
  expect(await audit(page, box(13), ` data-text-size="legacy"${sheet}`)).toEqual(["type-mix"]);
  expect(await audit(page, `<div${vars(13, 12, 15)}>${box(13)}</div>`, ' data-text-size="legacy"')).toEqual([]);
});

test("density · action-off-screen (#305): warns on off-screen table/row actions at 820/375 touch; leaves folded tables, chip rows, tablists, carousels and data-density-skip alone", async ({ browser }) => {
  const snippet = densitySnippet({ scope: "main" });
  for (const width of [820, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true });

    // 1. Table with off-screen action column (button, switch, styled link) -> warning; plain link & sort header -> ignored.
    await page.setContent(
      `<html style="--color-primary:${ACCENT}"><head>${VIEWPORT}<style>th{padding:8px 16px;text-align:left}</style></head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main>
        <div style="border:1px solid #ccc;border-radius:12px;overflow:hidden"><div style="overflow-x:auto">
          <table style="border-collapse:collapse;min-width:980px">
            <thead><tr><th>Mã</th><th>Khách</th><th><button style="border:0;background:none">Tổng ↑</button></th><th>Thao tác</th></tr></thead>
            <tbody><tr>
              <td style="padding:10px 16px;min-width:260px">SO-1042</td>
              <td style="padding:10px 16px;min-width:340px">Cửa hàng Minh An</td>
              <td style="padding:10px 16px;min-width:260px"><a href="#plain">1.250.000 ₫</a></td>
              <td style="padding:10px 16px;white-space:nowrap">
                <button id="act-btn" style="height:34px;padding:0 12px">Sửa</button>
                <button id="act-sw" role="switch" aria-checked="false" style="width:36px;height:20px">Bật</button>
                <a id="act-link" href="#go" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;background:#eee;border-radius:8px">Mở</a>
              </td>
            </tr></tbody>
          </table>
        </div></div>
      </main></body></html>`,
    );
    expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
    const found = await page.evaluate(densityAudit, { scope: "main" });
    expect(found.map((h) => [h.rule, h.where, h.level]), `width ${width}`).toEqual([
      ["action-off-screen", "button#act-btn", "warning"],
      ["action-off-screen", "button#act-sw", "warning"],
      ["action-off-screen", "a#act-link", "warning"],
    ]);
    // --snippet evaluates to the exact same warning objects.
    expect(await page.evaluate((code) => (0, eval)(code), snippet)).toEqual(found);

    // 4. data-density-skip suppresses action-off-screen.
    await page.evaluate(() => document.querySelector("main > div")!.setAttribute("data-density-skip", "specimen"));
    expect(await page.evaluate(densityAudit, { scope: "main" })).toEqual([]);

    // 2. Folded table whose secondary columns hide under @media (max-width: 900px) so remaining columns + action fit -> clean.
    await page.setContent(
      `<html><head>${VIEWPORT}<style>.p-col{min-width:260px}@media (max-width:900px) and (pointer:coarse){.p-col{display:none}}</style></head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main>
        <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">
          <thead><tr><th>Mã</th><th class="p-col">Nguồn</th><th class="p-col">Phụ trách</th><th class="p-col">Ghi chú</th><th>Thao tác</th></tr></thead>
          <tbody><tr>
            <td style="padding:10px 16px"><div>SO-1042</div><div style="font-size:12px;color:#666">Cửa hàng Minh An · 1.250.000 ₫</div></td>
            <td class="p-col" style="padding:10px 16px">Website</td>
            <td class="p-col" style="padding:10px 16px">Nguyễn Lan</td>
            <td class="p-col" style="padding:10px 16px">Giao sáng</td>
            <td style="padding:10px 16px;text-align:right"><button style="height:34px;padding:0 12px">Sửa</button></td>
          </tr></tbody>
        </table></div>
      </main></body></html>`,
    );
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".p-col")!).display)).toBe("none");
    expect(await page.evaluate(densityAudit, { scope: "main" })).toEqual([]);

    // 3. Chip rows, tablist, wrapped radiogroup, snap carousel and peeking-card rail (>= 3 framed cards) -> clean;
    //    a carousel whose first action sits off screen -> warns.
    await page.setContent(
      `<html><head>${VIEWPORT}</head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;gap:8px;overflow-x:auto">
          ${Array.from({ length: 12 }, (_, i) => `<button style="flex:0 0 auto;height:34px;padding:0 14px;border-radius:999px">Chip ${i + 1}</button>`).join("")}
        </div>
        <div role="tablist" style="display:flex;gap:16px;overflow-x:auto">
          ${Array.from({ length: 12 }, (_, i) => `<button role="tab" aria-selected="${i === 0}" style="flex:0 0 auto;height:36px">Tab ${i + 1}</button>`).join("")}
        </div>
        <div style="overflow-x:auto"><div role="radiogroup" style="display:inline-flex;gap:4px">
          ${Array.from({ length: 12 }, (_, i) => `<button role="radio" aria-checked="${i === 0}" style="flex:0 0 auto;height:30px;padding:0 12px">Lọc ${i + 1}</button>`).join("")}
        </div></div>
        <div style="display:flex;gap:12px;overflow-x:auto">
          ${Array.from({ length: 6 }, (_, i) => `<div style="flex:0 0 220px;border:1px solid #ccc;border-radius:12px;padding:16px"><button style="height:34px;padding:0 12px">Thẻ ${i + 1}</button></div>`).join("")}
        </div>
      </main></body></html>`,
    );
    expect(await page.evaluate(densityAudit, { scope: "main" })).toEqual([]);

    await page.setContent(
      `<html><head>${VIEWPORT}</head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main>
        <div style="display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory">
          <div style="flex:0 0 900px;scroll-snap-align:start;padding:16px">Ảnh giới thiệu</div>
          <div style="flex:0 0 260px;scroll-snap-align:start;padding:16px"><button id="late-cta" style="height:34px;padding:0 12px">Bắt đầu</button></div>
        </div>
      </main></body></html>`,
    );
    expect(await page.evaluate(densityAudit, { scope: "main" })).toEqual([
      expect.objectContaining({ rule: "action-off-screen", where: "button#late-cta", level: "warning" }),
    ]);

    // 5. Non-wrapping horizontal toolbars (<input> + action button group straddling sRight, and SegmentedControl / Tabs / Carousel
    //    beside right-side toolbar buttons) warn action-off-screen without flagging buttons inside [role=tablist] / [role=radiogroup].
    const inputWidth = width === 820 ? 460 : 180;
    await page.setContent(
      `<html><head>${VIEWPORT}</head><body style="font:14px/1.5 sans-serif;margin:0;padding:24px;background:#fff;color:#222"><main style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
          <input type="search" aria-label="Tìm kiếm" style="flex:0 0 ${inputWidth}px;height:34px;padding:0 12px;border:1px solid #ccc;border-radius:8px" />
          <div style="display:flex;gap:8px;flex:0 0 auto">
            <button style="height:34px;padding:0 14px;white-space:nowrap">Bộ lọc</button>
            <button style="height:34px;padding:0 14px;white-space:nowrap">Sắp xếp</button>
            <button style="height:34px;padding:0 14px;white-space:nowrap">Xuất CSV</button>
            <button id="tb-input-cta" style="height:34px;padding:0 14px;white-space:nowrap">Tạo đơn mới</button>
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
            <button id="tb-seg-cta" style="height:34px;padding:0 14px;white-space:nowrap">Tạo phiếu</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
          <div role="tablist" aria-label="Phân loại" style="display:inline-flex;align-items:center;gap:12px;flex:0 0 auto">
            ${Array.from({ length: 8 }, (_, i) => `<button role="tab" aria-selected="${i === 0}" style="min-width:96px;height:34px;padding:0 12px;white-space:nowrap">Nhóm ${i + 1}</button>`).join("")}
            <button id="in-tablist-add" style="height:28px;padding:0 10px;white-space:nowrap">+</button>
          </div>
          <button id="tb-tabs-cta" style="flex:0 0 auto;height:34px;padding:0 14px;white-space:nowrap">Xuất danh sách</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;overflow-x:auto">
          <div style="display:flex;gap:8px;flex:0 0 auto">
            <div role="group" aria-roledescription="slide" style="width:360px;padding:12px"><button style="height:30px;padding:0 10px">Xem 1</button></div>
            <div role="group" aria-roledescription="slide" style="width:360px;padding:12px">Ảnh 2</div>
          </div>
          <button id="tb-slide-cta" style="flex:0 0 auto;height:34px;padding:0 14px;white-space:nowrap">Quản lý ảnh</button>
        </div>
      </main></body></html>`,
    );
    const tbFound = await page.evaluate(densityAudit, { scope: "main" });
    const tbWhere = tbFound.map((h) => h.where);
    expect(tbFound.every((h) => h.rule === "action-off-screen" && h.level === "warning")).toBe(true);
    expect(tbWhere, `toolbar warnings at ${width}px`).toEqual(
      expect.arrayContaining(["button#tb-input-cta", "button#tb-seg-cta", "button#tb-tabs-cta", "button#tb-slide-cta"]),
    );
    expect(tbWhere).not.toContain("button#in-tablist-add");

    await page.close();
  }
});

test("density · real Semi DataTable (priority folded) and FilterChipRow stay clean on touch (#305)", async ({ browser }) => {
  for (const [path, widths] of [
    ["/components/data-table/", [820, 375]],
    ["/components/filter-chip-row/", [820, 375]],
    ["/components/tabs/", [820, 375]],
    ["/components/carousel/", [820, 375]],
  ] as const) {
    for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true });
      await page.goto(path);
      await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
      expect(await page.evaluate(densityAudit, { scope: "main" }), `${path} at ${width}px`).toEqual([]);
      await page.close();
    }
  }
});
