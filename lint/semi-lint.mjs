#!/usr/bin/env node
// semi-lint: design-system lint for Semi apps (rules: docs/DESIGN_SYSTEM.md, "Anti-patterns"). No dependencies.
//
//   npx semi-lint                     # scan the dirs in semi-lint.json
//   npx semi-lint --files a.tsx b.ts  # only these files (agent edit hook); files outside "scan" are ignored
//   npx semi-lint --update-baseline   # after fixing ratchet hits (or when adopting Semi): rewrite the baseline
//   npx semi-lint --json              # machine-readable result (used by the semi-check skill)
//
// Scans .ts/.tsx/.js/.jsx/.mjs (and @apply in .css). Colour and size rules read class tokens out of every string
// literal (lint/classes.mjs), so className strings, cn() args, constants and template parts are all covered.
//
// HARD rules fail on any hit. RATCHET rules are old debt: each file may not get more hits than recorded in the
// baseline (new files start at 0), so the debt only shrinks. WARN rules (the form kit) only print a warning: they never
// fail the run and are not in the baseline, until a major release makes them rules (`disable` / `skip` work as for the others).
// Every rule is a default: what the app's user asked for instead stands with `// semi-lint-allow <rule>: <reason>`
// (`/* … */` in CSS) on the same or the previous line, whatever the rule's tier.
//
// Config: semi-lint.json in the current directory (all keys optional):
//   {
//     "scan": ["app", "components"],                // dirs (relative to cwd) scanned for .ts/.tsx
//     "baseline": "semi-lint-baseline.json",
//     "skip": { "inline-svg-path": ["components/brand/Logo.tsx"] },   // rule id → path prefixes it ignores
//     "skip": { "literal-colour-value": { "lib/scenePalette.ts": "data colours: 3D scene" } },
//                                                     // illustration / data colours: path → reason (CONTENT_RULES only;
//                                                     // the /semi-check audit lists each file with its reason)
//     "ignore": ["src/generated"],                  // path prefixes not scanned at all (generated files)
//     "only": { "viewport-grid-cols": ["components/catalog/"] },      // rule id → only these path prefixes
//     "disable": ["loading-text"],                  // rule ids turned off (record why in your app's doc)
//     "keep": { "tables": "reports need dense tables" }, // /semi-check structural checks the team chose to keep
//                                                     // (reason string = whole app, array = path prefixes)
//     "brand": "@3dnoobs/brand",                   // the app's brand kit (docs/BRANDS.md): turns on brand-override
//     "density": "compact", "typeScale": "contrast", "textSize": "dense" // the product's look (DESIGN_SYSTEM.md §19), = <html data-density / data-type-scale / data-text-size> (no textSize = dense; "legacy" = the v1.4.0 sizes)
//     "controlSize": "regular",                    // = <html data-control-size> (#383); unset = the density's (compact: small)
//   }
// A rule that the Semi docs add and that can be grepped belongs here too (change it in the semi repo, not per app).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { analyse, extractApply, extractStrings, inNonClassPosition, splitToken, tokensOf } from "./classes.mjs";

/** [id, regex, message] */
export const HARD = [
  ["font-weight", /font-(bold|extrabold|black)\b/, "weights are font-normal (400) / font-medium (500); font-semibold (600) only for overlines, emphasised labels and text-lead titles; 700 only in count badges and the big TextTabs, both drawn by Semi"],
  ["tiny-text", /text-\[(8|9|10)px\]/, "minimum text size is text-tag / text-badge (10px)"],
  ["uppercase-label", /uppercase tracking-(wide|wider|widest)|tracking-(wide|wider|widest) uppercase/, "labels are sentence case"],
  ["native-select", /<select\b/, "use CustomSelect from @semi/ui"],
  [
    "tw-text-size",
    /\btext-(xs|sm|base|lg|xl)\b/,
    "use the type scale (docs/TOKENS.md): text-tag · text-control (1.5.0+; older: text-chrome; chrome you press: a nav item, a toolbar button, a tab, a segment, a chip; never a form label) · text-chrome (meta that is not pressed: a time, a count, a hint) · text-ui (content) · text-lead · max-sm:text-input (a field you type in, below sm) · text-figure · text-section · text-page-title · text-tab-xl · text-title-xl · text-hero",
  ],
  ["grey-surface", /bg-gray-(800|900)|border-gray-700/, "use the surface tokens (bg-panel, border-line…)"],
  [
    "legacy-shell-aside",
    /\bw-(56|60|64)\b[^"'\n]*\bborder-r\b|\b-translate-x-full\b/,
    "use AppShell from @semi/ui (floating rounded-panel bento sidebar, icon rail, phone drawer), not a fixed border-r or hand-made drawer <aside>",
  ],
  [
    "legacy-ui-wrapper",
    /export\s+function\s+(PageHeader|Select|Modal|Input|Textarea|Button|EmptyState)\b/,
    "do not keep a local ui.tsx wrapper: use Button, Input, Textarea, Field, CustomSelect, Modal, EmptyState, PageTitle, SubpageToolbar from @semi/ui",
  ],
  ["gradient", /bg-gradient-|linear-gradient|radial-gradient|from-primary-\d+ to-/, "flat UI: no gradients. The one exception is an edge fade that says there is more content, and Semi draws it: ScrollArea, FilterChipRow, Tabs, or SCROLL_EDGE + useScrollEdges from @semi/ui, never a copy"],
  [
    "glow",
    /GLOW_(PRIMARY|CARD)|shadow-\[0_0_|shadow-\[[^\]]*rgba\((?!0,\s*0,\s*0)|(?<!backdrop-)\bblur-(lg|xl|2xl|3xl)\b/,
    "flat UI: no glow blobs or coloured glow shadows",
  ],
  ["native-dialog", /window\.(confirm|alert|prompt)\(/, "use confirmDialog() from @semi/ui / a toast"],
  ["native-input", /type="(date|number)"/, "use DatePicker / NumberInput from @semi/ui"],
  ["glyph-icon", /[✓✔✕✖✗✘⚠☑☒]/, 'use <Icon name="close|check|alert" />, not unicode glyphs'],
  [
    "icon-alias",
    /<(?:Icon|IconTile)\b[^>]*\bname=["'](delete|remove|bin|destroy|cancel|x|cross|dismiss|reload|sync|fetch|add|new|create|pencil|modify|rename|duplicate|clone|warning|danger|error|tick|done|success|gear|config|cog|preferences|parameters|adjust|tune|funnel|profile|account|customer|team|members|group|notification|notifications|category|label|badge|cart_item|shop|shopping|price|money|cost|parcel|inventory|fullscreen|maximize|minimize|exit_fullscreen|return|previous|next|forward|signout|sign_out|ai|magic|help|tooltip|confirm|accept|ok|email|envelope|incoming|message|link|open_link|shutdown|turn_off|turn_on|power_off|scale|decrease|increase|shopping_bag|shopping-bag|shop_bag|credit_card|credit-card|payment|card|invoice|bill|shipping|delivery|delivered|package_check|package-check|discount|voucher|coupon|percentage|storefront|marketplace|balance|verified|official|mall|present|bonus|reward|wishlist|like|favorite|rating|review|rate|sku|scan|barcode_scan|qr|qr_code|qr-code|qrcode|vietqr|cash|money_bill|cod|bank|bank_transfer|bank-transfer|unboxing|package_open|package-open|cancel_order|cancelled_order|package_x|package-x|add_stock|new_order|package_plus|package-plus|order_list|invoice_list|orders|clipboard_list|clipboard-list|address|location|shipping_address|map_pin|map-pin|deal|hot_deal|flash_sale|badge_percent|badge-percent|hot|trending|best_seller|fire|marketing|promotion|campaign|broadcast|loyalty|membership|vip|trophy|calc|calculate|estimate|db|sql|storage|host|backend|mcu|processor|chip|mainboard|debug|issue|commit|git_commit|git-commit|pr|pull_request|pull-request|security|protect|ssl|firewall|token|api_key|secret|access_code|pulse|heartbeat|telemetry|growth|uptrend|trending_up|trending-up|downtrend|trending_down|trending-down|pie|pie_chart|pie-chart|chart_pie|speed|speedometer|temp|temperature|heat|nozzle_temp|bed_temp|spanner|tools|maintenance|repair|jog|jogging|translate|rotate|rotate_cw|rotate-cw|rotate_right|rotate_ccw|rotate-ccw|rotate_left|homing|origin|abl|auto_level|calibrate_bed|measure|measurement|dimension|distance|snap|lay_on_face|lay-on-face|magnetic_bed|eyedropper|color_picker|color-picker|pick_color|primitives|geometry|modifier|negative_volume|support_blocker|zoom_to_fit|center_view|center_model|view_orbit|orbit_camera|3d_orbit|usb_drive|flash_drive|ble|sd_card|sd-card|microsd|emmc|storage_card|hard-drive|motherboard|pcb|circuit-board|wire|wiring|power_backup|lidar|lidar_scan|scan-line|first_layer_scan|safety_alert|shield-alert|door_open|thermal_protection|document|doc|pdf|txt|readme|file_text|file-text|gcode|gcode_file|source_code|file_code|file-code|zip|archive|tar|file_zip|file_archive|file-archive|verified_file|file_check|file-check|new_file|add_file|file_plus|file-plus|excel|csv|spreadsheet|file_excel|file_spreadsheet|file-spreadsheet|new_folder|add_folder|folder_plus|folder-plus|open_folder|folder_open|folder-open|attach|attachment|clip|sound|speaker|volume|volume_2|volume-2|mute|silent|volume_x|volume-x|headset|earphones|microphone|voice|cam|webcam|timelapse|stream|cam_off|webcam_off|video_off|video-off|movie|reel|prev_track|prev_layer|skip_back|skip-back|next_track|next_layer|skip_forward|skip-forward|loop|fast_forward|fast-forward|speed_up|crop_image|repeat_action|erase|clear_paint|view_reset|iso|home_view|flip|mirror|swap_side|flip_side|flipSide|shopee_mall|shopee_vn|shopeepay|lazada_vn|lazmall|tikivn|tikinow|sendo_vn|senmall|tiktok_shop|douyin|cho_tot|chotot_vn|momo_pay|momo_wallet|vi_momo|zalo_pay|zalopay_wallet|vnpay_qr|vnpayqr|vn_pay|viettel_money|viettelpay|giao_hang_tiet_kiem|giaohangtietkiem|giao_hang_nhanh|giaohangnhanh|ghn_express|viettel_post|vtpost|vietnam_post|buudien|grab_food|grab_express|grab_mart|be_group|be_delivery|bedelivery|befood|zalo_app|zalo_chat|fpt_telecom|fpt_shop|thegioididong|dienmayxanh|bachhoaxanh|mwg)["']/,
    "use canonical IconName (e.g. trash for delete, close for cancel/x, refresh for reload, settings for gear, filter for funnel, user for profile, bell for notifications, tag for category/label). See docs/ICONS.md",
  ],
  ["home-button", /name="home"/, "app headers have no Home button: logo + title go home (AppHeader)"],
  // An external href on anything but <ExternalLink> (which is the fix, so it must not be flagged) or <Button> (it draws one).
  ["external-link", /window\.open\(|<(?!(?:ExternalLink|Button)\b)[A-Za-z][\w.]*\b[^>]*\bhref=\{?["'`]https?:\/\//, "links to other sites use ExternalLink from @semi/ui"],
  [
    "app-chrome-copy",
    /h-(?:\[34px\]|control) px-4 rounded-(?:lg|control) text-(?:\[12px\]|label|chrome|ui) font-semibold|p-1 sm:p-1\.5 rounded-(?:2xl|panel) z-20|rounded-(?:2xl|panel) p-1 gap-1 select-none shadow-(?:xl|float)/,
    "tool-app headers / canvas controls use @semi/ui/styles (headerPrimary, VIEWPORT_TOOLBAR, VIEWPORT_PILL…), not copies",
  ],
  [
    "card-class-override",
    /<Card\b[^>]*\bclassName=[^>]*(?<![\w-])(?:[a-z-]+:)*(?:bg|shadow)-/,
    "<Card> (@semi/ui) owns its surface: pass padding/layout only, no bg-* or shadow-* (use TONAL_CONTAINER on a plain element for a tinted card).",
  ],
  [
    "viewport-grid-cols",
    /(?<![@\w])(sm|md|lg|xl|2xl):grid-cols-/,
    "card grids beside a sidebar size columns by @container (@xl:grid-cols-…), not viewport breakpoints",
  ],
];
/** CSS rule of apps that use a brand kit ("brand" in semi-lint.json): the brand alone sets these variables. */
export const BRAND_OVERRIDE = [
  "brand-override",
  /(?:^|[\s;{])--(?:color-(?:primary|secondary|on-primary|on-secondary|accent|on-accent)[\w-]*|semi-[\w-]+|brand-[\w-]+|density-spacing|spacing|font-(?:sans|display|figure|weight-title)(?:-family)?)\s*:/,
  "this app uses a brand kit: its colours, fonts and Semi tokens come only from the brand, density, type scale and text size from semi-lint.json (change them in the brand repo with /semi-brand)",
];
/**
 * The scroll edge effect (C-022) is the one gradient Semi allows: the two class strings of `SCROLL_EDGE` in Semi's own
 * `styles/surfaces.ts` (the package root's package.json is @semi/ui), matched exactly inside that declaration. Any other
 * text on those lines, and the same lines in an app's own file (even one named styles/surfaces.ts), are still hits.
 */
export const SCROLL_EDGE_LINES = [
  '  top: "pointer-events-none absolute inset-x-0 top-0 h-8 bg-linear-to-b from-panel to-transparent transition-hover motion-reduce:transition-none",',
  '  bottom: "pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-panel to-transparent transition-hover motion-reduce:transition-none",',
];
/**
 * Lines of Semi's own components that a hard rule would otherwise hit: the two edge fades that say there is more content
 * (the one gradient exception) and the fixed 700 of the big TextTabs. File, rule and the line's own text must all match.
 */
const SEMI_OWN = [
  ["src/scrollCue.tsx", "gradient", /const mask = `linear-gradient\(to right, /],
  ["src/TextTabs.tsx", "font-weight", /font-display text-tab-xl font-bold /],
];
function isSemiOwn(name, rule, raw, cwd) {
  return SEMI_OWN.some(([f, id, rx]) => f === name && id === rule && rx.test(raw)) && isSemiRoot(cwd);
}
function isSemiRoot(cwd) {
  try {
    return JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).name === "@semi/ui";
  } catch {
    return false;
  }
}
/**
 * A blur of your own (round 113z, C-154): `backdrop-blur-*` / `backdrop-filter`. Flat UI allows blur nowhere in an app; the
 * one blurred material is the phone toast banner, which `ToastHost` draws (`.semi-toast` in styles/base-global.css), so an app
 * never writes it. Semi's own package root is exempt (its toast, scrims and header blur are in its own files), see the
 * `own-blur` skip in `scan`. A warning for now: scrims and sticky headers that apps wrote before the rule exist.
 */
const OWN_BLUR = /\bbackdrop-(?:blur|saturate|brightness|contrast|grayscale|filter)\b|\bbackdrop-filter\s*:|-webkit-backdrop-filter\s*:/;
function blurHits(code) {
  const out = [];
  code.split("\n").forEach((raw, i) => {
    if (raw.trim() && OWN_BLUR.test(raw)) out.push(["own-blur", i + 1]);
  });
  return out;
}
/** The newly covered gradient forms of v1.4 (Tailwind 4 gradient utilities, conic-gradient): a warning, 1.3 did not block them. */
const GRADIENT_FORM = /\bbg-(?:linear|radial|conic)(?:-|\b)|\bconic-gradient/;
function isSemiScrollEdge(name, rows, i, cwd) {
  if (name !== "styles/surfaces.ts" || !SCROLL_EDGE_LINES.includes(rows[i])) return false;
  if (!isSemiRoot(cwd)) return false;
  for (let k = i - 1; k >= 0 && k > i - 3; k--) {
    if (/^export const SCROLL_EDGE = \{$/.test(rows[k])) return true;
    if (!SCROLL_EDGE_LINES.includes(rows[k])) return false;
  }
  return false;
}
/** Rules that are opt-in: they only run on the path prefixes listed in config "only". */
const OPT_IN = new Set(["viewport-grid-cols"]);

/** [id, regex | null, message]. null = class-token analysis (lint/classes.mjs), counted per hit. */
export const RATCHET = [
  [
    "no-literal-palette",
    null,
    "No physical neutral / white / black colour classes (bg-white, text-slate-900, border-gray-200, divide-zinc-100, from-white, ring-slate-300, dark:bg-slate-800 …). Use semantic tokens: bg-canvas/app/panel/field/raised, text-strong/body/muted/faint, border-line/line-hover/divider/field-line/outline-line. white/black with an alpha (bg-white/10) stays allowed.",
  ],
  [
    "no-solid-pastel-surfaces",
    null,
    "No solid pastel surfaces (bg-*-50…200, border-*-200, ring-*-100, divide-*-100): they glare in dark mode. A status (error, success, warning, info) is bg-danger-bg border-danger-border text-danger-fg (and success / warning / info), never a hue tint; a category tint is <Badge tone> or TONAL_CONTAINER. / bg-success-bg …",
  ],
  [
    "no-fixed-tone-text",
    null,
    "No fixed chromatic text shades (text-emerald-400, text-rose-700, dark:text-sky-300, fill-amber-500 …): one shade cannot pass contrast in both themes. Use text-strong / text-body / text-muted, text-danger-fg / success-fg / warning-fg / info-fg or text-tone-<hue>.",
  ],
  [
    "accent-state-token",
    null,
    "States use the neutral tokens, never the brand scale: outline-focus (focus outline), border-focus / border-field-line-focus (focused field), bg-item-hover (hover), bg-item-selected (selected item, the open record), bg-item-checked (checked rows), border-outline-line (selected / outline border). primary-N/alpha is not checked in either theme and disappears for light brands.",
  ],
  [
    "primary-fill",
    null,
    "There is no brand scale (primary-50…900): the brand fill is bg-primary hover:bg-primary-hover text-on-primary (or bg-secondary …), only for the main button and attention badges / tags; an \"on\" mark is bg-inverted text-on-inverted; borders are border-outline-line (selected) / border-focus (focused). Charts use the chart-* tokens (\"skip\" illustration files).",
  ],
  ["hex-colour-class", null, "No arbitrary colour values (bg-[#fff], text-[rgb(…)], border-[hsl(…)]): use colour tokens."],
  ["literal-colour-value", null, "No literal CSS colours in code (\"#fff\", \"rgb(…)\" in style props or configs): use var(--color-…) tokens."],
  ["radius-token", null, "Radii are shape tokens: rounded-chip (marks, checkboxes, inline code) · rounded-control (buttons, inputs, tiles, rows) · rounded-card · rounded-panel (hero, modal, drawer, sidebar), plus rounded-full / rounded-none. Not rounded / rounded-lg / rounded-xl / rounded-[Npx]: those do not follow the Semi radii."],
  ["arbitrary-text-size", null, "Use the type scale instead of text-[Npx]: tag · control (chrome you press; 1.5.0+, older: chrome) · chrome (meta) · ui (content) · lead · input (fields below sm) · figure · section · page-title · tab-xl · hero · title-xl (docs/TOKENS.md)."],
  [
    "card-padding",
    /(?:<Card\b[^>]*?\bclassName=[^>]*?|\$\{CARD(?:_HOVER)?\}[^`]*?|\bcn\(\s*CARD(?:_HOVER)?\b[^)]*?|\brounded-card\b[^"'`\n]*?)(?<![\w-])p-(?:0\.5|1|1\.5|2|2\.5)(?![\w.])|(?<![\w-])p-(?:0\.5|1|1\.5|2|2\.5)(?![\w.])(?=[^"'`\n]*\brounded-card\b)/g,
    "A card is never tighter than p-card (16px at regular density): text against the edge of a box reads as a bug. <Card> pads itself; on CARD / CARD_HOVER or any rounded-card box use p-card (sm:p-panel for a roomy one), or padding=\"none\" / p-0 for media that runs to the edge.",
  ],
  ["all-caps-label", /\>\s*[A-ZĐẮẰẲẴẶÂẤẦẨẪẬÊẾỀỂỄỆÔỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰ]{4,}(?:[ .·…]+[A-ZĐ0-9…]+)*\s*</g, "button / label text is sentence case"],
  ["inline-svg-path", /<path\b/g, "add the icon to ICONS in @semi/ui (Icon.tsx) instead of inline <path>"],
  ["thick-stroke", /strokeWidth[=:]\s*\{?"?(2|2\.\d+|3)\b/g, "an icon's stroke comes with its role and the weight of the text beside it (<Icon size>, 1.5.0+, docs/TOKENS.md Icon sizes: 1.75 to 2.4 in a product with a text size, 2 without one): leave strokeWidth out"],
  ["font-mono", /\bfont-mono\b/g, "numbers use tabular-nums; mono only for code"],
  ["narrow-container", /max-w-(4xl|5xl|6xl)\b/g, "page content uses the full width; only a paragraph keeps a reading measure (max-w-3xl) and dialogs / drawers keep their own max width"],
  ["loading-text", /(Đang tải|Loading\.\.\.)/g, "show a skeleton or a progress bar, not loading text (§13b); a step label of a progress bar or a role=\"status\" line is fine"],
  // Re-created components and escape hatches (0.30.0). Class-token rules (null) live in lint/classes.mjs tokenRule.
  [
    "raw-control",
    /<(?:button|input|textarea|table)\b/g,
    "Compose @semi/ui instead of re-creating a control: Button / IconButton (BTN_* only on a Link), Input / Textarea / NumberInput / SearchInput in a Field, Checkbox / Switch / RadioGroup, DataTable. A hidden <input type=\"file\"> (FileDrop) is fine.",
  ],
  [
    "foreign-ui",
    /\bfrom\s+["'](?:lucide-react|react-icons(?:\/[\w-]+)?|@radix-ui\/[\w/-]+|@mui\/[\w/-]+|@headlessui\/react|@heroicons\/[\w/-]+|@chakra-ui\/[\w/-]+|antd(?:\/[\w/-]+)?|@mantine\/[\w/-]+|@tabler\/icons-react|react-bootstrap|@nextui-org\/[\w/-]+|@heroui\/[\w/-]+|@\/components\/ui\/[\w-]+)["']/g,
    "One UI kit: components from @semi/ui, icons from <Icon name> (docs/ICONS.md). A missing component or icon goes upstream with /semi-propose, not another library or a shadcn components/ui copy.",
  ],
  [
    "local-primitive",
    /\bexport\s+(?:default\s+)?(?:function|const)\s+(?:Card|Badge|Chip|Tabs|Table|Tooltip|Dialog|Drawer|Spinner|Avatar|Switch|Checkbox|Toggle|Alert|Toast|Dropdown|Popover|Pagination|Breadcrumb|Progress|Skeleton|SearchInput|DatePicker|Combobox|IconButton)\b/g,
    "Do not define your own copy of a Semi primitive: import it from @semi/ui (a product component with its own name, e.g. OrderCard, composes them).",
  ],
  [
    "inline-style-value",
    /\bstyle=\{\{[^}]*\b(?:color|background(?:Color)?|border(?:Top|Right|Bottom|Left)?Color|fontSize|fontWeight|lineHeight|boxShadow|borderRadius)\s*:/g,
    "No colours, type or radii in style={{}}: use token classes (text-*, bg-*, rounded-*). Sizes from data (width: `${p}%`) are fine; data colours (charts) are a per-file skip with a reason.",
  ],
  [
    "click-target",
    /\bonClick=/g,
    "Something clickable is a <button> (Button / IconButton) or a link: a <div onClick> cannot be reached or used from a keyboard. A backdrop that only closes is role=\"presentation\".",
  ],
  [
    "focus-hidden",
    /(?<![\w:-])outline-none\b/g,
    "outline-none hides the focus indicator: keep FOCUS_RING (or focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid; a field: focus:border-focus and the frame's outline) on the same element.",
  ],
  ["emoji-icon", /[\u{1F300}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}]/gu, "Icons are <Icon name> (docs/ICONS.md), not emoji. A brand whose voice allows emoji in copy disables this rule in semi-lint.json."],
  [
    "custom-overlay",
    /\bfixed\s+inset-0\b(?=[^"'`\n]*\bbg-(?:black|overlay)\b)|\bbg-(?:black|overlay)\b(?=[^"'`\n]*\bfixed\s+inset-0\b)/g,
    "A full-screen layer with a backdrop is Modal, Drawer, confirmDialog or OptionSheet from @semi/ui: they trap focus, close on Escape and lock scroll.",
  ],
  ["custom-spinner", /\banimate-spin\b/g, "Work in progress is <Spinner> (or Button loading, Skeleton, Progress), not a hand-made spinning border."],
  ["arbitrary-value", null, "No arbitrary spacing, z-index, tracking or opacity (p-[13px], gap-[7px], z-[9999], bg-panel/[0.05], bg-[var(--semi-…)]): use the spacing roles (p-card, gap-stack…), the z-* layers, the token classes. Widths, heights and grid templates may be arbitrary; so may `pt-[0.12em] -mt-[0.12em]`, only as that pair in one class string, not in `@apply` (text marks, docs/TOKENS.md)."],
  ["tw-shadow", null, "Flat UI: no shadow-sm…2xl. Cards take shadow-card (a shape token), popovers shadow-overlay, floating controls shadow-float."],
  ["text-case", null, "Labels and buttons are sentence case: no uppercase class."],
  ["leading-override", null, "Every text size carries its line height (1.5 body, 1.25 titles): no leading-* except leading-tight on a multi-line title or leading-none in a one-line control."],
  ["css-raw-value", null, "Stylesheets use tokens too: no colour literals (#fff, rgb(), hsl(), oklch()), border-radius or font-size values in CSS. Use var(--color-…), the radius and text tokens, or utility classes."],
  [
    "decorative-icon-tones",
    null,
    "One decorative colour per card (iconTone green, sky, violet… in one file) is the generic AI look (§19): keep KPI and card icons neutral and give a colour only when it means a status.",
  ],
  // Shell structure (issues #23, #24): file-level checks, see shellHits().
  [
    "app-shell-in-page",
    null,
    "AppShell renders once in a layout.tsx (root or route group), never from a page.tsx or a component a page imports: a per-page shell remounts the sidebar on every click (see examples/app-shell/layout.tsx).",
  ],
  [
    "shell-gate",
    null,
    "Do not gate AppShell behind a full-page skeleton: content loading belongs inside the shell (a route loading.tsx or Suspense), and the boot / session check before the layout is known uses BootLoader once in the layout (§13b).",
  ],
  [
    "shell-nav-href",
    null,
    "Sidebar items that route between pages use href (next/link), not onSelect + router.push / router.replace: links prefetch, open in a new tab and keep the shell mounted.",
  ],
  [
    "boot-loader-place",
    null,
    "BootLoader is only for the boot / session gate in a layout, before the shell exists. Inside the shell (a page, a loading.tsx, AppShell content) show the content's shape with skeletons (§13b).",
  ],
];
/** Rules whose `skip` may name files with a reason ({ path: reason }): illustration / data colours, or owner-approved 1.0 brand exceptions. */
export const CONTENT_RULES = ["literal-colour-value", "inline-svg-path", "no-literal-palette", "inline-style-value", "one-brand-button", "brand-colour-use"];

/** The opening tag a hit sits in (back to its `<`, at most 4 lines up), or the line itself when there is none. */
function tagAround(lines, i) {
  const text = lines.slice(Math.max(0, i - 4), i + 1).join("\n");
  const at = text.search(/<[A-Za-z][\w.]*[^<]*$/);
  return at < 0 ? lines[i] : text.slice(at);
}
/** The whole opening tag a hit sits in: from its `<` (up to 4 lines up) to its closing `>` (up to 8 lines down). */
function tagAt(lines, i) {
  const head = tagAround(lines, i);
  const rest = lines.slice(i + 1, i + 9).join("\n");
  if (/>/.test(head.slice(1))) return head;
  const end = rest.search(/\/?>/);
  return end < 0 ? head + "\n" + rest : head + "\n" + rest.slice(0, end + 2);
}
/** True when an element matching `open` (group 1 = its tag) opened in the 6 lines before the hit and is not closed yet. */
function insideElement(lines, i, open) {
  const text = lines.slice(Math.max(0, i - 6), i + 1).join("\n");
  const opens = [...text.matchAll(open)];
  if (!opens.length) return false;
  const last = opens[opens.length - 1];
  return !text.slice(last.index).includes(`</${last[1]}>`);
}
/**
 * Places where a ratchet regex hit follows the rule (issue #16): what a line-based check can see reliably.
 * (lines, i) → true when the hit on line i is allowed.
 */
const ALLOWED_IN = {
  // A step label of a progress API (Progress label, run.show("…", { fraction })) or a status line is not loading text.
  "loading-text": (lines, i) =>
    /label|\b(?:fraction|value)\b\s*[=:,}]|role=["'](?:status|progressbar)["']/.test(lines[i]) ||
    /role=["'](?:status|progressbar)["']|<Progress\b/.test(tagAround(lines, i)) ||
    insideElement(lines, i, /<([A-Za-z][\w.]*)\b[^>]*role=["'](?:status|progressbar)["']/g),
  // A dialog or drawer has a max width by design.
  "narrow-container": (lines, i) => /\b(?:MODAL_PANEL|MODAL_[A-Z_]*)\b|<(?:Modal|Drawer)\b|role=["'](?:dialog|alertdialog)["']/.test(lines[i] + "\n" + tagAround(lines, i)),
  // A hidden native input behind a Semi control (FileDrop's file picker, a form's hidden value).
  // A hidden or colour input Semi has no control for, or a raw element styled by a Semi class constant (HEADER_ICON_BTN,
  // headerPrimary(), BTN_* on a native button inside AppHeader): that is composing Semi, not re-creating it.
  "raw-control": (lines, i) => {
    const tag = lines[i] + " " + tagAt(lines, i);
    return /<input\b[^>]*\btype=["'](?:file|hidden|color)["']|<input\b[^>]*\bsr-only\b/.test(tag) || /className=\{[^}]*\b(?:[A-Z][A-Z0-9]*_[A-Z0-9_]+|headerPrimary\()/.test(tag);
  },
  // A component (capitalised) owns its semantics; a native element is fine with a role or tabIndex, or as a backdrop.
  "click-target": (lines, i) => {
    const NATIVE = /^<(?:div|span|li|td|tr|th|img|section|article|p|header|footer|main|ul|ol|label|svg|i|figure)\b/;
    const ok = (tag) => !NATIVE.test(tag) || /\brole=|\btabIndex=|\baria-hidden\b/.test(tag);
    // Each onClick on the line belongs to the tag opened last before it on that line; a line without one continues
    // a tag opened above.
    const line = lines[i];
    for (const m of line.matchAll(/\bonClick=/g)) {
      const open = line.slice(0, m.index).search(/<[A-Za-z][\w.]*[^<]*$/);
      const next = line.indexOf("<", m.index);
      const tag = open < 0 ? tagAt(lines, i) : line.slice(open, next < 0 ? undefined : next);
      if (!ok(tag)) return false;
    }
    return true;
  },
  // Focus shown another way on the same element, or not focusable from the keyboard at all (tabIndex -1).
  "focus-hidden": (lines, i) =>
    /focus(?:-visible|-within)?:(?!outline-none)|FOCUS_RING|tabIndex=\{?["']?-1|placeholder:|<(?:input|textarea)\b/.test(lines[i] + "\n" + tagAt(lines, i)),
  // Floating menus and lists (their rows carry the padding) and field frames (focus-within) are not cards.
  "card-padding": (lines, i) => /shadow-overlay|z-popover|role=["'](?:menu|listbox|tree)["']|focus-within:|<(?:FileTree|Menu|Command)\b/.test(lines[i] + "\n" + tagAround(lines, i)),
  // The spinning icon of RefreshButton / Spinner itself.
  "custom-spinner": (lines, i) => /<(?:Icon|Spinner)\b/.test(tagAround(lines, i)) || /\bname=["']?(?:refresh|loader)/.test(lines[i]),
  // Short acronyms and product codes in caps are not shouting (HTTP, JSON, HTML, HTTPS, VND).
  "all-caps-label": (lines, i) => {
    const words = lines[i].match(/[A-ZĐẮẰẲẴẶÂẤẦẨẪẬÊẾỀỂỄỆÔỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰ]{4,}/g) || [];
    return words.length > 0 && words.every((w) => ACRONYMS.has(w));
  },
  // Mono is for code: <code>, <pre>, code editors (textarea, contentEditable), CodeBlock, Terminal.
  "font-mono": (lines, i) =>
    /<(?:code|pre|textarea|CodeBlock|Terminal)\b|contentEditable/.test(tagAround(lines, i)) ||
    insideElement(lines, i, /<(code|pre|CodeBlock|Terminal)\b/g),
};

const ACRONYMS = new Set(["HTTP", "HTTPS", "JSON", "HTML", "JPEG", "WEBP", "YAML", "TOML", "UUID", "OAUTH", "SAML", "GRPC", "WASM", "NFPA", "ISBN", "IBAN", "SWIFT", "GDPR", "VNPAY", "MOMO", "ZALO", "VIETQR", "NAPAS", "VND", "USDT", "NULL", "TODO"]);

/** Colour literals, radii and font sizes written straight into a stylesheet (css-raw-value). */
const CSS_RAW = /(?:#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\()|\b(?:border-radius|font-size)\s*:\s*\d/;

/** Distinct iconTone values in one file from which the colours read as decoration, not meaning. */
const DECORATIVE_TONES = 3;

/** Warnings of the form kit (§9b): [id, message]. They print, never fail, and stay out of the baseline until a major release. */
export const WARN = [
  ["form-no-guard", "A form that edits or creates a record, or holds text the person wrote, loses real work when its item or page is left: call useUnsavedGuard(dirty) (@semi/ui) and keep <FormActions> at the end of the form. A form in a Modal or Drawer is exempt, and so is a one-field quick input or a search box (discarded silently, §9b)."],
  ["action-order", "Huỷ comes before Lưu / Tạo: right-aligned, ghost Huỷ then the primary, with a destructive action alone on the left. Use <FormActions>."],
  ["toast-for-validation", "A field problem is told under the field (<Field error>), with an Alert summary above FormActions for several, not in a toast that disappears. A toast is for the result of an action."],
  ["field-input-mode", "An email, phone, URL, password, search or money field sets its phone keyboard and autofill: <Field kind=\"email|tel|number|money|url|search|password\">."],
  ["local-toast", "One toast API (§14c): use toast / toast.success|error|warning|info|undo|promise from @semi/ui, not a toast library or an app-level wrapper. Its extras (action, duration, promise, undo) are already in Semi's toast."],
  // The patterns of the #94 study (C-031 / C-032, #107): warnings until 1.0 (C-021).
  [
    "no-spinner-in-list",
    "A list, grid or table that is loading shows its own shape (§13b, L16): DataTable / List `loading`, SkeletonList, SkeletonTable, SkeletonDetail, SkeletonRows or SkeletonGrid (shaped like the rows), not a Spinner or \"Đang tải\" text in place of the rows. A Spinner stays inside the button or field that runs its own action.",
  ],
  ["filter-chip-wrap", "Filter chips are one line (L4, C-026): FilterChipRow + useFilterParams from @semi/ui (it scrolls sideways and keeps the state in the URL), not hand-made chip buttons in a flex-wrap that grows to several rows."],
  ["hand-press", "One press for buttons and controls (#218, DESIGN_SYSTEM.md §4g), in three sizes by what is pressed: PRESS_ICON (an icon-only control under about 48px, 0.95), PRESS (a button, chip, toggle, tab, 0.98) or PRESS_ROW (a wide row of 160px and up, 0.99) from @semi/ui/styles, none under reduced motion, already on every Semi control. Rows, cards, list items and tiles never shrink: they keep their hover fill while pressed (PRESSABLE). Not a literal active:scale-* (scale-[0.98], scale-95): a label never shifts, and every widget shrinks by about the same 2px."],
  // Apple consistency (#357): warnings first, errors in 1.0 (C-021); detection lands in the lint PR of the group.
  ["height-token", "A control's height is a token: h-control or h-field (a field), which follow the region's size tier (28 / 34 / 40), 44 on touch through --semi-touch-target; sm 28, pill 24 and lg 40 stay the size classes. Not a raw h-8 / h-9 / h-10 / h-12 on a button, field or row you press (icon tiles and avatars are not controls)."],
  // Control size tiers (#383): warning first, error in 1.0 (C-021).
  ["control-size-mixed", "A bar has one control size (data-control-size=\"small|regular|large\" on the region, or controlSize on DataTable / FilterChipRow / Drawer / SegmentedControl / PillTabs): a size=\"sm\" Button beside a regular field, select, segmented control or tabs gives two heights in one bar. A product whose default is small (\"density\": \"compact\" or \"controlSize\": \"small\" in semi-lint.json) has nothing mixed."],
  // Search and filters on one row (#380, #401): a warning, never an error.
  ["filter-under-search", "A SearchPill and a FilterChipRow outside a StickyContextBar stay stacked on wide screens too: make them the children of <StickyContextBar> (the search first), which puts them on one row from 1024px."],
  ["filter-select", "A filter in the search bar is a chip, not a select (§4d): FilterChipRow in <StickyContextBar>, kind \"single\" for one choice (inline for a short list)."],
  ["focus-style", "One focus look: focus-visible:outline-2 outline-offset-2 outline-focus outline-solid (FOCUS_RING; inset on a scroll container or a row clipped by overflow). Not a focus-visible:ring-*, ring-offset-* or a focus colour of your own."],
  ["motion-raw", "Motion comes from the tokens: transition-hover / --motion-hover / --motion-slide. Not transition-all, and not a raw duration-* or ease-* on a control or surface."],
  ["raw-pill-button", "A round icon button is <Button iconOnly shape=\"round\" icon aria-label> from @semi/ui (it keeps the focus ring, the title and the hit area), not a hand-made rounded-full button with a tint / field fill."],
  ["detail-overlay-url", "A DetailOverlay is driven by the URL (L9): const { openId, open, close } = useDetailParam(); open={openId !== null} onClose={close}, so the record has a link, Back closes it and the list keeps its scroll."],
  ["overline-place", "text-overline is allowed only as a group or section label (nav / sub-nav groups, palette groups, form and detail panel sections, typed in sentence case) and as the parent crumb in the route header of a page with a parent (Semi draws it, `data-route-parent`); never as a single field's label, button, link, title, badge, table cell or sentence."],
  // 1.0 design rules (#145, T3): warnings first; opt in a specific owner-approved case with `// semi-lint-allow <rule>: <reason>` or `skip` with a reason in semi-lint.json.
  [
    "one-brand-button",
    "At most one filled main button (variant=\"primary\" / \"brand\" / \"secondary\") per standalone page or per modal (the nav's mainAction is not counted). Make ordinary actions neutral (subtle, surface, inverse, outline, ghost), or opt an owner-approved case in with `// semi-lint-allow one-brand-button: <reason>`.",
  ],
  [
    "one-large-button",
    "size=\"lg\" (40px) is the call to action of a page header (#189): at most one per header (RouteHeader, AppHeader, WorkspaceHeader, MinimalHeader, ReaderHeader, PageHeader, <header>). Give the other actions the default size (md), or opt an owner-approved case in with `// semi-lint-allow one-large-button: <reason>`.",
  ],
  [
    "brand-colour-use",
    "Brand colour (bg-primary / bg-secondary, text-primary, border-primary…) is allowed only in opted-in buttons (variant brand / secondary; primary is bg-main-button), the nav mainAction, the active big-tab underline (decoration-primary) and attention CountBadge (NewTag is neutral grey). Use neutral tokens (text-strong, bg-item-selected, border-outline-line; focus is FOCUS_RING), or opt in with `// semi-lint-allow brand-colour-use: <reason>`.",
  ],
  [
    "removed-token",
    "Token or style removed in Semi 1.0 (run /semi-sync or see docs/MIGRATION-1.0.md for the 1.0 replacement).",
  ],
  [
    "gradient-form",
    "flat UI: no gradients. Tailwind's bg-linear-* / bg-radial / bg-conic and conic-gradient are new in the rule (v1.4): a warning for now, an error from the next major release. The one exception is an edge fade that says there is more content, and Semi draws it (ScrollArea, FilterChipRow, Tabs, SCROLL_EDGE + useScrollEdges), never a copy.",
  ],
  [
    "no-manifest",
    "An app with AppShell is installable: add a web app manifest (`app/manifest.ts` with `appManifest({ name, brand, root })` from @semi/ui) with `scope` = the app root, the Apple meta tags (`appMetadata`) and `viewport-fit=cover` (`appViewport`) in the root layout; without a manifest iOS takes the scope from the page that was added, and every other route shows Safari's bar (DESIGN_SYSTEM.md \"Install as an app\"). An app that is never installed (an internal page with no home-screen use) skips the rule in semi-lint.json with a reason.",
  ],
  [
    "own-blur",
    "flat UI: no blur of your own (backdrop-blur-*, backdrop-filter). The one blurred surface is the phone toast banner, an explicit exception (round 113z, C-154): ToastHost draws it, apps never write it. A sticky header or a scrim uses the bg-* tokens (bg-app, bg-overlay) without blur.",
  ],
  [
    "heading-weight",
    "Headings (h1–h6 and title / section / display text utilities) use weight 400 or 500; a text-lead title (dialog, drawer, card) is font-semibold. Never font-bold, and never a weight of your own on TextTabs (Semi draws them at 700).",
  ],
  // Text size (#249): warnings first.
  ["text-size", "The product's text size is data-text-size=\"dense\" or \"standard\" on <html>, mirrored as \"textSize\" in semi-lint.json (docs/TOKENS.md, Text size); nothing set is dense, and \"legacy\" on <html> (and in semi-lint.json) keeps the v1.4.0 sizes."],
  ["text-control-place", "text-control is for chrome you press (a nav item, a toolbar button, a tab, a segment, a chip): content (a form label, help text, a row, a paragraph) is text-ui, meta that is not pressed (a time, a count, a hint) is text-chrome."],
  ["text-chrome-pressed", "This app has a text size (dense unless \"textSize\" in semi-lint.json says otherwise; \"legacy\" turns this off), where text-chrome is the meta size (13 on touch): chrome you press (a nav item, a toolbar button, a tab, a segment, a chip) is text-control (1.5.0+, 15); a row, a menu item or a button with a sentence is content, text-ui. A pressed count or time (tabular-nums) stays text-chrome."],
  // Icon sizes (#248): stays a warning, also in a major release.
  ["icon-size", "This app has a text size (dense unless \"textSize\" in semi-lint.json says otherwise; \"legacy\" turns this off): an icon is sized by its role, so it follows the text beside it (1.5.0+, docs/TOKENS.md Icon sizes). Replace the w-* / h-* / size-* class by <Icon size>: xs in a tag or a check · sm chevron, close, in-field, meta · md beside text-ui (nav, button, menu) · md-control beside text-control · lg alone in a bar's button, tab bar (an icon-only action in the content is md) · xl empty state. A hand-written size on purpose: // semi-lint-allow icon-size: <reason>."],
  // One container for every page (§4a): a warning, an error from the next major release (C-021).
  ["page-narrowed", "A page never narrows itself (§4a): it sits in Semi's one container, so titles line up on every page. No max-w-* on <Page>, on its body, on a box around it or on AppShell containerClassName; make only the form column or the section inside the page narrow (max-w-2xl, without mx-auto)."],
  ["logo-hotlink", "A company's logo is not hotlinked from a logo service: <Logo name> from @semi/ui/logos (find it with `npx semi logos search`, copy its file with `npx semi logos add`, docs/LOGOS.md)."],
];
/** Hard rules that read a whole JSX tag: [id, message]. */
export const TAG_HARD = [["card-hover-actions-touch", "<CardActions> needs a label (\"Thao tác với <tên>\"): on a touch screen the ⋯ is the only control, and the label is its name."]];
const TOAST_LIB = /\bfrom\s+["'](?:sonner|react-hot-toast|react-toastify|react-toast-notifications|notistack|@radix-ui\/react-toast)["']/g;
// an import clause has no quote or semicolon, so a match cannot run on into the next statement
const TOAST_LOCAL_IMPORT = /\bimport\s+[^;'"]*?\bfrom\s+["'](?!@semi\/ui["']|(?:\.\.\/)+src\/Toast["'])[^"']*[\/@.](?:use)?[Tt]oasts?(?:Store|Context|Provider|Helpers?|Utils?)?["']/g;
const TOAST_WRAPPER = /\bexport\s+(?:default\s+)?(?:async\s+)?(?:const|function|let)\s+(?:toast|notify|useToast|showToast|showNotification)\b/g;
const TOAST_REEXPORT = /\bexport\s*\{[^}'"]*\btoast\b[^}'"]*\}\s*from\s*["']/g;
const SAVE_WORDS = "Lưu|Tạo|Save|Create|Gửi|Thêm";
const CANCEL_WORDS = "Huỷ|Hủy|Cancel";
const ACTION_ORDER = new RegExp(`>\\s*(?:${SAVE_WORDS})[^<{]*</(?:Button|button)>\\s*<(?:Button|button)\\b[^>]*>\\s*(?:${CANCEL_WORDS})\\s*<`, "g");
const VALIDATION_TEXT = /(?<!\p{L})(?:bắt buộc|không hợp lệ|không được để trống|vui lòng nhập|nhập (?:đủ|đúng|lại)|invalid|is required|required field)(?!\p{L})/iu;
const KIND_LABEL = /(?<![\p{L}])(?:e-?mail|điện thoại|sđt|phone|website|url|đường dẫn|mật khẩu|password|tìm kiếm|số tiền|giá bán|giá|price|amount)(?![\p{L}])/iu;
const lineOf = (src, index) => src.slice(0, index).split("\n").length;

/** Warnings [rule, line, message?] of the form kit, #94 patterns, and 1.0 rules for one source file. */
const LOGO_HOTLINK = /logo\.clearbit\.com\/|api\.vietqr\.io\/img\/|(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/vnlogos\b/g;

export function warnHits(src, { css = false } = {}) {
  const rows = src.split(/\r?\n/);
  const code = rows.map((r) => (isComment(r) ? "" : r)).join("\n"); // same line numbers, comments blank
  if (css) return [...removedTokenHits(src, code, { css: true }), ...blurHits(code)];
  const out = [];
  // form-no-guard: a page form (not a modal's or a popover's) without useUnsavedGuard
  // X2: only a form that edits or creates a record (FormActions, several fields) or holds written text (Textarea); a one-field
  // quick input (invite by email) and a search box are discarded silently, so they need no guard
  const form = /<FormActions\b|<form\b/.exec(code);
  const fields = (code.match(/<Field\b/g) ?? []).length || (code.match(/<Input\b/g) ?? []).length;
  const costsWork = /<FormActions\b|<(?:Textarea|HintTextarea)\b/.test(code) || fields > 1;
  if (form && costsWork && /<(?:Field|Input|Textarea)\b/.test(code) && !/\buseUnsavedGuard\b/.test(code) && !/<(?:Modal|Drawer|Popover)\b|placement=["']modal["']/.test(code)) out.push(["form-no-guard", lineOf(code, form.index)]);
  // logo-hotlink: only URLs that serve logo images, so it cannot misfire on a link to a site
  for (const m of code.matchAll(LOGO_HOTLINK)) out.push(["logo-hotlink", lineOf(code, m.index)]);
  // action-order: the primary before Huỷ in one row
  for (const m of code.matchAll(ACTION_ORDER)) out.push(["action-order", lineOf(code, m.index)]);
  // local-toast: a toast library, an import of an app-level toast module, or an exported wrapper around Semi's toast
  const semiToast = /\bimport\s+[^;'"]*\btoast\b[^;'"]*\bfrom\s+["']@semi\/ui["']/.test(code);
  for (const re of semiToast ? [TOAST_LIB, TOAST_LOCAL_IMPORT, TOAST_REEXPORT, TOAST_WRAPPER] : [TOAST_LIB, TOAST_LOCAL_IMPORT, TOAST_REEXPORT]) for (const m of code.matchAll(re)) out.push(["local-toast", lineOf(code, m.index)]);
  rows.forEach((raw, i) => {
    if (!raw.trim() || isComment(raw)) return;
    // toast-for-validation: a toast whose text is about a missing / invalid field
    const call = /\btoast(?:\.\w+)?\(\s*\{([^}]*)\}/.exec(rows.slice(i, i + 4).join("\n"));
    if (/\btoast(?:\.\w+)?\(/.test(raw) && call && [...call[1].matchAll(/(["'`])((?:(?!\1).)*)\1/g)].some((m) => VALIDATION_TEXT.test(m[2]))) out.push(["toast-for-validation", i + 1]);
    // field-input-mode (a): a <Field> labelled like an email, phone, URL, password or money field without kind
    if (/<Field\b/.test(raw)) {
      const tag = tagAt(rows, i);
      const label = /\blabel=(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/.exec(tag);
      if (label && KIND_LABEL.test(label[1] ?? label[2] ?? label[3] ?? "") && !/\bkind=/.test(tag)) out.push(["field-input-mode", i + 1]);
    }
    // field-input-mode (b): <Input type="email|tel|url|search|password"> without inputMode, in a file that sets no kind
    if (/<Input\b/.test(raw) && !/\bkind=/.test(src)) {
      const tag = tagAt(rows, i);
      if (/\btype=["'](?:email|tel|url|search|password)["']/.test(tag) && !/\binputMode=/.test(tag)) out.push(["field-input-mode", i + 1]);
    }
  });
  rows.forEach((raw, i) => {
    if (raw.trim() && !isComment(raw) && GRADIENT_FORM.test(raw)) out.push(["gradient-form", i + 1]);
  });
  out.push(...blurHits(code));
  return [...out, ...pageNarrowHits(code), ...patternHits(code), ...v1Hits(src, code)];
}

// ---- The #94 patterns (#107): lists that load, filter chips, round icon buttons, DetailOverlay, text-overline ----

/** Whether the quote at `k` opens a string: where a value goes (after = ( { [ , : ? & | ! + ; or =>, return, case,
 * typeof, in, of, default), not an apostrophe in JSX text inside an attribute (`trigger={<span>Don't</span>}`). */
function opensString(text, k) {
  const before = text.slice(Math.max(0, k - 40), k).replace(/\s+$/, "");
  return before === "" || /[=({[,:?&|!+;]$/.test(before) || /(?:=>|\b(?:return|case|typeof|in|of|default))$/.test(before);
}
/** End (exclusive) of the JSX opening tag that starts at `start`, counting braces and quotes, so neither the `>` of an
 * arrow (`onClick={() => x}`) nor JSX inside an attribute (`empty={<Spinner />}`) ends it. */
function tagEnd(code, start) {
  let depth = 0;
  let quote = null;
  const stop = Math.min(code.length, start + 4000);
  for (let k = start + 1; k < stop; k++) {
    const c = code[k];
    if (quote) {
      if (c === "\\") k++;
      else if (c === quote) quote = null;
      continue;
    }
    if ((c === '"' || c === "'" || c === "`") && opensString(code, k)) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth <= 0) return k + 1;
  }
  return stop;
}
/** The JSX opening tag that contains position `index` (an attribute value, a class string): { name, start, end, text }, or null. */
function enclosingTag(code, index) {
  const from = Math.max(0, index - 3000);
  const opens = [...code.slice(from, index).matchAll(/<([A-Za-z][\w.]*)\b/g)];
  for (let k = opens.length - 1; k >= 0; k--) {
    const start = from + opens[k].index;
    const end = tagEnd(code, start);
    if (end > index) return { name: opens[k][1], start, end, text: code.slice(start, end) };
  }
  return null;
}
/** The opening tag that starts at `start`: { name, start, end, text }. */
const tagFrom = (code, start) => {
  const end = tagEnd(code, start);
  return { name: /^<([A-Za-z][\w.]*)/.exec(code.slice(start))?.[1], start, end, text: code.slice(start, end) };
};

/** Elements still open at the end of `text` (innermost last): [{ name, attrs, index }]. */
function openStack(text) {
  const stack = [];
  for (const m of text.matchAll(/<(\/?)([A-Za-z][\w.]*)\b/g)) {
    const [, close, name] = m;
    if (close) {
      const at = stack.map((e) => e.name).lastIndexOf(name);
      if (at >= 0) stack.length = at;
      continue;
    }
    const tag = text.slice(m.index, tagEnd(text, m.index));
    if (!tag.endsWith(">")) stack.push({ name, attrs: tag, index: m.index }); // still being written: the hit is inside this tag
    else if (!/\/\s*>$/.test(tag)) stack.push({ name, attrs: tag, index: m.index });
  }
  return stack;
}
const LIST_TAGS = new Set(["ul", "ol", "tbody", "TBody", "DataTable", "ItemGroup", "List"]);
const LIST_ATTRS = /\brole=["'](?:list|grid|rowgroup|listbox|feed)["']|(?<![\w-])(?:[\w@\[\]():-]*:)?grid-cols-|(?<![\w-])divide-y\b/;
const isList = (e) => LIST_TAGS.has(e.name) || LIST_ATTRS.test(e.attrs);
/** A control that runs its own action: a Spinner inside it is the allowed use (§13b). */
const OWN_ACTION = /^(?:button|Button|SplitButton|Input|SearchInput|SearchPill|Field|NumberInput|Textarea)$/;
/** Loading marks: Semi's Spinner, a lucide Loader2, a hand-spun element, loading text ("…" or "..."). */
const LOADING_MARK = /<(?:Spinner|Loader2|LoaderCircle)\b|(?<![\w-])animate-spin(?![\w-])|Đang tải|Loading(?:\.\.\.|…)/g;
/** The text right after a loading mark renders a list: the other branch of a ternary (`? <Spinner/> : rows.map(…)`). */
const LIST_BRANCH = /^[^?;]*?:\s*\(?\s*(?:<(?:ul|ol|tbody|TBody|DataTable|ItemGroup|List|Table)\b|[\w.?!]+\.map\(|<[A-Za-z][\w.]*\b[^>]*?(?:grid-cols-|divide-y\b|role=["'](?:list|grid)["']))/;
/** A list rendered anywhere in the file (for an early `if (loading) return <Spinner />`). */
const RENDERS_LIST = /<(?:ul|ol|tbody|TBody|DataTable|ItemGroup|List)\b|\.map\(\s*\(?[\w{}, ]*\)?\s*=>\s*\(?\s*<|grid-cols-/;

/** The value of a JSX attribute in a tag text: the string, or the {expression} (balanced braces), or null. */
function attrValue(tag, name) {
  const m = new RegExp(`\\s${name}=`).exec(tag);
  if (!m) return null;
  const rest = tag.slice(m.index + m[0].length);
  if (/^["']/.test(rest)) return rest.slice(1, rest.indexOf(rest[0], 1));
  if (rest[0] !== "{") return null;
  let depth = 0;
  for (let k = 0; k < rest.length; k++) {
    if (rest[k] === "{") depth++;
    else if (rest[k] === "}" && --depth === 0) return rest.slice(1, k);
  }
  return rest.slice(1);
}
/** Where a tag sets the attribute itself, at the top level (not inside an object or JSX in another attribute): the index of the space before it, or -1. */
function ownAttrIndex(tag, name) {
  let depth = 0;
  let quote = null;
  for (let k = 0; k < tag.length; k++) {
    const c = tag[k];
    if (quote) {
      if (c === "\\") k++;
      else if (c === quote) quote = null;
      continue;
    }
    if ((c === '"' || c === "'" || c === "`") && opensString(tag, k)) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (depth === 0 && /\s/.test(c) && tag.startsWith(name + "=", k + 1)) return k;
  }
  return -1;
}
const hasOwnAttr = (tag, name) => ownAttrIndex(tag, name) >= 0;

// ---- page-narrowed: the page itself (not a column or section inside it) given a max width ----
/** A max width of the box itself: plain or under a breakpoint / child variant; max-w-full and max-w-none are none. */
const NARROW_CLASS = /(?<![^\s"'`{(,])(?:(?:sm|md|lg|xl|2xl|max-[\w-]+|min-\[[^\]]*\]|@[^\s:"'`]+|\*|\[&>\*\]):)*!?max-w-(?!full(?![\w-])|none(?![\w-]))[\w[(]/;
/** A selector from anywhere onto Page's own boxes: [&_[data-page-body]]:max-w-2xl. */
const NARROW_PAGE_PART = /data-page-(?:body|column|header|layout)[^\s"'`]*:!?max-w-(?!full(?![\w-])|none(?![\w-]))/g;
const SEMI_PAGE_IMPORT = /\bimport\s*\{[^}]*(?<![\w$])Page(?![\w$])[^}]*\}\s*from\s*["']@semi\/ui["']/;
/** The index in the tag of its own attribute `name` when that attribute's value narrows, else -1. */
const narrowingAttr = (tag, name) => {
  const at = ownAttrIndex(tag, name);
  return at >= 0 && NARROW_CLASS.test(` ${attrValue(tag.slice(at), name) ?? ""}`) ? at : -1;
};
function pageNarrowHits(code) {
  const hits = new Set();
  const push = (index) => hits.add(lineOf(code, index));
  for (const m of code.matchAll(NARROW_PAGE_PART)) push(m.index);
  for (const m of code.matchAll(/<AppShell(?![\w.])/g)) {
    const at = narrowingAttr(tagFrom(code, m.index).text, "containerClassName");
    if (at >= 0) push(m.index + at + 1);
  }
  if (SEMI_PAGE_IMPORT.test(code)) {
    for (const m of code.matchAll(/<Page(?![\w.])/g)) {
      const at = narrowingAttr(tagFrom(code, m.index).text, "className");
      if (at >= 0) push(m.index + at + 1);
      // a native box around the page
      for (const e of openStack(code.slice(0, m.index))) {
        if (!/^(?:div|main|section|article)$/.test(e.name)) continue;
        const outer = narrowingAttr(e.attrs, "className");
        if (outer >= 0) push(e.index + outer + 1);
      }
    }
  }
  return [...hits].map((line) => ["page-narrowed", line]);
}

const ALPHA = String.raw`(?:\/(?:\d+|\[[\d.]+\]))?`;
const ROUND_FILL = new RegExp(String.raw`(?<![\w-])(?:[\w-]+:)*bg-(?:(?:tint|field|raised|card(?:-field)?|panel(?:-\d)?|app|canvas)${ALPHA}|(?:black|white)\/(?:\d+|\[[\d.]+\]))(?![\w-])`);
/** Square size of an icon button (28px and up; a radio dot or a slider thumb is smaller): size-N, w-N with h-N of
 * the same N, aspect-square with a width, or the control size. */
const isSquare = (cls) => {
  const big = (n) => n === "control" || Number(n) >= 7;
  for (const m of cls.matchAll(/(?<![\w:-])size-(\d+(?:\.\d+)?|control)(?![\w-])/g)) if (big(m[1])) return true;
  for (const m of cls.matchAll(/(?<![\w:-])w-(\d+(?:\.\d+)?|control)(?![\w-])/g)) {
    if (big(m[1]) && (/(?<![\w-])aspect-square(?![\w-])/.test(cls) || new RegExp(`(?<![\\w:-])h-${m[1].replace(".", "\\.")}(?![\\w-])`).test(cls))) return true;
  }
  return false;
};
const INTERACTIVE_CLS = /(?<![\w-])(?:hover:bg-|cursor-pointer|focus-visible:)/;
const CLICKABLE_TAG = /^<(?:button|Button|a|Link)\b|\sonClick=/;
/** Where text-overline may go (C-032 / 1.0 allow-list): a plain section or form-group label (div, span, p, h2–h6, dt,
 * figcaption, header, legend) that is not clickable and holds a label, not a sentence. Everything else (controls, links,
 * single field labels, h1, badges, table cells, any component) is flagged. */
const OVERLINE_TAGS = /^(?:div|span|p|h[2-6]|dt|figcaption|header|legend)$/;
const OVERLINE_LABEL_MAX = 40;

/** Code with JS `.filter(` calls removed: what is left says whether the UI is about filtering. */
const filterWords = (text) => /filter|lọc/i.test(text.replace(/\.filter\s*\(/g, "("));

/** Warnings [rule, line] of the #94 patterns in one source file (comments already blanked). */
export function patternHits(code) {
  const out = [];
  const seen = new Set();
  const push = (rule, index) => {
    const line = lineOf(code, index);
    if (seen.has(rule + ":" + line)) return;
    seen.add(rule + ":" + line);
    out.push([rule, line]);
  };

  // no-spinner-in-list: a loading mark inside a list (or as a list's prop), as the other branch of a list, or as an
  // early return of a component that renders a list.
  for (const m of code.matchAll(LOADING_MARK)) {
    let at = m.index;
    const host = enclosingTag(code, at + 1);
    if (/^animate-spin/.test(m[0])) {
      if (!host) continue; // a class constant: where it lands is not visible here
      if (/^(?:Spinner|Loader2|LoaderCircle)$/.test(host.name)) continue; // counted at its own tag
      if (/^(?:Icon)$/.test(host.name) && /name=\{?["']?(?:refresh|loader)/.test(host.text)) continue;
      at = host.start;
    } else if (m[0].startsWith("<")) {
      const parent = enclosingTag(code, at); // <DataTable empty={<Spinner />}>
      if (parent && /^(?:DataTable|List)$/.test(parent.name)) {
        push("no-spinner-in-list", m.index);
        continue;
      }
    }
    const stack = openStack(code.slice(Math.max(0, at - 4000), at));
    if (/^animate-spin/.test(m[0]) && OWN_ACTION.test(host.name)) continue; // a hand-spun button: custom-spinner says it
    const own = stack.findLastIndex((e) => OWN_ACTION.test(e.name));
    const list = stack.findLastIndex(isList);
    if (own > list) continue; // the spinner of a button inside a row
    const before = code.slice(Math.max(0, at - 200), at);
    const markEnd = code[at] === "<" ? tagEnd(code, at) : at + m[0].length;
    const after = code.slice(markEnd, markEnd + 600);
    const branch = /\?\s*\(?\s*(?:<[A-Za-z][\w.]*\b[^<>]*>\s*)*$/.test(before) && LIST_BRANCH.test(after);
    const early = /\breturn\s*\(?\s*(?:<[A-Za-z][\w.]*\b[^<>]*>\s*)*$/.test(before) && /\bif\s*\([^)]*\b(?:loading|isLoading|pending|isPending|fetching)\b/i.test(before) && RENDERS_LIST.test(code.slice(at));
    if (list >= 0 || branch || early) push("no-spinner-in-list", m.index);
  }

  // filter-chip-wrap: an element with flex-wrap whose children are clickable chip-like buttons that filter.
  for (const m of code.matchAll(/<([A-Za-z][\w.]*)\b/g)) {
    const name = m[1];
    if (name === "FilterChipRow") continue;
    const open = tagFrom(code, m.index);
    if (!/(?<![\w-])flex-wrap(?![\w-])/.test(open.text) || /\/\s*>$/.test(open.text)) continue;
    // the element's body, up to its own close (depth of the same tag name)
    let depth = 1;
    let end = Math.min(code.length, open.end + 3000);
    for (const t of code.slice(open.end, end).matchAll(new RegExp(`<(/?)${name.replace(".", "\\.")}\\b`, "g"))) {
      const abs = open.end + t.index;
      if (t[1]) depth--;
      else if (!/\/\s*>$/.test(tagFrom(code, abs).text)) depth++;
      if (depth === 0) {
        end = abs;
        break;
      }
    }
    const body = code.slice(open.end, end);
    const chips = [...body.matchAll(/<(button|Button|Chip)\b/g)]
      .map((c) => ({ tag: c[1], text: tagFrom(body, c.index).text }))
      .filter((c) => (c.tag === "Chip" || /rounded-full/.test(c.text)) && /\s(?:onClick|aria-pressed|selected|active|onRemove)[=\s/>]/.test(c.text));
    // Chips also pick values (materials, colours) and legends toggle chart series: only chips that filter count.
    if (!filterWords(open.text + body)) continue; // the container's own tag counts (aria-label="Lọc")
    if (chips.length >= 2 || (chips.length === 1 && /\.map\(/.test(body))) push("filter-chip-wrap", m.index);
  }

  // raw-pill-button: a string of classes that draws a round, filled, square, clickable button.
  for (const m of code.matchAll(/(["'`])((?:(?!\1)[^\n\\]|\\.)*?(?<![\w-])rounded-full(?![\w-])(?:(?!\1)[^\n\\]|\\.)*)\1/g)) {
    const cls = m[2];
    if (!ROUND_FILL.test(cls) || !isSquare(cls)) continue;
    const host = enclosingTag(code, m.index);
    // In a tag, that tag must be clickable (a span inside a clickable tile, a play mark, is decoration); a class
    // constant counts when it has a hover / pointer / focus class.
    if (host) {
      if (/^(?:Avatar|Button)$/.test(host.name) || !CLICKABLE_TAG.test(host.text)) continue;
    } else if (!INTERACTIVE_CLS.test(cls)) continue;
    push("raw-pill-button", m.index);
  }
  // …and a Button made round by className instead of shape="round".
  for (const m of code.matchAll(/<Button\b/g)) {
    const tag = tagFrom(code, m.index).text;
    if (/\siconOnly\b/.test(tag) && /(?<![\w-])!?rounded-full(?![\w-])/.test(attrValue(tag, "className") ?? "")) push("raw-pill-button", m.index);
  }

  // height-token (#357): a control you press takes its height from h-control / h-field (34, 44 on touch), not a raw h-8…h-12.
  for (const m of code.matchAll(/(["'`])((?:(?!\1)[^\n\\]|\\.)*?(?<![\w-])(?:min-)?h-(?:8|9|10|12)(?![\w.-])(?:(?!\1)[^\n\\]|\\.)*)\1/g)) {
    const cls = m[2];
    if (!/(?<![\w-])rounded-(?:control|full|chip)(?![\w-])/.test(cls)) continue;
    const host = enclosingTag(code, m.index);
    if (host) {
      if (/^(?:Avatar|Skeleton|Icon|IconTile)$/.test(host.name) || !CLICKABLE_TAG.test(host.text)) continue;
    } else if (!INTERACTIVE_CLS.test(cls)) continue;
    push("height-token", m.index);
  }
  // control-size-mixed (#383): within one parent (sibling lines at one indent, no shallower line between), a size="sm"
  // Button beside a field, select, segmented control or pills that sit at the region's size.
  // A line inside a region that sets a small tier is consistent (unless a nearer element sets regular or large back).
  const CONTROL_SIZE = /(?<![\w-])(?:data-control-size|controlSize)\s*=/;
  const smallTag = (tag) => CONTROL_SIZE.test(tag) && !/(?:data-control-size|controlSize)\s*=\s*\{?\s*["'](?:regular|large)["']/.test(tag);
  const inSmallRegion = (at) => {
    const own = openStack(code.slice(0, at)).map((e) => tagFrom(code, e.index).text).filter((tag) => CONTROL_SIZE.test(tag));
    return own.length > 0 && smallTag(own[own.length - 1]);
  };
  {
    const lines = code.split("\n");
    const FIELDISH = /^\s*<(?:Input|Select|Combobox|MultiCombobox|SegmentedControl|PillTabs|SearchPill|DatePicker)\b/;
    const indent = (l) => l.match(/^\s*/)[0].length;
    let off = 0;
    const starts = lines.map((l) => { const o = off; off += l.length + 1; return o; });
    for (let i = 0; i < lines.length; i++) {
      if (!/^\s*<Button\b[^\n]*\ssize="sm"/.test(lines[i]) || inSmallRegion(starts[i])) continue;
      const ind = indent(lines[i]);
      let found = false;
      for (const dir of [-1, 1])
        for (let j = i + dir, n = 0; j >= 0 && j < lines.length && n < 12 && !found; j += dir, n++) {
          if (!lines[j].trim()) continue;
          if (indent(lines[j]) < ind) break;
          // a field that sets the small tier itself matches the sm button
          if (indent(lines[j]) === ind && FIELDISH.test(lines[j]) && !smallTag(tagFrom(code, starts[j] + ind).text)) found = true;
        }
      if (found) push("control-size-mixed", starts[i]);
    }
  }
  // filter-under-search (#401): file level, so a bar in another file is not seen; skipped when the file has one.
  const chipRow = code.search(/<FilterChipRow\b/);
  if (chipRow >= 0 && /<SearchPill\b/.test(code) && !/<StickyContextBar\b/.test(code)) push("filter-under-search", chipRow);
  // filter-select: a select written between the tags of a StickyContextBar (one drawn by another component is not seen).
  for (const bar of code.matchAll(/<StickyContextBar\b[\s\S]*?<\/StickyContextBar>/g))
    for (const m of bar[0].matchAll(/<(?:CustomSelect|select)\b/g)) push("filter-select", bar.index + m.index);
  // focus-style (#357): one focus look (FOCUS_RING), not a ring: a focus ring + offset, a ring-focus halo.
  for (const m of code.matchAll(/(?<![\w-])(?:[\w[\]:()-]+:)?(?:focus|focus-visible|focus-within):(?:ring-(?:\d|inset|offset-\w+|focus)(?![\w-]))/g)) push("focus-style", m.index);
  // motion-raw (#357): transition-all, and a raw duration-* / ease-* instead of the --motion-* tokens.
  for (const m of code.matchAll(/(?<![\w-])(?:[\w[\]:()-]+:)?(?:transition-all|duration-(?!0(?!\d))\d+|ease-(?:in|out|in-out|linear))(?![\w-])/g)) push("motion-raw", m.index);

  // hand-press (#218, E4 / C-173): a literal press scale (active:scale-95, scale-[0.98]); the press is PRESS / PRESS_ICON / PRESS_ROW
  // (motion-safe:active:scale-(--motion-press*), the three tokens), disabled: / aria-disabled: may undo it (`scale-100`).
  for (const m of code.matchAll(/(?<![\w:\[-])((?:[\w-]+:)*active:!?scale-[\w.\[\]-]+)/g)) {
    if (/^(?:aria-)?disabled:/.test(m[1])) continue;
    push("hand-press", m.index);
  }

  // detail-overlay-url: DetailOverlay whose open does not come from the URL.
  const urlDriven = /\buseDetailParam\s*\(|\buseSearchParams\s*\(|\bsearchParams\b|\buseFilterParams\s*\(|\bopenDetail\s*\(/.test(code);
  for (const m of code.matchAll(/<DetailOverlay\b/g)) {
    if (urlDriven) break;
    const tag = tagFrom(code, m.index).text;
    if (/\s\{\s*\.\.\./.test(tag)) continue;
    const open = (attrValue(tag, "open") ?? "").trim();
    // a wrapper that passes its own `open` prop on: the page that renders the wrapper is checked instead
    // also an expression over its own props (`open={order !== null}`): the parent that holds the record is checked
    if (!fromProps(code, open)) push("detail-overlay-url", m.index);
  }

  // overline-place: text-overline outside a plain, non-clickable section label.
  for (const m of code.matchAll(/(?<![\w-])text-overline(?![\w-])/g)) {
    const host = enclosingTag(code, m.index);
    if (!host) continue; // a class constant: where it lands is not visible here
    const clickable = /\s(?:onClick|href|htmlFor|tabIndex)=|\srole=\{?\s*["'](?:button|link|tab|menuitem\w*|option|checkbox|switch)["']/.test(host.text);
    // the element's own text up to its first child or expression ({col.title} is a label passed in)
    const text = /^([^<{]*)/.exec(code.slice(host.end, host.end + 400))[1].replace(/\s+/g, " ").trim();
    // the route header's parent crumb of a page with a parent (E9): `data-route-parent` on the list that holds the overline links
    if (/\sdata-route-parent(?=[\s=/>])/.test(host.text)) continue;
    if (!OVERLINE_TAGS.test(host.name) || clickable || text.length > OVERLINE_LABEL_MAX) push("overline-place", m.index);
  }
  return out;
}

/** Every name an expression reads is a prop the file's own components destructure (or `props`). */
function fromProps(code, expr) {
  const params = new Set(["props"]);
  for (const m of code.matchAll(/(?:function\s*\w*\s*(?:<[^>()]*>)?\(|=\s*(?:<[^>()]*>)?\()\s*\{([^}]*)\}/g))
    for (const part of m[1].split(",")) {
      const name = /^\s*(?:\.\.\.)?([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?/.exec(part);
      if (name) params.add(name[2] ?? name[1]);
    }
  const read = (expr.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "").match(/(?<![.\w$])[A-Za-z_$][\w$]*/g) ?? []).filter((n) => !/^(?:null|undefined|true|false|Boolean|typeof)$/.test(n));
  return read.length > 0 && read.every((n) => params.has(n));
}

// ---- 1.0 design rules (#145, T3): warnings first. Per-line opt-in (every rule): `// semi-lint-allow <rule>: <reason>` ----

/** Per-line opt-in allowance: `// semi-lint-allow <rule>: <reason>` or `/* semi-lint-allow <rule>: <reason> *\/` on the same or previous line. */
export function isAllowedByComment(rawRows, line1, ruleId) {
  const escaped = ruleId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(`(?://|/\\*)\\s*semi-lint-allow\\s+${escaped}\\s*:\\s*(?!\\*\\/)\\S`);
  return rx.test(rawRows[line1 - 1] ?? "") || rx.test(rawRows[line1 - 2] ?? "");
}

const REMOVED_COLOR_MAP = {
  "accent-subtle-hover": "item-selected / item-checked",
  "accent-subtle": "item-selected / item-checked",
  "accent-line": "outline-line",
  "accent-fg": "strong (brand-coloured text removed)",
  "accent-hover": "primary-hover (main button only) or neutral",
  "on-accent": "on-primary",
  accent: "primary (main button / attention only) or text-strong / border-outline-line / ring-focus",
  "action-hover": "primary-hover (main button only)",
  "on-action": "on-primary",
  action: "primary (main button / attention only) or neutral",
  contrast: "strong (text-strong)",
};
const REMOVED_COLOR_RX = new RegExp(
  `^(bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|decoration|divide|placeholder|caret|from|via|to|shadow|inset-shadow|accent)-(${Object.keys(REMOVED_COLOR_MAP)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?:/[\\w.[\\]%]+)?$`,
);
const REMOVED_SIZE_MAP = {
  "text-caption": "text-chrome (12px meta; chrome you press: text-control, 1.5.0+)",
  "text-label": "text-chrome (12px meta; chrome you press: text-control, 1.5.0+) or text-ui (14px content)",
  "text-copy": "text-ui (14px content)",
  "text-ui-lg": "text-lead (15px)",
  "text-title-lg": "text-lead (or max-sm:text-input on phone fields)",
  "text-title": "text-lead (15px)",
  "text-heading-sm": "text-section (20px)",
  "text-heading": "text-section (20px)",
  "text-heading-lg": "text-tab-xl (28/24px)",
  "text-display": "text-tab-xl (28/24px)",
  "text-kpi": "text-figure (18px)",
  "z-keypad": "z-sheet",
};
const REMOVED_CSS_VAR = /--(?:semi|color)-(?:accent(?:-[\w-]+)?|action(?:-[\w-]+)?|on-accent|on-action|text-contrast)\b|--color-contrast\b|--text-(?:caption|label|copy|ui-lg|title-lg|title|heading-sm|heading-lg|heading|display|kpi)\b/g;

function removedClassReplacement(utility) {
  if (REMOVED_SIZE_MAP[utility]) return REMOVED_SIZE_MAP[utility];
  const m = REMOVED_COLOR_RX.exec(utility);
  if (!m) return null;
  const [, prefix, name] = m;
  if (name === "accent" && prefix === "decoration") return "decoration-primary";
  if ((name === "accent" || name === "action") && /^(?:ring|outline)$/.test(prefix)) return `${prefix}-focus`;
  if ((name === "accent" || name === "action") && /^(?:border|divide|ring-offset)/.test(prefix)) return `${prefix}-outline-line`;
  if ((name === "accent" || name === "action") && /^(?:text|placeholder|caret|fill|stroke)$/.test(prefix)) return `${prefix}-strong`;
  return REMOVED_COLOR_MAP[name];
}

/** The product's default control size (#383): "controlSize" of semi-lint.json (= data-control-size on <html>), else the density's. */
const controlSizeOf = (cfg) => cfg.controlSize ?? (cfg.density === "compact" ? "small" : "regular");
/** The product's text sizes (tokens.json product.textSize). */
export const TEXT_SIZES = ["dense", "standard"];
/** What an app gets with no data-text-size on <html>, no "textSize" in semi-lint.json, or a value Semi does not have (product.textSize.$default, #287). */
export const TEXT_SIZE_DEFAULT = "dense";
/** The value on <html> (and in semi-lint.json) that keeps the v1.4.0 sizes (product.textSize.$optOut). On a wrapper it does nothing. */
export const TEXT_SIZE_OPT_OUT = "legacy";
const TEXT_SIZE_VALUES = [...TEXT_SIZES, TEXT_SIZE_OPT_OUT];
const TEXT_SIZE_LIST = TEXT_SIZE_VALUES.map((v, i) => `${i === TEXT_SIZE_VALUES.length - 1 ? "or " : ""}"${v}"`).join(", ");
/** The text size an app's semi-lint.json stands for: "dense", "standard" or the opt-out (nothing or an unknown value = the default). */
export const textSizeOf = (cfg) => (TEXT_SIZE_VALUES.includes(cfg.textSize) ? cfg.textSize : TEXT_SIZE_DEFAULT);
/** A textSize of semi-lint.json that Semi does not have (it counts as the default): a message, or null. */
export const textSizeConfigHit = (cfg) =>
  cfg.textSize === undefined || TEXT_SIZE_VALUES.includes(cfg.textSize)
    ? null
    : `"textSize": ${JSON.stringify(cfg.textSize)} is not ${TEXT_SIZE_LIST}: it now means ${TEXT_SIZE_DEFAULT} (the default); "${TEXT_SIZE_OPT_OUT}" keeps the v1.4.0 sizes`;
/** The JSX expression of an attribute whose `{` is at `open`: its text up to the matching `}`. */
const braced = (code, open) => {
  for (let i = open, depth = 0; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}" && --depth === 0) return code.slice(open + 1, i);
  }
  return code.slice(open + 1);
};

/** The root layout of a Next app: app/layout.tsx, app/(group)/layout.tsx, src/app/[locale]/layout.tsx. An <html> anywhere else (an email or print template, a route handler) is not the product's page. */
const ROOT_LAYOUT = /(?:^|\/)app\/(?:[^/]+\/)*layout\.(?:tsx|jsx|ts|js)$/;
/**
 * Warnings [rule, line, message] of data-text-size in one source: an unknown value, a computed value with an undefined /
 * null branch (dense now, not v1.4.0), the opt-out on a wrapper, and a layout (`name`: the file) whose <html> does not say
 * what semi-lint.json says. The pressed-chrome and icon rules run unless semi-lint.json opts out.
 */
export function textSizeHits(src, cfg, name = "") {
  const out = [];
  const code = src.split(/\r?\n/).map((r) => (isComment(r) ? "" : r)).join("\n");
  // the first <html> of an app layout; a value that is not a plain string ({size}, {...look}) is the app's own business
  for (const m of ROOT_LAYOUT.test(name) ? [...code.matchAll(/<html(?=[\s>])/g)].slice(0, 1) : []) {
    const tag = tagFrom(code, m.index).text;
    if (/\{\s*\.\.\./.test(tag)) continue;
    const has = /\sdata-text-size(?=[\s=/>])/.test(tag);
    const value = /\sdata-text-size=(?:\{\s*)?["']([^"']*)["']/.exec(tag)?.[1];
    if (has && value === undefined) continue;
    if (value !== undefined && !TEXT_SIZE_VALUES.includes(value)) continue; // the unknown value is reported below
    // nothing on <html> and no "textSize" are both the default: an app that says neither, or says it on one side only, agrees
    const [is, want] = [value ?? TEXT_SIZE_DEFAULT, textSizeOf(cfg)];
    if (is !== want)
      out.push(["text-size", lineOf(code, m.index), `<html> has ${value ? `data-text-size="${value}"` : `no data-text-size (${TEXT_SIZE_DEFAULT})`} but semi-lint.json has ${cfg.textSize !== undefined ? `"textSize": "${cfg.textSize}"` : `no "textSize" (${TEXT_SIZE_DEFAULT})`}: set both the same`]);
  }
  for (const m of code.matchAll(/\bdata-text-size=(?:\{\s*)?(["'])([^"'{}]*)\1/g)) {
    const onHtml = enclosingTag(code, m.index)?.name === "html";
    if (!TEXT_SIZE_VALUES.includes(m[2]))
      out.push(["text-size", lineOf(code, m.index), `data-text-size="${m[2]}" is not ${TEXT_SIZE_LIST}: ${onHtml ? `on <html> it means ${TEXT_SIZE_DEFAULT} (the default)` : "on a wrapper it does nothing"}`]);
    else if (m[2] === TEXT_SIZE_OPT_OUT && !onHtml)
      out.push(["text-size", lineOf(code, m.index), `data-text-size="${TEXT_SIZE_OPT_OUT}" works on <html> only: on a wrapper it does nothing (its subtree keeps <html>'s text size)`]);
  }
  // a computed value that may be undefined or null: that branch is the default now (on a wrapper, <html>'s), not v1.4.0
  for (const m of code.matchAll(/\bdata-text-size=\{/g)) {
    const expr = braced(code, m.index + m[0].length - 1);
    if (!/(?<![\w$.])(?:undefined|null)(?![\w$])/.test(expr.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""'))) continue;
    const onHtml = enclosingTag(code, m.index)?.name === "html";
    // on a wrapper of an app that opted out, that branch is the opt-out's, as on v1.5.1: nothing to tell
    if (!onHtml && textSizeOf(cfg) === TEXT_SIZE_OPT_OUT) continue;
    out.push(["text-size", lineOf(code, m.index), `data-text-size={${expr.trim().slice(0, 60)}} has an undefined / null branch: ${onHtml ? `on <html> that is ${TEXT_SIZE_DEFAULT} (the default), not the v1.4.0 sizes; write "${TEXT_SIZE_OPT_OUT}" there to keep them` : `on a wrapper that is <html>'s text size (${TEXT_SIZE_DEFAULT} unless <html> has "${TEXT_SIZE_OPT_OUT}")`}`]);
  }
  // text-control on an element that is never pressed
  for (const m of code.matchAll(/(?<![\w-])text-control(?![\w-])/g)) {
    const host = enclosingTag(code, m.index);
    if (host && NEVER_PRESSED.test(host.name) && !/\s(?:onClick|href|tabIndex)=|\srole=/.test(host.text)) out.push(["text-control-place", lineOf(code, m.index)]);
  }
  // text-chrome on an element people press. Only in an app with a text size (every app but the opt-out): under the opt-out the two are the same 12 / 18.
  // Not seen, on purpose: a class constant, an element pressed only through onClick (a row, a box, an app's own component: its
  // text is mostly content), a spread className, a text size set only on a wrapper, a text-control in another string of the same cn().
  if (textSizeOf(cfg) !== TEXT_SIZE_OPT_OUT) {
    for (const m of code.matchAll(/(?<![\w-])text-chrome(?![\w-])/g)) {
      const host = enclosingTag(code, m.index);
      if (!host || !isPressed(host)) continue;
      // its own className, not another prop (labelClassName, icon={…}); not a variant for another box (placeholder:, before:, [&_svg]:)
      const at = ownAttrIndex(host.text, "className");
      const cls = at < 0 ? null : attrValue(host.text.slice(at), "className");
      const rel = m.index - host.start - at;
      if (cls === null || rel < 0 || rel > cls.length + " className={".length) continue;
      const variants = /[^\s"'`]*$/.exec(code.slice(host.start, m.index))[0];
      if (/(?:^|:)(?:placeholder|before|after|file|marker|selection|first-letter|first-line|\*{1,2}|\[[^\]]*&[^\]]*\]):/.test(variants)) continue;
      if (/(?<![\w-])tabular-nums(?![\w-])/.test(cls)) continue; // a count, a time or a citation that opens something is meta
      const literal = /[^"'`]*$/.exec(code.slice(host.start, m.index))[0] + /^[^"'`]*/.exec(code.slice(m.index, host.end))[0];
      if (/(?<![\w-])text-control(?![\w-])/.test(literal)) continue; // it says where it is pressed chrome (text-chrome max-lg:text-control)
      if (isFootnote(code, host)) continue;
      out.push(["text-chrome-pressed", lineOf(code, m.index)]);
    }
    for (const line of iconSizeLines(src)) out.push(["icon-size", line]);
  }
  return out;
}
/** The brand marks of ICONS (BRAND_PATHS in src/Icon.tsx): a logo keeps the size it is given. */
export const BRAND_ICONS = ["shopee", "lazada", "tiki", "sendo", "tiktok", "chotot", "momo", "zalopay", "vnpay", "viettelMoney", "ghtk", "ghn", "viettelPost", "vnpost", "grab", "be", "zalo", "fpt", "viettel", "vinfast", "tgdd"];
/** A width, height or size utility an icon role stands for, 12 to 28px (w-4, h-3.5, size-[18px], w-[1.125rem]). Not: one no role has (a 10px mark, a 32px illustration), full, a fraction, em, a variable. */
const isIconSize = (utility) => {
  const m = /^(?:w|h|size)-(?:(\d+(?:\.\d+)?)|\[(\d*\.?\d+)(px|rem)\])$/.exec(utility);
  const px = m && (m[1] ? Number(m[1]) * 4 : Number(m[2]) * (m[3] === "rem" ? 16 : 1));
  return !!m && px >= 12 && px <= 28;
};
/** A variant whose styles land on another box than the icon's own. */
const OTHER_BOX = /^(?:before|after|file|marker|placeholder|selection|first-letter|first-line|\*{1,2}|\[.*&.*\])$/;
/**
 * Lines of the hand-written sizes on Semi's <Icon> (imported from @semi/ui, also under another name), one per icon.
 * Read from the string literals of its own className, so comments and code samples in strings say nothing.
 * Not seen, on purpose: a class constant or a lookup (className={SIZES[s]}), the part of a size that is computed
 * (`w-${n}`), a brand mark, a tile's icon, an <svg> of the app (inline-svg-path), another library's icon, a wrapper's [&_svg]:size-*.
 */
export function iconSizeLines(src) {
  const names = [];
  for (const m of src.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*["']@semi\/ui["']/g))
    for (const part of m[1].split(",")) {
      const as = /^\s*Icon(?:\s+as\s+([A-Za-z_]\w*))?\s*$/.exec(part);
      if (as) names.push(as[1] ?? "Icon");
    }
  if (!names.length) return [];
  const strings = extractStrings(src);
  const out = [];
  for (const m of src.matchAll(new RegExp(`<(?:${names.join("|")})(?=[\\s/])`, "g"))) {
    if (strings.some((s) => s.start <= m.index && m.index < s.end)) continue;
    const tag = tagFrom(src, m.index);
    if (!hasOwnAttr(tag.text, "name")) continue; // a local variable called Icon
    const brand = /^\sname=\{?\s*["'`](\w+)["'`]/.exec(tag.text.slice(ownAttrIndex(tag.text, "name")));
    if (brand && BRAND_ICONS.includes(brand[1])) continue;
    const at = ownAttrIndex(tag.text, "className");
    if (at < 0 || inTile(src, m.index)) continue;
    const from = m.index + at;
    const to = from + (attrValue(tag.text.slice(at), "className") ?? "").length + " className={}".length;
    const hit = strings.find((s) => s.open > from && s.end < to && iconClasses(src, s).some((t) => {
      const { variants, utility } = splitToken(t);
      return isIconSize(utility) && !variants.some((v) => OTHER_BOX.test(v));
    }));
    if (hit) out.push(lineOf(src, hit.open));
  }
  return out;
}
/** Whether the icon at `index` sits in a tile of the app: a fixed square of 28px and up, or a box that fills its frame (a picture's placeholder), that nobody presses. As in IconTile its icon belongs to the box, not to a text. */
function inTile(src, index) {
  const parent = openStack(src.slice(Math.max(0, index - 1500), index)).at(-1);
  if (!parent || !/^(?:div|span|i|figure)$/.test(parent.name) || /\s(?:onClick|tabIndex)=|\srole=/.test(parent.attrs)) return false;
  const cls = attrValue(parent.attrs, "className") ?? "";
  return isSquare(cls) || /(?<![\w:-])(?:size-full(?![\w-])|w-full(?![\w-])[^]*(?<![\w:-])h-full(?![\w-])|h-full(?![\w-])[^]*(?<![\w:-])w-full(?![\w-]))/.test(cls);
}
/** The class tokens of a string literal, without the ones a template expression completes (`w-1${n}`). */
function iconClasses(src, s) {
  const tokens = tokensOf(s.value);
  if (src[s.open] === "`") {
    if (src[s.end] === "$" && /\S$/.test(s.value)) tokens.pop();
    if (src[s.start - 1] === "}" && /^\S/.test(s.value)) tokens.shift();
  }
  return tokens;
}
/** An element people press: a button, link or tab by its name (motion.button, NavLink, Tabs.Tab, an app's SaveButton) or by its own role. Never a label (it names a field). */
const isPressed = (host) => {
  if (/^(?:[\w.]+\.)?(?:button|a|summary)$|(?:Button|Link|Tab)$/.test(host.name)) return true;
  const at = host.name === "label" ? -1 : ownAttrIndex(host.text, "role");
  return at >= 0 && /^\srole=\{?\s*["'](?:button|link|tab|menuitem\w*|option|checkbox|radio|switch)["']/.test(host.text.slice(at));
};
/** A footnote or source mark: in a <sup>, role="doc-noteref", or a link to #fn… / #ref… / #cite… of the page. */
const isFootnote = (code, host) =>
  /<sup\b[^<>]*>\s*$/.test(code.slice(Math.max(0, host.start - 200), host.start)) || /\srole=["']doc-(?:noteref|backlink|biblioref)["']|\shref=\{?\s*["'`]#(?:fn|fnref|footnote|ref|cite)(?:[-_:\d]|\$\{)/.test(host.text);
const NEVER_PRESSED = /^(?:label|p|h[1-6]|td|th|li|dt|dd|time|small|kbd|legend|figcaption|caption)$/;

/** Warnings [rule, line, message] for tokens, classes, CSS variables and style props removed in 1.0 (T1). */
export function removedTokenHits(src, code = src, { css = false } = {}) {
  const out = [];
  const seen = new Set();
  const push = (line, token, replacement) => {
    const key = `${line}:${token}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(["removed-token", line, `${token} was removed in 1.0 → ${replacement} (docs/MIGRATION-1.0.md)`]);
  };
  const strings = css ? extractApply(src) : extractStrings(src).filter((s) => !inNonClassPosition(src, s));
  for (const { value, line } of strings) {
    for (const tok of tokensOf(value)) {
      if (tok.length > 80 || !/^[!\w[\-:&>*.#%/()@,=\]]+$/.test(tok)) continue;
      const { utility } = splitToken(tok);
      const rep = removedClassReplacement(utility);
      if (rep) push(line, tok, rep);
    }
  }
  // data-style attribute / CSS selector, style files import
  for (const m of code.matchAll(/\bdata-style\s*=|\[data-style\b/g)) {
    push(lineOf(code, m.index), "data-style", "remove it (Flat / Sharp / Soft styles were removed in 1.0)");
  }
  for (const m of code.matchAll(/@semi\/ui\/styles\.json|\btokens\/styles\//g)) {
    push(lineOf(code, m.index), m[0], "remove it (style files were removed in 1.0)");
  }
  for (const m of code.matchAll(REMOVED_CSS_VAR)) {
    push(lineOf(code, m.index), m[0], "use the 1.0 token name (see migrations/1.0.0-foundation.mjs)");
  }
  return out;
}

const BRAND_UTIL = /^(bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|decoration|divide|placeholder|caret|from|via|to|shadow|inset-shadow|accent)-(primary|primary-hover|on-primary|secondary|secondary-hover|on-secondary)(?:\/([\w.[\]%]+))?$/;
const BRAND_ALLOWED_HOST = /^(?:Button|SplitButton|CountBadge|AppShell|button|a|Link)$/;
const BRAND_ALLOWED_CONST = /\b(?:BTN_PRIMARY|BTN_BRAND|BTN_SECONDARY|MODAL_BTN_PRIMARY|MODAL_BTN_BRAND|MODAL_BTN_SECONDARY|COUNT_BADGE|headerPrimary|mainAction)\b/;
const MODAL_SCOPE_TAG = /^(?:Modal|Drawer|Sheet)$/;
/** Page headers where a size="lg" Button is the one call to action (one-large-button, #189). */
const PAGE_HEADER_TAG = /<(RouteHeader|AppHeader|WorkspaceHeader|MinimalHeader|ReaderHeader|PageHeader|header)\b/g;
const DIALOG_ROLE_RX = /\brole=\{?\s*["'](?:dialog|alertdialog)["']/;
const HEAVY_WEIGHT = /(?<![\w-])font-(?:semibold|bold|extrabold|black|\[(?:600|700|800|900)\])(?![\w-])/;
const MEDIUM_OR_HEAVIER = /(?<![\w-])font-(?:medium|semibold|bold|extrabold|black|\[(?:500|600|700|800|900)\])(?![\w-])/;
/** A text-lead title is 600 (1.12). */
const isLeadTitle = (cls) => /(?<![\w-])text-lead(?![\w-])/.test(cls) && !/(?<![\w-])font-(?:bold|extrabold|black|\[(?:700|800|900)\])(?![\w-])/.test(cls);
const HEADING_SIZE_TOKEN = /^(?:text-hero|text-title-xl|text-tab-xl|text-section)$/;

/** Enclosing top-level component / function name at `index` (so a file with two components scopes each separately). */
function enclosingComponent(code, index) {
  const head = code.slice(0, index);
  let last = "file";
  for (const m of head.matchAll(/^(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\s+([A-Z]\w*)|const\s+([A-Z]\w*)\s*=)/gm)) {
    last = `${m[1] || m[2]}@${m.index}`;
  }
  return last;
}

/**
 * Enclosing conditional tab / step / view guard `{x === "a" && (...)}` at `index`, if still open (unclosed `{`).
 * Lets multi-tab settings pages have one primary button per tab without false positives.
 */
function enclosingCondBranch(code, index) {
  const from = Math.max(0, index - 4000);
  const slice = code.slice(from, index);
  const guards = [...slice.matchAll(/\{\s*([\w.]+)\s*===\s*["']([^"']+)["']\s*&&\s*\(/g)];
  for (let k = guards.length - 1; k >= 0; k--) {
    const g = guards[k];
    let depth = 1;
    for (let i = g.index + g[0].length; i < slice.length; i++) {
      if (slice[i] === "(") depth++;
      else if (slice[i] === ")") {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth > 0) return `branch:${g[1]}=${g[2]}`;
  }
  return "";
}

/** True when two brand buttons in the same scope sit in mutually exclusive branches (direct ternary `:`, or separated by a JSX `return` branch). */
function mutuallyExclusive(between) {
  if (!between) return false;
  // Direct ternary branch separator between the two buttons (e.g. `{cond ? <Button variant="primary">A</Button> : <Button variant="primary">B</Button>}`)
  if (/(?:<\/(?:Button|SplitButton)>|\/>)\s*\)\s*:\s*\(?\s*$|>\s*:\s*$/.test(between.trimEnd())) return true;
  // Separate JSX return branches (e.g. `if (step === 1) return (<Button .../>); return (<Button .../>);`)
  if (/;\s*(?:if\s*\([^)]*\)\s*)?return\s*(?:\(\s*<|<)/.test(between)) return true;
  return false;
}

/** Warnings [rule, line, message?] for 1.0 design rules (#145, T3) on one JS/TS(X) file. */
export function v1Hits(src, code = src) {
  const out = [...removedTokenHits(src, code, { css: false })];
  const seen = new Set();
  const push = (rule, line, msg) => {
    const key = `${rule}:${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(msg ? [rule, line, msg] : [rule, line]);
  };

  // 1. one-brand-button: at most one filled main button (variant="primary" / "brand" / "secondary", BTN_PRIMARY /
  //    BTN_BRAND / BTN_SECONDARY and their MODAL_ forms) per standalone page or per modal; AppShell mainAction is excluded.
  const shellRanges = [...code.matchAll(/<AppShell\b/g)].map((m) => [m.index, tagEnd(code, m.index)]);
  const inShellProp = (idx) => shellRanges.some(([s, e]) => idx >= s && idx <= e);
  const brandButtons = [];
  for (const m of code.matchAll(/<(Button|SplitButton)\b/g)) {
    if (inShellProp(m.index)) continue;
    const tag = tagFrom(code, m.index);
    const v = (attrValue(tag.text, "variant") ?? "").trim().replace(/^["']|["']$/g, "");
    if (v === "primary" || v === "brand" || v === "secondary") brandButtons.push({ index: m.index, end: tag.end });
  }
  for (const m of code.matchAll(/\b(?:BTN_PRIMARY|BTN_BRAND|BTN_SECONDARY|MODAL_BTN_PRIMARY|MODAL_BTN_BRAND|MODAL_BTN_SECONDARY)\b/g)) {
    if (inShellProp(m.index)) continue;
    const host = enclosingTag(code, m.index);
    if (!host) continue; // only count when rendered on a JSX element (not imports or lookup tables)
    brandButtons.push({ index: m.index, end: host.end });
  }
  brandButtons.sort((a, b) => a.index - b.index);
  const byScope = new Map();
  for (const btn of brandButtons) {
    const stack = openStack(code.slice(0, btn.index));
    const modal = stack.findLast((e) => MODAL_SCOPE_TAG.test(e.name) || DIALOG_ROLE_RX.test(e.attrs));
    const branch = enclosingCondBranch(code, btn.index);
    const scope = (modal ? `modal:${modal.index}` : `page:${enclosingComponent(code, btn.index)}`) + (branch ? `|${branch}` : "");
    const prev = byScope.get(scope);
    if (!prev) {
      byScope.set(scope, btn);
    } else if (mutuallyExclusive(code.slice(prev.end, btn.index))) {
      byScope.set(scope, btn);
    } else {
      push("one-brand-button", lineOf(code, btn.index));
    }
  }

  // 2. brand-colour-use: brand fill / text / border utilities only in main buttons, nav mainAction, big-tab underline
  //    (decoration-primary) and attention CountBadge (NewTag is neutral grey).
  const rows = src.split(/\r?\n/);
  for (const s of extractStrings(src).filter((x) => !inNonClassPosition(src, x))) {
    const host = enclosingTag(src, s.open);
    const declLine = rows[s.line - 1] ?? "";
    for (const tok of tokensOf(s.value)) {
      if (tok.length > 80 || !/^[!\w[\-:&>*.#%/()@,=\]]+$/.test(tok)) continue;
      const { utility } = splitToken(tok);
      const m = BRAND_UTIL.exec(utility);
      if (!m) continue;
      const [, prefix, name, alpha] = m;
      // Active big-tab underline is allowed.
      if (prefix === "decoration" && name === "primary" && !alpha) continue;
      // Brand-derived alpha tints (bg-primary/10, border-primary/20), brand borders/rings/fills/strokes, and brand text
      // (text-primary, text-secondary) are never allowed.
      const isFillOrOnText = !alpha && ((prefix === "bg" && /^(?:primary|secondary)(?:-hover)?$/.test(name)) || (prefix === "text" && /^on-(?:primary|secondary)$/.test(name)));
      if (!isFillOrOnText) {
        push("brand-colour-use", s.line);
        continue;
      }
      // Solid brand fill (bg-primary / bg-secondary + text-on-primary / text-on-secondary): allowed on main buttons,
      // CountBadge, AppShell mainAction, or a named button/badge constant.
      if (host && BRAND_ALLOWED_HOST.test(host.name)) continue;
      if (!host && BRAND_ALLOWED_CONST.test(declLine)) continue;
      push("brand-colour-use", s.line);
    }
  }

  // 3. heading-weight: headings (h1–h6, PageTitle, and title / section / display utilities) use weight ≤ 500;
  //    a text-lead title is 600; TextTabs take no weight of the app's (the component draws them at 700).
  for (const m of code.matchAll(/<(h[1-6]|PageTitle|TextTabs)\b/g)) {
    const tag = tagFrom(code, m.index);
    const cls = attrValue(tag.text, "className") ?? "";
    if (!cls) continue;
    if (m[1] === "TextTabs") {
      if (MEDIUM_OR_HEAVIER.test(cls)) push("heading-weight", lineOf(code, m.index));
    } else if (!/(?<![\w-])text-overline(?![\w-])/.test(cls) && !isLeadTitle(cls) && HEAVY_WEIGHT.test(cls)) {
      push("heading-weight", lineOf(code, m.index));
    }
  }
  for (const s of extractStrings(src).filter((x) => !inNonClassPosition(src, x))) {
    const toks = tokensOf(s.value).map((t) => splitToken(t).utility);
    const hasHeadingSize = toks.some((u) => HEADING_SIZE_TOKEN.test(u));
    if (!hasHeadingSize) continue;
    const isTabXl = toks.includes("text-tab-xl");
    // text-tab-xl at 700 is Semi's TextTabs itself (a hand-drawn one in an app is already a font-weight error)
    if (isTabXl ? /(?<![\w-])font-(?:medium|semibold)(?![\w-])/.test(s.value) : HEAVY_WEIGHT.test(s.value)) {
      push("heading-weight", s.line);
    }
  }

  // 4. one-large-button (#189): size="lg" is the call to action of a page header; a second one in the same header
  //    (its props, e.g. actions={…}, and its children) warns, unless the two sit in mutually exclusive branches.
  for (const m of code.matchAll(PAGE_HEADER_TAG)) {
    const open = tagFrom(code, m.index);
    const close = /\/\s*>$/.test(open.text) ? -1 : code.indexOf(`</${m[1]}>`, open.end);
    const end = close < 0 ? open.end : close;
    let prev = null;
    for (const b of code.slice(m.index, end).matchAll(/<(?:Button|SplitButton)\b/g)) {
      const at = m.index + b.index;
      const tag = tagFrom(code, at);
      if ((attrValue(tag.text, "size") ?? "").trim().replace(/^["']|["']$/g, "") !== "lg") continue;
      if (!prev || mutuallyExclusive(code.slice(prev.end, at))) prev = tag;
      else push("one-large-button", lineOf(code, at));
    }
  }

  return out;
}

/** Hard hits [rule, line, text] that read a whole JSX tag (TAG_HARD). */
export function tagHardHits(src) {
  const rows = src.split(/\r?\n/).map((r) => (isComment(r) ? "" : r));
  const code = rows.join("\n");
  const out = [];
  for (const m of code.matchAll(/<CardActions\b/g)) {
    const tag = tagFrom(code, m.index).text;
    if (!hasOwnAttr(tag, "label") && !/\s\{\s*\.\.\./.test(tag)) {
      const line = lineOf(code, m.index);
      out.push(["card-hover-actions-touch", line, rows[line - 1].trim().slice(0, 140)]);
    }
  }
  return out;
}

const DEFAULT_CONFIG = { scan: ["app", "components"], baseline: "semi-lint-baseline.json", skip: {}, only: {}, disable: [] };

export function loadConfig(cwd = process.cwd()) {
  const p = join(cwd, "semi-lint.json");
  const user = existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
  return { ...DEFAULT_CONFIG, ...user, _found: existsSync(p) };
}

/** Mistakes in semi-lint.json that would silently skip a rule: a reason object on another rule, an empty reason. */
export function configErrors(cfg) {
  const errors = [];
  for (const [id, v] of Object.entries(cfg.skip || {})) {
    if (Array.isArray(v)) continue;
    if (!v || typeof v !== "object") errors.push(`skip.${id}: an array of path prefixes, or { "path": "reason" }`);
    else if (!CONTENT_RULES.includes(id)) errors.push(`skip.${id}: a reason per path is only for ${CONTENT_RULES.join(", ")}; use an array`);
    else for (const [path, reason] of Object.entries(v)) if (typeof reason !== "string" || !reason.trim()) errors.push(`skip.${id}."${path}": give the reason (illustration: …, data colours: …)`);
  }
  return errors;
}

/** Files skipped with a reason (illustration / data colours): [{ rule, path, reason }], for the audit. */
export function skipReasons(cfg) {
  return Object.entries(cfg.skip || {}).flatMap(([rule, v]) =>
    v && !Array.isArray(v) && typeof v === "object" ? Object.entries(v).map(([path, reason]) => ({ rule, path, reason: String(reason) })) : [],
  );
}

/** Path prefixes a rule skips, from either form of `skip`. */
const skipPaths = (v) => (!v ? [] : Array.isArray(v) ? v : Object.keys(v));
/** Whether semi-lint.json skips `rule` for the file `name` (relative to the app, posix). */
export const isSkipped = (cfg, rule, name) => skipPaths(cfg.skip?.[rule]).some((s) => name.startsWith(s));

const toPosix = (p) => p.split(sep).join("/");
const SOURCE_RX = /\.(?:tsx?|jsx?|mjs|css)$/;

function walk(dir, out) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (SOURCE_RX.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

export function filesToScan(cfg, cwd, only) {
  const roots = cfg.scan.map((d) => resolve(cwd, d));
  const ignored = (cfg.ignore || []).map((d) => resolve(cwd, d));
  const kept = (p) => !ignored.some((i) => p === i || p.startsWith(i + sep));
  if (only) {
    return only
      .map((f) => resolve(cwd, f))
      .filter((p) => SOURCE_RX.test(p) && !p.endsWith(".d.ts") && existsSync(p) && roots.some((r) => p === r || p.startsWith(r + sep)) && kept(p));
  }
  return roots.flatMap((r) => walk(r, [])).filter(kept).sort();
}

const isComment = (line) => /^\s*(\/\/|\*|\/\*)/.test(line);

// ---- Shell structure (issues #23, #24) ----
const RENDERS_SHELL = /<AppShell\b/;
const routeFile = (p, kind) => new RegExp(`(?:^|[\\\\/])${kind}\\.(?:tsx|jsx|ts|js)$`).test(p);
const lineAt = (src, index) => src.slice(0, index).split("\n").length;
const IMPORT_RX = /^\s*import\s[^;]*?\bfrom\s*["']([^"']+)["']/gm;
const EXTS = [".tsx", ".ts", ".jsx", ".js"];

/** The local file an import specifier points at (relative or the "@/" alias at the app root or src/), or null. */
function resolveImport(spec, from, cwd) {
  const bases = spec.startsWith(".") ? [resolve(dirname(from), spec)] : spec.startsWith("@/") ? [resolve(cwd, spec.slice(2)), resolve(cwd, "src", spec.slice(2))] : [];
  for (const b of bases) {
    for (const c of [b, ...EXTS.map((e) => b + e), ...EXTS.map((e) => join(b, "index" + e))]) {
      if (existsSync(c) && statSync(c).isFile()) return c;
    }
  }
  return null;
}

/** Ratchet hits [rule, line] of the shell-structure rules for one source file. */
export function shellHits(p, src, cwd) {
  const out = [];
  const shell = RENDERS_SHELL.test(src);
  // app-shell-in-page: a page renders AppShell itself, or imports a (non-layout) module that does.
  if (routeFile(p, "page")) {
    if (shell) out.push(["app-shell-in-page", lineAt(src, src.search(RENDERS_SHELL))]);
    else {
      for (const m of src.matchAll(IMPORT_RX)) {
        const target = resolveImport(m[1], p, cwd);
        if (target && !routeFile(target, "layout") && RENDERS_SHELL.test(readFileSync(target, "utf8"))) out.push(["app-shell-in-page", lineAt(src, m.index + m[0].search(/\S/))]);
      }
    }
  }
  if (shell) {
    // shell-gate: an early return of a page-sized placeholder in the file that renders AppShell.
    for (const m of src.matchAll(/\breturn\s*\(?\s*<(PageSkeleton|Skeleton\w*|Loading)\b/g)) out.push(["shell-gate", lineAt(src, m.index)]);
    // shell-nav-href: AppShell onSelect that routes (inline arrow, or a named handler in the same file).
    for (const m of src.matchAll(/<AppShell\b[^>]*?\bonSelect=\{/g)) {
      const at = m.index + m[0].length;
      const body = src.slice(at, at + 400);
      const named = /^\s*(\w+)\s*\}/.exec(body);
      const routes = named
        ? new RegExp(`(?:function\\s+${named[1]}\\b|\\b${named[1]}\\s*=)[\\s\\S]{0,400}?\\brouter\\.(?:push|replace)\\(`).test(src)
        : /^[^}]*\brouter\.(?:push|replace)\(/.test(body);
      if (routes) out.push(["shell-nav-href", lineAt(src, src.indexOf("onSelect=", m.index))]);
    }
  }
  // boot-loader-place: BootLoader in a page / loading file, or inside <AppShell>…</AppShell>.
  const inRoute = routeFile(p, "page") || routeFile(p, "loading");
  for (const m of src.matchAll(/<BootLoader\b/g)) {
    const before = src.slice(0, m.index);
    const open = before.lastIndexOf("<AppShell");
    const insideShell = open >= 0 && !before.slice(open).includes("</AppShell>") && src.indexOf("</AppShell>", m.index) >= 0;
    if (inRoute || insideShell) out.push(["boot-loader-place", lineAt(src, m.index)]);
  }
  return out;
}

// ---- Install as an app: a manifest beside AppShell ----
const MANIFEST_FILES = ["app/manifest.ts", "app/manifest.tsx", "app/manifest.js", "app/manifest.json", "public/manifest.json", "public/manifest.webmanifest", "public/site.webmanifest"];
const MANIFEST_USE = /\bappManifest\s*\(|\brel\s*=\s*["']manifest["']|\bmanifest\s*:\s*["'`/]/;
/** Whether the app declares a web app manifest: a Next file convention or a public file, or the root layout / a scanned file linking one. */
function hasManifest(cwd, sources) {
  for (const base of ["", "src/"]) {
    if (MANIFEST_FILES.some((f) => existsSync(join(cwd, base + f)))) return true;
    for (const l of ["app/layout.tsx", "app/layout.jsx", "app/layout.ts", "app/layout.js"]) {
      const f = join(cwd, base + l);
      if (existsSync(f) && MANIFEST_USE.test(readFileSync(f, "utf8"))) return true;
    }
  }
  return sources.some((src) => MANIFEST_USE.test(src));
}

export function scan(paths, cfg, cwd) {
  const disabled = new Set(cfg.disable || []);
  const skip = cfg.skip || {};
  const onlyMap = cfg.only || {};
  const hard = [];
  const counts = Object.fromEntries(RATCHET.map(([id]) => [id, {}]));
  const lines = Object.fromEntries(RATCHET.map(([id]) => [id, {}])); // rule → file → first hit lines (for messages)
  const warnings = []; // form-kit warnings { file, line, rule, message }: print only
  const hits = []; // every ratchet hit { file, line, rule, token? } (the audit lists them all)
  const skipped = (id, name) => disabled.has(id) || skipPaths(skip[id]).some((s) => name.startsWith(s));
  let rows = []; // the file being scanned: a hit with a recorded exception on its line is not one, at any tier
  const add = (id, name, line, token) => {
    if (isAllowedByComment(rows, line, id)) return;
    hits.push({ file: name, line, rule: id, ...(token ? { token } : {}) });
    counts[id][name] = (counts[id][name] || 0) + 1;
    (lines[id][name] ||= []).length < 5 && lines[id][name].push(line);
  };
  const sources = []; // the scanned source files (no-manifest looks for a manifest link in them)
  let shellAt = null; // where AppShell is rendered: a layout when there is one
  const badTextSize = textSizeConfigHit(cfg);
  if (badTextSize && !disabled.has("text-size")) warnings.push({ file: "semi-lint.json", line: 1, rule: "text-size", message: badTextSize });
  for (const p of paths) {
    const name = toPosix(relative(cwd, p));
    const src = readFileSync(p, "utf8");
    rows = src.split(/\r?\n/);
    const css = p.endsWith(".css");
    for (const f of analyse(src, { css })) if (!skipped(f.rule, name)) add(f.rule, name, f.line, f.token);
    if (css && cfg.brand && !skipped(BRAND_OVERRIDE[0], name)) {
      rows.forEach((raw, i) => {
        if (BRAND_OVERRIDE[1].test(raw) && !isAllowedByComment(rows, i + 1, BRAND_OVERRIDE[0])) hard.push({ file: name, line: i + 1, rule: BRAND_OVERRIDE[0], message: BRAND_OVERRIDE[2], text: raw.trim().slice(0, 140) });
      });
    }
    if (css && !skipped("css-raw-value", name)) {
      rows.forEach((raw, i) => {
        if (!raw.trim() || isComment(raw) || /^\s*@import\b/.test(raw)) return;
        if (CSS_RAW.test(raw.replace(/\/\*.*?\*\//g, ""))) add("css-raw-value", name, i + 1);
      });
    }
    if (css) {
      for (const [id, line, detail] of warnHits(src, { css: true }))
        if (!skipped(id, name) && !isAllowedByComment(rows, line, id) && !(id === "own-blur" && isSemiRoot(cwd))) warnings.push({ file: name, line, rule: id, message: detail || WARN.find(([w]) => w === id)[1] });
      continue;
    }
    if (!skipped("decorative-icon-tones", name)) {
      const tones = [...src.matchAll(/\biconTone=["'{]+(\w+)/g)];
      if (new Set(tones.map((m) => m[1])).size >= DECORATIVE_TONES) add("decorative-icon-tones", name, src.slice(0, tones[0].index).split("\n").length);
    }
    for (const [id, line] of shellHits(p, src, cwd)) if (!skipped(id, name)) add(id, name, line);
    sources.push(src);
    const shellRow = rows.findIndex((r) => !isComment(r) && RENDERS_SHELL.test(r));
    if (shellRow >= 0 && (!shellAt || (routeFile(p, "layout") && !routeFile(shellAt.path, "layout")))) shellAt = { path: p, name, line: shellRow + 1, rows };
    for (const [id, line, detail] of warnHits(src))
      if (!skipped(id, name) && !isAllowedByComment(rows, line, id) && !(id === "control-size-mixed" && controlSizeOf(cfg) === "small") && !(id === "gradient-form" && isSemiScrollEdge(name, rows, line - 1, cwd)) && !(id === "own-blur" && isSemiRoot(cwd))) warnings.push({ file: name, line, rule: id, message: detail || WARN.find(([w]) => w === id)[1] });
    for (const [id, line, detail] of textSizeHits(src, cfg, name))
      if (!skipped(id, name) && !isAllowedByComment(rows, line, id)) warnings.push({ file: name, line, rule: id, message: detail || WARN.find(([w]) => w === id)[1] });
    for (const [id, line, text] of tagHardHits(src)) if (!skipped(id, name) && !isAllowedByComment(rows, line, id)) hard.push({ file: name, line, rule: id, message: TAG_HARD.find(([h]) => h === id)[1], text });
    rows.forEach((raw, i) => {
      if (!raw.trim() || isComment(raw)) return;
      for (const [id, rx, msg] of HARD) {
        if (skipped(id, name)) continue;
        if (OPT_IN.has(id) && !(onlyMap[id] || []).some((s) => name.startsWith(s))) continue;
        if (!OPT_IN.has(id) && onlyMap[id] && !onlyMap[id].some((s) => name.startsWith(s))) continue;
        if (rx.test(raw) && !isSemiOwn(name, id, raw, cwd) && !isAllowedByComment(rows, i + 1, id)) hard.push({ file: name, line: i + 1, rule: id, message: msg, text: raw.trim().slice(0, 140) });
      }
      for (const [id, rx] of RATCHET) {
        if (!rx || skipped(id, name)) continue;
        if (ALLOWED_IN[id]?.(rows, i)) continue;
        rx.lastIndex = 0;
        const c = (raw.match(rx) || []).length;
        for (let k = 0; k < c; k++) add(id, name, i + 1);
      }
    });
  }
  // no-manifest: an app that renders AppShell is installable, so it needs a manifest (Semi's own repo is a docs site, not a product)
  if (shellAt && !skipped("no-manifest", shellAt.name) && !isAllowedByComment(shellAt.rows, shellAt.line, "no-manifest") && !isSemiRoot(cwd) && !hasManifest(cwd, sources))
    warnings.push({ file: shellAt.name, line: shellAt.line, rule: "no-manifest", message: WARN.find(([w]) => w === "no-manifest")[1] });
  return { hard, counts, lines, hits, warnings };
}

function sortedCounts(counts) {
  const out = {};
  for (const id of Object.keys(counts).sort()) {
    out[id] = {};
    for (const f of Object.keys(counts[id]).sort()) out[id][f] = counts[id][f];
  }
  return out;
}

/**
 * --ci: what the baseline and the skips added against the base branch (SEMI_LINT_BASE, default origin/main). Both may
 * only shrink, except in a change that upgrades @semi/ui (new rules land as debt with /semi-sync). [] when git or the
 * base is not there (a first commit, a shallow clone without the base).
 */
export function configGrowth(cwd, cfg, baseline) {
  const git = (args) => spawnSync("git", args, { cwd, encoding: "utf8" });
  const ref = process.env.SEMI_LINT_BASE || "origin/main";
  if (git(["rev-parse", "--verify", "--quiet", ref]).status !== 0) return [];
  const prefix = git(["rev-parse", "--show-prefix"]).stdout.trim();
  const atBase = (file) => {
    const r = git(["show", `${ref}:${prefix}${file}`]);
    return r.status === 0 ? r.stdout : null;
  };
  const semiSpec = (txt) => {
    try {
      const p = JSON.parse(txt);
      return p.dependencies?.["@semi/ui"] ?? p.devDependencies?.["@semi/ui"] ?? null;
    } catch {
      return null;
    }
  };
  const pkgNow = existsSync(join(cwd, "package.json")) ? readFileSync(join(cwd, "package.json"), "utf8") : "{}";
  const pkgBase = atBase("package.json");
  if (pkgBase && semiSpec(pkgBase) !== semiSpec(pkgNow)) return []; // a Semi upgrade: new rules may add debt
  const out = [];
  const baseTxt = atBase(cfg.baseline);
  if (baseTxt) {
    const was = JSON.parse(baseTxt);
    for (const [id, perFile] of Object.entries(baseline))
      for (const [file, c] of Object.entries(perFile)) if (c > (was[id]?.[file] ?? 0)) out.push(`${cfg.baseline}: ${id} in ${file} grew ${was[id]?.[file] ?? 0} → ${c} (fix the code; the baseline only shrinks)`);
  }
  const cfgTxt = atBase("semi-lint.json");
  if (cfgTxt) {
    const was = JSON.parse(cfgTxt);
    const paths = (v) => (!v ? [] : Array.isArray(v) ? v : Object.keys(v));
    const warn = new Set(WARN.map(([id]) => id)); // warning tier: turning one off is not growth
    for (const [id, v] of Object.entries(cfg.skip || {}))
      for (const p of warn.has(id) ? [] : paths(v)) if (!paths(was.skip?.[id]).includes(p)) out.push(`semi-lint.json: new skip ${id} → ${p} (needs the user's OK; put the reason in the pull request)`);
    for (const id of cfg.disable || []) if (!warn.has(id) && !(was.disable || []).includes(id)) out.push(`semi-lint.json: rule ${id} newly disabled (needs the user's OK)`);
  }
  return out;
}

function main(argv) {
  const args = { files: null, update: false, acceptNew: false, ci: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--files") {
      args.files = [];
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) args.files.push(argv[++i]);
    } else if (a === "--update-baseline") args.update = true;
    else if (a === "--accept-new") args.acceptNew = true;
    else if (a === "--ci") args.ci = true;
    else if (a === "--json") args.json = true;
    else if (a === "-h" || a === "--help") {
      console.log(
        "usage: semi-lint [--files f1 f2 …] [--update-baseline [--accept-new]] [--ci] [--json]\n" +
          "  --update-baseline  lower the baseline to what is left (it never grows)\n" +
          "  --accept-new       with --update-baseline: also record new hits (after a Semi upgrade, or with the user's OK)\n" +
          "  --ci               also fail when the baseline or a skip grew against the base branch (SEMI_LINT_BASE, default origin/main)",
      );
      return 0;
    } else {
      console.error(`semi-lint: unknown argument ${a}`);
      return 2;
    }
  }
  const cwd = process.cwd();
  const cfg = loadConfig(cwd);
  const errors = configErrors(cfg);
  if (errors.length) {
    console.error(`semi-lint.json:\n${errors.map((e) => `  ${e}`).join("\n")}`);
    return 2;
  }
  const paths = filesToScan(cfg, cwd, args.files);
  const { hard, counts, lines, warnings } = scan(paths, cfg, cwd);
  const baselinePath = resolve(cwd, cfg.baseline);

  if (args.update) {
    if (args.files) {
      console.error("--update-baseline scans everything; drop --files");
      return 1;
    }
    // The baseline only shrinks: a hit it did not know is fixed, not recorded. A new rule after a Semi upgrade, or debt
    // the user accepted, needs --accept-new; the first baseline (adopting Semi) records everything.
    const old = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : null;
    let next = counts;
    let refused = 0;
    if (old && !args.acceptNew) {
      next = {};
      for (const [id, perFile] of Object.entries(counts)) {
        next[id] = {};
        for (const [file, c] of Object.entries(perFile)) {
          const keep = Math.min(c, old[id]?.[file] ?? 0);
          if (keep) next[id][file] = keep;
          refused += c - keep;
        }
      }
    }
    writeFileSync(baselinePath, JSON.stringify(sortedCounts(next), null, 1) + "\n");
    const n = Object.values(next).reduce((s, v) => s + Object.values(v).reduce((a, b) => a + b, 0), 0);
    if (!args.json) console.log(`baseline written: ${n} ratchet hits`);
    if (refused && !args.json)
      console.log(`semi-lint: ${refused} new hit(s) not added to the baseline: fix them (or, after a Semi upgrade or with the user's OK, --update-baseline --accept-new)`);
  }

  const base = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
  const grownConfig = args.ci ? configGrowth(cwd, cfg, base) : [];
  if (args.ci && existsSync(join(cwd, "semi-upgrade.md"))) grownConfig.push("semi-upgrade.md: the @semi/ui upgrade is not finished: answer its lines, then npx semi upgrade --finish");
  const msgs = Object.fromEntries(RATCHET.map(([id, , m]) => [id, m]));
  const grown = [];
  for (const [id, perFile] of Object.entries(counts)) {
    for (const [file, c] of Object.entries(perFile).sort()) {
      const allowed = base[id]?.[file] ?? 0;
      if (c > allowed) grown.push({ file, rule: id, hits: c, baseline: allowed, lines: lines[id][file], message: msgs[id] });
    }
  }
  const total = Object.values(counts).reduce((s, v) => s + Object.values(v).reduce((a, b) => a + b, 0), 0);
  const known = Object.values(base).reduce((s, v) => s + Object.values(v).reduce((a, b) => a + b, 0), 0);

  if (args.json) {
    console.log(JSON.stringify({ files: paths.length, hard, grown, grownConfig, warnings, ratchet: sortedCounts(counts), ratchetTotal: total, baselineTotal: known }, null, 1));
    return hard.length || grown.length || grownConfig.length ? 1 : 0;
  }
  for (const g of grownConfig) console.log(`semi-lint --ci: ${g}`);
  for (const w of warnings) console.log(`${w.file}:${w.line}: warning [${w.rule}] ${w.message}`);
  for (const h of hard) console.log(`${h.file}:${h.line}: [${h.rule}] ${h.message}\n    ${h.text}`);
  for (const g of grown) console.log(`${g.file}: [${g.rule}] ${g.hits} hits (lines ${g.lines.join(", ")}${g.hits > g.lines.length ? ", …" : ""}), baseline ${g.baseline}: ${g.message}`);
  if (hard.length || grown.length || grownConfig.length) {
    console.log(
      `\nsemi-lint: ${hard.length} hard violation(s), ${grown.length} file(s) over the ratchet baseline ` +
        "(rules: node_modules/@semi/ui/docs/DESIGN_SYSTEM.md, Anti-patterns)",
    );
    return 1;
  }
  if (!args.files) {
    const hint = total < known ? " (run --update-baseline to lock in the fixes)" : "";
    const where = cfg._found ? "" : " [no semi-lint.json: default scan app/ components/]";
    const warned = warnings.length ? `, ${warnings.length} warning(s)` : "";
    console.log(`semi-lint: clean, ${paths.length} files (${total} known ratchet hits left${hint}${warned})${where}`);
  }
  return 0;
}

const isMain = process.argv[1] && resolve(process.argv[1]).replace(/\\/g, "/").match(/semi-lint(\.mjs)?$/);
if (isMain) process.exitCode = main(process.argv.slice(2));
