---
name: semi-new-app
description: Create a NEW product (web app) of a brand on the Semi Design System with zero manual terminal commands - asks which brand kit first, then scaffolds Next.js + Tailwind 4 + @semi/ui with the brand's colours, fonts and rules, in Semi's one look with a first screen for the kind of product (AppShell for a tool, a site for a store or landing page), providers, fonts, default theme, semi-lint, AGENTS.md + CLAUDE.md, and verifies it builds. Only for an empty folder; an existing app adopts Semi with /semi-check. Triggered by /semi-new-app.
---

# Create a new product (`/semi-new-app`)

The Semi commands, one per place:

| Where you are | Command |
|---|---|
| Brand repo (`brand.json`): create or change the brand | **`/semi-brand`** |
| Empty folder: a new product | **`/semi-new-app`** (with `--brand <kit>` for a product of a brand) |
| Existing app: check it against the brand and Semi, then fix | **`/semi-check`** |
| Existing app: the brand kit or Semi has a new release | **`/semi-sync`** |

Building screens needs no command (the `semi-ui` skill runs on its own); density, type scale and text size are asked in words.

The user should **never** have to run `npm install` or config commands: you run the script and only ask decisions.

## Workflow

1. **Check the folder.** If it (or a subfolder) already has a `package.json` with `next` or `react`, stop: this is an
   existing app, nothing is changed. Tell the user to run `/semi-check`. (`init.mjs` refuses such a
   folder too: it prints the apps it found and exits 10.)
2. **Ask the brand first** (`AskUserQuestion`): "Sản phẩm này thuộc thương hiệu nào?" with the brand kits the user named
   or has (a `github:owner/repo` or `file:../kit`), "Chưa có: tạo brand trước với `/semi-brand`" and "Dùng màu mặc
   định của Semi". With a kit pass `--brand <spec>`: its colours, fonts, logo and voice come from it (surfaces
   and text are Semi's neutrals, the same for every brand). Then ask the rest:
   - Next.js version: `(Recommended) latest`, or a version.
   - App title, and the export mode: Next.js server (default) or static export (`output: "export"`).
   - **What kind of product it is** (one question, `--kind`; it sets the first screen, density, type scale, text size
     and the default theme, which belong to the product, not the brand: one brand has a dense dashboard and a roomy store):
     "Công cụ dùng cả ngày (dashboard, quản lý)" → `--kind tool` (AppShell, compact, chữ dense, theme theo máy);
     "Ứng dụng thường (Recommended)" → `--kind app` (AppShell, regular, chữ dense, theme theo máy); "Web bán hàng / tiêu dùng" →
     `--kind store` (top bar + hero + the brand's sample items, airy, chữ standard, light); "Trang giới thiệu / marketing" →
     `--kind landing` (hero + proof figure, airy, contrast type scale, chữ standard, light).
   - **Text size**, only if the user cares: the kind's pick is recommended (`dense`: 15px content on touch, for lists and forms;
     `standard`: 17px content on touch, for reading and buying on a phone; both 15px on a desktop); `--text-size dense|standard|legacy`
     overrides. `legacy` (or `none`) keeps the v1.4.0 sizes: from @semi/ui 1.6.0, where nothing set is dense, it writes
     `data-text-size="legacy"`; on 1.5.x it writes nothing. `dense` is still written, not left to the default (a brand kit
     may pin a 1.5.x @semi/ui, where nothing set is the 1.4.0 sizes). A text size needs @semi/ui 1.5.0; with an older one
     the script skips it and says so.
   - **Default theme**, only if the user cares: the kind's pick is recommended; `--theme light|dark|system` overrides.
3. **Create:**
   ```bash
   node "<path-to-this-skill>/scripts/init.mjs" --cwd "<target-dir>" --app-name "<App Title>" --next-version "<latest|ver>" [--brand "<github:owner/repo | file:../kit>"] --kind tool|app|store|landing [--theme light|dark|system] [--density compact|regular|airy] [--type-scale even|contrast] [--text-size dense|standard|legacy] [--static-export]
   ```
   It runs `create-next-app` (TypeScript, Tailwind 4, App Router), installs `@semi/ui` from the latest tag of
   `github:hoanghuynh296/semi-ui-kit`, sets `transpilePackages`, wires `tokens.css` + `base.css` + `@source`
   into `app/globals.css`, writes `app/layout.tsx` (the brand's fonts, or Semi's Geist, `ThemeScript` / `ThemeProvider`
   with the default theme, `ToastHost`, `ConfirmHost`, `TaskHost`, metadata from the brief; for a tool / app also `appMetadata` + `appViewport`
   (Apple meta tags, `viewport-fit=cover`) and `app/manifest.ts` (`appManifest`: scope = the app root, the brand's mark as the icon when it is
   an SVG), so the product installs to a home screen with no browser bar) and a starter page for the kind
   (tool / app: `AppShell` in the route-group layout `app/(app)/layout.tsx` with the brand's logo, `href` items and the
   theme in the route header's account avatar menu (`header.account`: a sample account), a
   `loading.tsx` beside it, and `app/(app)/page.tsx` on the work layout: the title row with the page's one main action
   (the brand fill, `DESIGN_SYSTEM.md` §0), then its main figure as `KpiCard featured` and its sample items; store /
   landing: a top bar (an outline action), a hero (`text-hero`, 400) with the tagline, product line and the one brand
   button, the proof figure and the sample items),
   `semi-lint.json` (with `"density"` / `"typeScale"` when not the default, and `"textSize"`), `data-density` / `data-type-scale` /
   `data-text-size` on `<html>`, `AGENTS.md` (Semi rules) and `CLAUDE.md` (`@AGENTS.md`, so Claude
   Code reads them). With `--brand` it installs the kit
   first (its `"semi"` range picks the `@semi/ui` version), imports its `brand.css`, writes the brand's fonts and its
   rules block, and sets `"brand"` in `semi-lint.json`. Then it verifies `semi-lint` + `tsc` + `npm run build`.
   For a tool / app, tell the user what is left for installing: PNG icons in `public/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) and
   `app/apple-icon.png` (180 x 180), made from the brand's mark (`DESIGN_SYSTEM.md` §2c); the manifest says `TODO` where they go.
4. **Report** in a few lines: where the app is, the `@semi/ui` version, kind, theme, density, type scale and text size, and that the checks passed.
