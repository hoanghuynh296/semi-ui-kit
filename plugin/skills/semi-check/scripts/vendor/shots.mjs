// `semi shots`: pictures of rendered pages, and two sets of pictures side by side. For the two moments when only a look can
// tell: the build next to the approved draft, and an app before and after a @semi/ui upgrade. Zero deps (Playwright of the app).
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { chromium, launchChromium } from "./density.mjs";

const HELP = `semi shots <url or name=url…> --out <dir> [--width 1440,820,375] [--theme light] [--state <storage.json>] [--full]
semi shots --compare <before> <after> [--out <dir>]

Takes one picture per page, width and theme: <dir>/<page>-<theme>-<width>.png. <page> is the address, or the name you give
(orders=http://localhost:3000/draft/orders), so a draft and its real page pair up. --state: a Playwright storageState file, for
pages behind a login. --compare puts the pictures of the same name of two folders (or two picture files) side by side with
what changed marked, writes one sheet per pair, and prints how much of each changed. It does not say what is right: open the
sheets and look. Exit 1: a page did not load, answered with an error or went to another address (a login), or nothing paired up. Uses the app's Playwright; PW_CHROMIUM=<path> picks the browser.`;

/** A file name for a page: its path and query ("/orders?tab=new" → "orders-tab-new"). */
export function pageName(url) {
  const u = new URL(url);
  const words = decodeURIComponent(u.pathname + u.search + u.hash).normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d");
  return words.replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "home";
}

/** "orders=http://…" → { name: "orders", url }; a bare address is named after itself. */
export function namedPage(arg) {
  const m = arg.match(/^([\w-]+)=(https?:\/\/.+)$/);
  return m ? { name: m[1], url: m[2] } : { name: pageName(arg), url: arg };
}

/** The pictures of two folders by name: [{ name, before, after }] (null where one side has none); two files are one pair. */
export function pairs(before, after) {
  const files = [before, after].filter((p) => statSync(p).isFile()).length;
  if (files === 1) throw new Error("compare two folders, or two picture files");
  if (files === 2) return [{ name: basename(after).replace(/\.\w+$/, ""), before, after }];
  const list = (dir) => new Map(readdirSync(dir).filter((f) => /\.(?:png|jpe?g|webp)$/i.test(f)).map((f) => [f.replace(/\.\w+$/, ""), join(dir, f)]));
  const [a, b] = [list(before), list(after)];
  return [...new Set([...a.keys(), ...b.keys()])].sort().map((name) => ({ name, before: a.get(name) ?? null, after: b.get(name) ?? null }));
}

const dataUrl = (p) => `data:image/${/\.png$/i.test(p) ? "png" : /\.webp$/i.test(p) ? "webp" : "jpeg"};base64,${readFileSync(p).toString("base64")}`;

/** In the page: draw before | after | after with the changed blocks marked; returns the share of 8px blocks that changed. */
async function drawSheet([before, after]) {
  const load = (src) =>
    new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = no;
      img.src = src;
    });
  const [a, b] = await Promise.all([load(before), load(after)]);
  const w = Math.max(a.width, b.width);
  const h = Math.max(a.height, b.height);
  const pixels = (img) => {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, w, h).data;
  };
  const [pa, pb] = [pixels(a), pixels(b)];
  const B = 8;
  const changed = [];
  for (let y = 0; y < h; y += B)
    for (let x = 0; x < w; x += B) {
      let n = 0;
      for (let j = y; j < Math.min(h, y + B); j++)
        for (let i = x; i < Math.min(w, x + B); i++) {
          const k = (j * w + i) * 4;
          if (Math.abs(pa[k] - pb[k]) + Math.abs(pa[k + 1] - pb[k + 1]) + Math.abs(pa[k + 2] - pb[k + 2]) + Math.abs(pa[k + 3] - pb[k + 3]) > 48) n++;
        }
      if (n > 2) changed.push([x, y]);
    }
  const gap = 24;
  const top = 40;
  const sheet = Object.assign(document.createElement("canvas"), { width: w * 3 + gap * 4, height: h + top + gap, id: "sheet" });
  const g = sheet.getContext("2d");
  g.fillStyle = "white";
  g.fillRect(0, 0, sheet.width, sheet.height);
  g.fillStyle = "black";
  g.font = "600 18px sans-serif";
  ["Before", "After", "What changed"].forEach((t, i) => g.fillText(t, gap + i * (w + gap), 27));
  g.drawImage(a, gap, top);
  g.drawImage(b, gap * 2 + w, top);
  g.globalAlpha = 0.35;
  g.drawImage(b, gap * 3 + w * 2, top);
  g.globalAlpha = 0.45;
  g.fillStyle = "red";
  for (const [x, y] of changed) g.fillRect(gap * 3 + w * 2 + x, top + y, B, B);
  document.body.replaceChildren(sheet);
  return changed.length / (Math.ceil(w / B) * Math.ceil(h / B));
}

export async function runShots(argv = process.argv.slice(2)) {
  const opt = (n) => {
    const i = argv.indexOf(`--${n}`);
    return i >= 0 ? argv[i + 1] : argv.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("=");
  };
  const valued = new Set(["--out", "--width", "--theme", "--state"]);
  const args = argv.filter((a, i) => !a.startsWith("--") && !valued.has(argv[i - 1]));
  const compare = argv.includes("--compare");
  if (argv.includes("--help")) return console.log(HELP), 0;
  if (!args.length || (compare ? args.length !== 2 : !opt("out"))) return console.error(HELP), 2;
  if (compare) for (const p of args) if (!existsSync(p)) return console.error(`semi shots: ${p} does not exist`), 2;
  const pw = await chromium();
  if (!pw) {
    console.error("semi shots needs Playwright in this app (npm i -D @playwright/test). Without it, take the pictures with your browser tool at the same widths and look at each pair.");
    return 2;
  }
  const browser = await launchChromium(pw);
  try {
    if (compare) {
      const [before, after] = args.map((p) => resolve(p));
      const out = resolve(opt("out") ?? join(statSync(after).isFile() ? join(after, "..") : after, "compare"));
      mkdirSync(out, { recursive: true });
      const rows = [];
      const page = await browser.newPage();
      let list;
      try {
        list = pairs(before, after);
      } catch (e) {
        return console.error(`semi shots --compare: ${e.message}`), 2;
      }
      for (const p of list) {
        if (!p.before || !p.after) {
          rows.push({ name: p.name, share: 2, text: `only in ${p.before ? args[0] : args[1]}` });
          continue;
        }
        await page.setContent("<body style='margin:0'></body>");
        const share = await page.evaluate(drawSheet, [dataUrl(p.before), dataUrl(p.after)]);
        const file = join(out, `${p.name}.png`);
        await page.locator("#sheet").screenshot({ path: file });
        rows.push({ name: p.name, share, text: `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}% changed  ${file}` });
      }
      for (const r of rows.sort((x, y) => y.share - x.share)) console.log(`${r.name}: ${r.text}`);
      if (!rows.some((r) => r.share <= 1)) return console.error("semi shots --compare: no picture has the same name in both. Take both sets with the same names, widths and themes."), 1;
      console.log("\nOpen the sheets, most changed first. Data and dates may differ; a moved, missing, hidden, wrapped or restyled part is a difference to fix or to show.");
      return 0;
    }
    const out = resolve(opt("out"));
    mkdirSync(out, { recursive: true });
    const state = opt("state");
    const wrong = [];
    for (const { name, url } of args.map(namedPage))
      for (const theme of (opt("theme") || "light").split(","))
        for (const width of (opt("width") || "1440,820,375").split(",").map(Number)) {
          const touch = width <= 820;
          const viewport = { width, height: width <= 480 ? 667 : width <= 820 ? 1180 : 900 };
          const page = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch, colorScheme: theme === "dark" ? "dark" : "light", ...(state ? { storageState: state } : {}) });
          await page.addInitScript((t) => {
            try {
              localStorage.setItem("semi-theme", t);
            } catch {}
          }, theme);
          let res;
          try {
            res = await page.goto(url, { waitUntil: "load" });
          } catch (e) {
            console.error(`${name} ${width}: ${url} did not load (${e.message.split("\n")[0]})`);
            wrong.push(name);
            await page.close();
            continue;
          }
          await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}); // a page with a live stream is never idle
          await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}" });
          const file = join(out, `${name}-${theme}-${width}.png`);
          await page.screenshot({ path: file, fullPage: argv.includes("--full") });
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          const moved = new URL(page.url()).pathname.replace(/\/$/, "") !== new URL(url).pathname.replace(/\/$/, "");
          if ((res && !res.ok()) || moved) wrong.push(name);
          const notes = [res && !res.ok() && `HTTP ${res.status()}`, page.url() !== new URL(url).href && `went to ${page.url()}`, wide > 0 && `scrolls sideways by ${wide}px`].filter(Boolean);
          console.log([file, ...notes].join("  "));
          await page.close();
        }
    if (wrong.length) return console.error(`\nNot the page you asked for: ${[...new Set(wrong)].join(", ")}. A picture of a login or an error page proves nothing: --state <storage.json> for pages behind a login.`), 1;
    return 0;
  } finally {
    await browser.close();
  }
}

const isMain = process.argv[1] && /shots(\.mjs)?$/.test(process.argv[1].replace(/\\/g, "/"));
if (isMain) process.exitCode = await runShots();
