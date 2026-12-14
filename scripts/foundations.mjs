// The foundations of the Semi docs site, read from tokens/ (the same files the CSS is built from), so the page can
// never show values the system does not use: surfaces, text tiers, lines and fills per theme, the type scale, the shape
// (radius, control height, card border, fonts), the z-index and motion scales.
//   site/foundations.generated.ts   imported by app/foundations/page.tsx; written by build-manifest (do not edit)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { iconRoles, textSizeIds, textSizeTable } from "./token-css.mjs";

const SURFACES = [
  ["color-canvas", "bg-canvas", "Nền trang, khung quanh các panel"],
  ["color-app", "bg-app", "Cột nội dung, chứa header của route"],
  ["color-panel", "bg-panel", "Panel nav, thẻ nội dung, sub-nav, modal"],
  ["color-field", "bg-field", "Nền ô nhập"],
  ["color-field-focus", "bg-field-focus", "Nền ô nhập khi focus (tối hơn một bậc)"],
  ["color-raised", "bg-raised", "Track segmented, nút toolbar, vạch chia nhóm nav"],
  ["color-raised-2", "bg-raised-2", "Viên đang chọn của segmented (trên track raised)"],
];

const TEXT = [
  ["color-text-strong", "text-strong", "Tiêu đề, mục đang chọn, giá trị"],
  ["color-text-body", "text-body", "Chữ trong thẻ, nội dung"],
  ["color-text-muted", "text-muted", "Mô tả, tab / nav chưa chọn, breadcrumb, placeholder"],
  ["color-text-faint", "text-faint", "Nhãn nhóm, gợi ý phím, \"Untitled\""],
  ["color-field-line", "border-field-line", "Viền ô nhập lúc nghỉ"],
  ["color-field-line-focus", "border-field-line-focus", "Viền ô nhập khi focus"],
  ["color-outline-line", "border-outline-line", "Viền nút outline"],
  ["color-item-hover", "bg-item-hover", "Hover của dòng, mục nav và sub-nav"],
  ["color-item-selected", "bg-item-selected", "Mục nav đang chọn, dòng đang mở"],
  ["color-item-checked", "bg-item-checked", "Dòng / thẻ được tick khi chọn nhiều"],
  ["color-subtle-button", "bg-subtle-button", "Nền nút thường trong nội dung"],
  ["color-main-button", "bg-main-button", "Nút chính: trung tính; màu brand khi sản phẩm chọn"],
  ["color-primary", "bg-primary", "Màu brand: nút đặc trưng, badge đếm, gạch chân tab lớn đang chọn"],
];

const CONTRAST = [
  ["color-text-muted", "text-muted"],
  ["color-text-faint", "text-faint"],
  ["color-line", "border-line"],
  ["color-divider", "border-divider"],
  ["color-field-line", "border-field-line"],
  ["color-outline-line", "border-outline-line"],
  ["color-control-line", "border-control-line"],
];

export function foundationsSource(root) {
  const tokens = JSON.parse(readFileSync(join(root, "tokens/tokens.json"), "utf8"));
  // Readable values: "color-mix(in oklab, var(--semi-text-muted) 65%, transparent)" → "text-muted 65%",
  // "var(--color-primary-500)" → "primary-500".
  const short = (v) =>
    String(v)
      .replace(/color-mix\(in oklab, var\(--(?:semi|color)-([\w-]+)\) (\d+%), transparent\)/g, "$1 $2")
      .replace(/var\(--(?:semi|color)-([\w-]+)\)/g, "$1");
  const pick = (k) => ({ dark: short(tokens.semantic[k].dark), light: short(tokens.semantic[k].light) });
  const data = {
    surfaces: SURFACES.map(([key, cls, note]) => ({ key, cls, note, dark: pick(key).dark, light: pick(key).light })),
    text: TEXT.map(([key, cls, note]) => ({ key, cls, note, dark: pick(key).dark, light: pick(key).light })),
    // prefers-contrast: more: what each token is before and under the setting
    contrast: CONTRAST.map(([key, cls]) => {
      const e = tokens.contrast[key];
      return { cls, dark: `${pick(key).dark} → ${short(e.dark)}`, light: `${pick(key).light} → ${short(e.light)}` };
    }),
    // sizes only (the --line-height keys pair with them); the size shows with its line height
    type: Object.entries(tokens.type)
      .filter(([cls, v]) => !cls.includes("--") && !v?.deprecated)
      .map(([cls, size]) => {
        const lh = tokens.type[`${cls}--line-height`];
        const px = typeof size === "string" ? size : size.value;
        return { cls, size: lh ? `${px} / ${typeof lh === "string" ? lh : lh.value}` : px };
      }),
    // the text sizes (product.textSize): what each token is today, on desktop and on touch under each value
    textSize: {
      touch: tokens.product.textSize.$touch,
      ids: textSizeIds(tokens),
      rows: Object.entries(tokens.type)
        .filter(([cls]) => !cls.includes("--"))
        .map(([cls, raw]) => {
          const base = parseFloat(raw.value);
          const lh = parseFloat(tokens.type[`${cls}--line-height`]);
          const show = ({ size, line }) => `${size} / ${+(line ?? size * lh).toFixed(1)}`;
          const under = (id, device) => show(textSizeTable(tokens, id, device)[cls] ?? { size: base, line: null });
          return {
            cls,
            today: show({ size: base, line: null }) + (raw.below?.sm ? ` (${parseFloat(raw.below.sm)} dưới sm)` : ""),
            desktop: under(textSizeIds(tokens)[0], "desktop"),
            dense: under("dense", "touch"),
            standard: under("standard", "touch"),
          };
        }),
    },
    // the icon roles: px while nothing is set, then under a text size (box per device, stroke in the 24 box)
    icons: iconRoles(tokens).map((cls) => {
      const { unset, stroke, desktop, touch, note } = tokens.icon[cls];
      const on = (id) => parseFloat(typeof touch === "string" ? touch : touch[id]);
      return { cls, note, unset: unset * 4, desktop: parseFloat(desktop), dense: on("dense"), standard: on("standard"), stroke };
    }),
    z: Object.entries(tokens.z).filter(([, v]) => !v?.deprecated).map(([cls, v]) => ({ cls, value: typeof v === "string" ? v : v.value })),
    motion: Object.entries(tokens.motion)
      .filter(([name]) => !name.startsWith("$"))
      .map(([name, v]) => ({ name, value: typeof v === "string" ? v : v.value })),
    shape: (() => {
      const v = (k) => tokens.shape[k].value;
      return {
        fonts: tokens.shape.$fonts.map((f) => f.family),
        radius: { chip: v("radius-chip"), control: v("radius-control"), card: v("radius-card"), panel: v("radius-panel") },
        controlHeight: v("spacing-control"),
        fieldHeight: v("spacing-field"),
        cardBorder: v("card-border"),
        cardShadow: v("shadow-card"),
        titleWeight: v("font-weight-title"),
      };
    })(),
  };
  return [
    "// GENERATED by scripts/foundations.mjs from tokens/ — do not edit.",
    `export const FOUNDATIONS = ${JSON.stringify(data, null, 2)} as const;`,
    "",
  ].join("\n");
}
