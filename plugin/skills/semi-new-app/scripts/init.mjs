#!/usr/bin/env node
// /semi-new-app: scaffolds a NEW Semi app (Next.js + Tailwind 4 + @semi/ui + starter pages). An existing app is not
// touched: it adopts Semi with /semi-check (the foundation step there installs @semi/ui).
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { discoverFrontendApps } from "../../semi-check/scripts/audit.mjs";
import {
  detectPkgManager,
  installedSemiVersion,
  wireLintGate,
  resolveTargetSpec,
  runLocal,
  runTool,
  installPackage,
  nextFontCode,
  manifestSource,
  semiFonts,
  wireAgentsMd,
  wireGlobalsCss,
  wireNextConfig,
  wireBrand,
  wireSemiLintConfig,
  wireProductLook,
  supportedTextSize,
} from "./setup.mjs";

function parseArgs(argv) {
  const opts = {
    cwd: process.cwd(),
    staticExport: false,
    appName: "Semi App",
    nextVersion: "latest",
    tailwindVersion: "latest",
    brand: null,
    density: null,
    typeScale: null,
    textSize: null,
    kind: "app",
    theme: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--cwd" && argv[i + 1]) opts.cwd = resolve(argv[++i]);
    else if (a === "--static-export") opts.staticExport = true;
    else if (a === "--app-name" && argv[i + 1]) opts.appName = argv[++i];
    else if (a === "--next-version" && argv[i + 1]) opts.nextVersion = argv[++i];
    else if (a === "--tailwind-version" && argv[i + 1]) opts.tailwindVersion = argv[++i];
    else if (a === "--style" && argv[i + 1]) (++i, console.warn("--style: bỏ qua (từ 1.0 Semi chỉ có một diện mạo)"));
    else if (a === "--brand" && argv[i + 1]) opts.brand = argv[++i];
    else if (a === "--density" && argv[i + 1]) opts.density = argv[++i];
    else if (a === "--type-scale" && argv[i + 1]) opts.typeScale = argv[++i];
    else if (a === "--text-size" && argv[i + 1]) opts.textSize = argv[++i];
    else if (a === "--kind" && argv[i + 1]) opts.kind = argv[++i];
    else if (a === "--theme" && argv[i + 1]) opts.theme = argv[++i];
  }
  return opts;
}

/**
 * What kind of product it is: its usual density / type scale / text size, default theme and first screen. Text size: dense
 * (the product default, C-025) where people work on lists and forms; standard where they read and buy on a phone.
 */
const KINDS = {
  tool: { density: "compact", typeScale: null, textSize: "dense", theme: "system", frame: "shell" }, // used all day: dashboard, management
  app: { density: null, typeScale: null, textSize: "dense", theme: "system", frame: "shell" }, // an everyday app
  store: { density: "airy", typeScale: null, textSize: "standard", theme: "light", frame: "site" }, // a shop, consumer web
  landing: { density: "airy", typeScale: "contrast", textSize: "standard", theme: "light", frame: "site" }, // marketing, introduction
};
const THEMES = ["light", "dark", "system"];

/**
 * The layout and the first screen, from the brand (brief, sample, voice, logo) and the kind of product: a tool or app
 * opens in AppShell with its main figure and list; a store or landing page opens as a site with a top bar, a hero and
 * proof. The agent then builds the real screens from the brand book's Ứng dụng page.
 */
function writeNewProjectStarter(webDir, { appName, fontSet, guide = null, kind = "app", theme = "system", brandPkg = null }) {
  const fonts = nextFontCode(fontSet.fonts);
  const g = guide ?? {};
  const first = (x) => (Array.isArray(x) ? x[0] : x);
  const sample = g.brief?.sample ?? {};
  // A site's top bar shows the full logo; the app sidebar sits next to the product name, so it takes the square mark.
  const logoFile = g.logo?.fullDist && brandPkg ? `${brandPkg}/${g.logo.fullDist}` : null;
  const markFile = g.logo?.markDist && brandPkg ? `${brandPkg}/${g.logo.markDist}` : null;
  const initial = theme === "light" ? "light" : "dark"; // "system" is resolved by ThemeScript before paint
  // A product on AppShell is installed on home screens: its manifest, Apple meta tags and viewport (DESIGN_SYSTEM.md §2c).
  const installable = KINDS[kind].frame === "shell";
  writeFileSync(
    join(webDir, "app", "layout.tsx"),
    `import type { Metadata${installable ? ", Viewport" : ""} } from "next";
${fonts.importLine}
import { ${installable ? "appMetadata, appViewport, " : ""}ConfirmHost, TaskHost, ThemeProvider, ThemeScript, ToastHost } from "@semi/ui";
import "./globals.css";

// Fonts (${fontSet.name})
${fonts.decls}

export const metadata: Metadata = {
  title: ${JSON.stringify(appName)},
  description: ${JSON.stringify(g.brief?.product ?? g.brief?.tagline ?? appName)},${installable ? `
  ...appMetadata({ name: ${JSON.stringify(appName)} }),` : ""}
};${installable ? `

// viewport-fit=cover: AppShell pads the safe areas itself when the app is installed
export const viewport: Viewport = appViewport();` : ""}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="${initial}" className={\`${initial} ${fonts.classNames}\`} suppressHydrationWarning>
      <head>
        <ThemeScript defaultTheme="${theme}" />
      </head>
      <body className="bg-app text-body font-sans antialiased min-h-screen">
        <ThemeProvider defaultTheme="${theme}">
          {children}
          <ConfirmHost />
          <ToastHost />
          <TaskHost />
        </ThemeProvider>
      </body>
    </html>
  );
}
`,
  );

  if (installable) {
    // the brand's SVG mark is the app icon where iOS reads it; Android needs PNGs (said in manifest.ts)
    const markPath = g.logo?.markDist && brandPkg ? join(webDir, "node_modules", ...brandPkg.split("/"), g.logo.markDist) : null;
    const hasIcon = Boolean(markPath && /\.svg$/i.test(markPath) && existsSync(markPath));
    if (hasIcon) {
      mkdirSync(join(webDir, "public"), { recursive: true });
      copyFileSync(markPath, join(webDir, "public", "icon.svg"));
    }
    writeFileSync(join(webDir, "app", "manifest.ts"), manifestSource({ appName, theme: initial, icon: hasIcon ? "/icon.svg" : null }));
  }

  const copy = {
    title: g.brief?.tagline ?? `Chào mừng đến với ${appName}`,
    lead: g.brief?.product ?? "Trang đầu tiên của sản phẩm. Thay nó bằng màn hình chính khi đã rõ người dùng đến đây để làm gì.",
    action: first(g.voice?.examples?.button) ?? "Bắt đầu",
    list: sample.list ?? "Danh sách",
    items: sample.items ?? [],
    metric: sample.metric ?? null,
    proof: sample.proof ?? sample.metric ?? null,
    empty: g.voice?.examples?.empty ?? "Chưa có gì ở đây. Bắt đầu bằng việc chính của sản phẩm.",
  };
  const J = JSON.stringify;
  const shell = KINDS[kind].frame === "shell";
  const logoSrc = shell ? markFile : logoFile;
  const logoImport = logoSrc ? `import Image from "next/image";\nimport logo from ${J(logoSrc)};\n` : "";
  const logoEl = logoSrc ? (shell ? `<Image src={logo} alt="" unoptimized className="h-6 w-6" />` : `<Image src={logo} alt=${J(appName)} unoptimized className="h-6 w-auto" />`) : null;
  const header = `// Starter screen from the brand kit (brief, sample, voice): replace it with the product's main screen; the brand
// book's Ứng dụng page shows the brand on real screens. One main block per screen (DESIGN_SYSTEM.md §19).`;

  let page;
  if (shell) {
    const main = copy.metric
      ? `      <div className="grid gap-3 @2xl:grid-cols-[2fr_3fr] items-start">
        {/* featured spans two grid columns: the wrapper keeps it in its own column */}
        <div>
          <KpiCard featured label={${J(copy.metric.label)}} value={${J(copy.metric.value)}}${copy.metric.sub ? ` sub={${J(copy.metric.sub)}}` : ""} />
        </div>
        ${copy.items.length ? `<Card className="divide-y divide-divider">
          {${J(copy.items)}.map((item) => (
            <div key={item} className="px-4 py-3 text-ui text-strong truncate">
              {item}
            </div>
          ))}
        </Card>` : `<EmptyState title=${J(copy.list)} description={${J(copy.empty)}} />`}
      </div>`
      : `      <Card padding="panel" className="space-y-2 @2xl:max-w-2xl">
        <h2 className="text-section text-strong">{${J(copy.title)}}</h2>
        <p className="text-lead text-body">{${J(copy.lead)}}</p>
      </Card>
      <EmptyState title=${J(copy.list)} description={${J(copy.empty)}} />`;
    // The shell lives in the route-group layout (stays mounted while people navigate); pages render only content
    // (DESIGN_SYSTEM.md "Shell lifecycle", semi-lint app-shell-in-page / shell-nav-href). Loading inside the shell is
    // loading.tsx; a session check, when the product gets one, goes in this layout (BootLoader, §13b).
    const group = join(webDir, "app", "(app)");
    rmSync(join(webDir, "app", "page.tsx"), { force: true }); // create-next-app's page would also claim "/"
    mkdirSync(join(group, "list"), { recursive: true });
    mkdirSync(join(group, "settings"), { recursive: true });
    writeFileSync(
      join(group, "layout.tsx"),
      `"use client";

import { usePathname } from "next/navigation";
${logoImport}import { AppShell, type ShellNavSection } from "@semi/ui";

const SECTIONS: ShellNavSection[] = [
  { label: "Ứng dụng", items: [{ id: "home", label: "Tổng quan", shortLabel: "Trang chủ", icon: "grid", href: "/" }, { id: "list", label: ${J(copy.list)}, icon: "box", href: "/list" }] },
  { label: "Hệ thống", items: [{ id: "settings", label: "Cài đặt", icon: "settings", href: "/settings" }] },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active = SECTIONS.flatMap((s) => s.items).find((i) => i.href !== "/" && path.startsWith(i.href ?? ""))?.id ?? "home";
  return (
    <AppShell
      productName={${J(appName)}}
      ${logoEl ? `logo={${logoEl}}` : `logoIcon="layers"`}
      sections={SECTIONS}
      activeId={active}
      // Who is signed in: the route header's avatar menu (with the theme). Replace with the real session.
      header={{ account: { name: "Quản trị viên" } }}
    >
      {children}
    </AppShell>
  );
}
`,
    );
    writeFileSync(
      join(group, "loading.tsx"),
      `import { PageSkeleton } from "@semi/ui";

// Shown inside the shell while a page loads: the menu stays, only the content pulses (§13b).
export default function Loading() {
  return <PageSkeleton />;
}
`,
    );
    writeFileSync(
      join(group, "list", "page.tsx"),
      `import { EmptyState, PageTitle } from "@semi/ui";

export default function ListPage() {
  return (
    <>
      <PageTitle title={${J(copy.list)}} />
      <EmptyState title=${J(copy.list)} description={${J(copy.empty)}} />
    </>
  );
}
`,
    );
    writeFileSync(
      join(group, "settings", "page.tsx"),
      `import { PageTitle } from "@semi/ui";

export default function SettingsPage() {
  return <PageTitle title="Cài đặt" />;
}
`,
    );
    // A work page (DESIGN_SYSTEM.md §4a): the page's one main action (the brand fill, §0) on the title row.
    const titleRow = `<PageTitle title={${J(appName)}} actions={<Button variant="primary">{${J(copy.action)}}</Button>} />`;
    const used = ["Button", "Card", "EmptyState", "KpiCard"].filter((n) => main.includes(`<${n}`) || titleRow.includes(`<${n}`));
    writeFileSync(
      join(group, "page.tsx"),
      `import { ${[...used, "PageTitle"].join(", ")} } from "@semi/ui";

${header}
export default function HomePage() {
  return (
    <>
      ${titleRow}
      <div className="@container space-y-5">
${main}
      </div>
    </>
  );
}
`,
    );
    return;
  } else {
    const items = copy.items.length
      ? `
        <section className="space-y-4">
          <h2 className="font-display text-section text-strong">{${J(copy.list)}}</h2>
          <div className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3">
            {${J(copy.items)}.map((item) => (
              <Card key={item} interactive className="p-4 flex items-center gap-3">
                <span className="text-lead font-medium text-strong min-w-0 truncate">{item}</span>
                <span className="ml-auto text-ui text-strong font-medium shrink-0">Xem</span>
              </Card>
            ))}
          </div>
        </section>`
      : "";
    const proof = copy.proof
      ? `
          <div className="rounded-panel bg-card p-6 @3xl:p-8 flex flex-col justify-center gap-2 min-h-48">
            <div className="font-figure font-normal text-tab-xl tabular-nums leading-none text-strong">{${J(copy.proof.value)}}</div>
            <div className="text-lead text-body">{${J(copy.proof.label)}}</div>
          </div>`
      : "";
    page = `${logoImport}import { Button, Card, ThemeToggle } from "@semi/ui";

${header}
export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-canvas">
        <div className="px-4 sm:px-8 h-14 flex items-center gap-3">
          ${logoEl ?? `<span className="font-display font-title text-lead text-strong">{${J(appName)}}</span>`}
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline">{${J(copy.action)}}</Button>
          </div>
        </div>
      </header>
      <main className="@container px-4 sm:px-8 py-10 space-y-12">
        <section className={\`grid gap-8 items-center ${copy.proof ? "@3xl:grid-cols-[3fr_2fr]" : ""}\`}>
          <div className="space-y-4">
            <h1 className="font-display text-hero font-normal text-strong">{${J(copy.title)}}</h1>
            <p className="text-lead text-body max-w-xl">{${J(copy.lead)}}</p>
            <Button variant="primary">{${J(copy.action)}}</Button>
          </div>${proof}
        </section>${items}
      </main>
    </div>
  );
}
`;
  }
  writeFileSync(join(webDir, "app", "page.tsx"), page);
}

const opts = parseArgs(process.argv.slice(2));
mkdirSync(opts.cwd, { recursive: true });

const discovered = discoverFrontendApps(opts.cwd);
if (discovered.length) {
  // Existing code: /semi-new-app only scaffolds new apps, so nothing here changes it.
  const apps = discovered.map((dir) => {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    return { dir: relative(opts.cwd, dir) || ".", next: deps.next || null, tailwindcss: deps.tailwindcss || null, semiUi: deps["@semi/ui"] || null };
  });
  console.log(JSON.stringify({ existing: true, apps, next: "/semi-check" }, null, 2));
  process.exit(10);
}
const webDir = opts.cwd;
if (!KINDS[opts.kind]) {
  console.error(`--kind ${opts.kind}: chọn ${Object.keys(KINDS).join(", ")}`);
  process.exit(2);
}
if (opts.theme && !THEMES.includes(opts.theme)) {
  console.error(`--theme ${opts.theme}: chọn ${THEMES.join(", ")}`);
  process.exit(2);
}
if (opts.textSize && !["dense", "standard", "legacy", "none"].includes(opts.textSize)) {
  console.error(`--text-size ${opts.textSize}: chọn dense, standard, legacy (= none: cỡ 1.4.0)`);
  process.exit(2);
}
// The kind of product sets the usual density, type scale, text size and theme; explicit flags win.
opts.density ??= KINDS[opts.kind].density;
opts.typeScale ??= KINDS[opts.kind].typeScale;
opts.textSize ??= KINDS[opts.kind].textSize;
opts.theme ??= KINDS[opts.kind].theme;
const cnaTag = opts.nextVersion && opts.nextVersion !== "keep" ? opts.nextVersion : "latest";
console.log(`Scaffolding new Next.js (${cnaTag}) + Tailwind project in ${webDir}...`);
const create = runTool(
  "npx",
  ["--yes", `create-next-app@${cnaTag}`, ".", "--ts", "--tailwind", "--eslint", "--app", "--no-src-dir", "--import-alias", "@/*", "--use-npm", "--yes"],
  { cwd: webDir, stdio: "inherit" },
);
if (create.status !== 0) process.exit(create.status || 1);

// The brand kit first: its "semi" range decides which @semi/ui to install.
let brandPkg = null;
let brandKit = null;
if (opts.brand) {
  console.log(`Installing brand kit (${opts.brand})...`);
  const b = installPackage(webDir, opts.brand);
  const kitFile = b.ok ? join(webDir, "node_modules", ...b.name.split("/"), "dist", "brand.json") : null;
  if (!kitFile || !existsSync(kitFile)) {
    console.error(`${opts.brand}: không cài được hoặc không phải brand kit (thiếu dist/brand.json). Tạo brand kit bằng /semi-brand.`);
    process.exit(2);
  }
  brandPkg = b.name;
  brandKit = JSON.parse(readFileSync(kitFile, "utf8"));
}
const { spec } = resolveTargetSpec({ range: brandKit?.semi });

// @semi/ui + semi:lint script (+ a Tailwind version when asked; create-next-app installs the latest)
const pkgPath = join(webDir, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
(pkg.dependencies ||= {})["@semi/ui"] = spec;
(pkg.scripts ||= {})["semi:lint"] = "semi-lint";
if (opts.tailwindVersion && !["keep", "latest"].includes(opts.tailwindVersion)) {
  pkg.devDependencies ||= {};
  if (pkg.dependencies.tailwindcss) pkg.dependencies.tailwindcss = opts.tailwindVersion;
  else pkg.devDependencies.tailwindcss = opts.tailwindVersion;
  pkg.devDependencies["@tailwindcss/postcss"] = opts.tailwindVersion;
}
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
// semi-lint in `lint` and a CI workflow: the rules hold for every agent and every merge, not only in Claude Code.
for (const c of wireLintGate(webDir)) console.log(`  ${c}`);

const pm = detectPkgManager(webDir);
console.log(`Installing @semi/ui (${spec}) with ${pm}...`);
const inst = runTool(pm, pm === "npm" ? ["install", "--install-links"] : ["install"], { cwd: webDir });
if (inst.status !== 0) process.exit(inst.status || 1);
const installedVersion = installedSemiVersion(webDir);

wireNextConfig(webDir, opts.staticExport);
// create-next-app's sample CSS (body Arial, --font-sans, --background / --foreground) would override Semi's fonts and
// surfaces; a new app has nothing of its own in it yet, so it starts from Tailwind + the Semi block.
writeFileSync(join(webDir, "app", "globals.css"), `@import "tailwindcss";\n`);
wireGlobalsCss(webDir);
wireSemiLintConfig(webDir);
wireAgentsMd(opts.cwd, installedVersion, [webDir]);
if (brandPkg) {
  const wired = wireBrand(webDir, opts.cwd, brandPkg);
  console.log(wired.message);
  if (!wired.ok) process.exit(2);
}
// Fonts: the brand's when there is one, else those of Semi's one look.
writeNewProjectStarter(webDir, {
  appName: opts.appName,
  fontSet: brandKit ? { name: brandKit.name, fonts: brandKit.fonts } : { name: "Semi", fonts: semiFonts(webDir) ?? semiFonts() ?? [] },
  guide: brandKit?.guide,
  kind: opts.kind,
  theme: opts.theme,
  brandPkg,
});
const textSize = supportedTextSize(webDir, opts.textSize);
// dense is still written (not left to the 1.6.0 default): a brand kit may pin a 1.5.x @semi/ui, where nothing set is 1.4.0.
if (textSize === "none" && !["none", "legacy"].includes(opts.textSize))
  console.log(`@semi/ui v${installedVersion} chưa có cỡ chữ (data-text-size, từ 1.5.0): bỏ qua ${opts.textSize}`);
else if (textSize !== opts.textSize) console.log(`--text-size ${opts.textSize}: cỡ 1.4.0 trên @semi/ui v${installedVersion} = ${textSize === "legacy" ? 'data-text-size="legacy"' : "không đặt thuộc tính"}`);
opts.textSize = textSize;
if (opts.density || opts.typeScale || opts.textSize) {
  const look = wireProductLook(webDir, { density: opts.density, typeScale: opts.typeScale, textSize: opts.textSize });
  console.log(look.message);
  if (!look.ok) process.exit(2);
}

console.log("\nRunning verification (semi-lint + tsc + next build)...");
const failed = [
  runLocal(webDir, "semi-lint", []),
  runLocal(webDir, "tsc", ["--noEmit"]),
  runTool(pm, ["run", "build"], { cwd: webDir }),
].some((r) => r.status !== 0);
if (failed) process.exit(1);
console.log(`\nNew Semi app (@semi/ui v${installedVersion}${brandKit ? `, brand ${brandKit.name}` : ""}, ${opts.kind}, theme ${opts.theme}, text size ${opts.textSize}) created and verified in ${webDir}`);
