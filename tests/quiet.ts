import type { Page, Request } from "@playwright/test";

/**
 * Opens a page and waits until it is hydrated and has asked for nothing for `calm` ms. Use it instead of
 * `waitForLoadState("networkidle")` on a page with iframes: Playwright gives that signal only when every frame gave its own, and on a
 * loaded machine a `loading="lazy"` frame sometimes never does, so a page that finished long ago waited 30s and failed (the docs of
 * AppShell and ListReaderLayout; it kept v1.13.0 off the docs site). Here the requests are counted, and a page that stays busy is
 * named with what it still waits for. `hydrated: false`: a page without React.
 */
export async function gotoQuiet(page: Page, path: string, { calm = 500, timeout = 30_000, hydrated = true } = {}) {
  // Leave the page before first: a request it starts while the next one is on its way (a late prefetch) is cancelled by the
  // navigation, and Playwright tells neither that it finished nor that it failed.
  await page.goto("about:blank");
  const open = new Set<Request>();
  let last = 0;
  const start = (r: Request) => {
    open.add(r);
    last = Date.now();
  };
  const end = (r: Request) => {
    open.delete(r);
    last = Date.now();
  };
  page.on("request", start).on("requestfinished", end).on("requestfailed", end);
  try {
    await page.goto(path);
    if (hydrated) await page.waitForFunction(() => Object.keys(document.querySelector("main") ?? {}).some((k) => k.startsWith("__reactFiber$")), null, { timeout });
    last = Date.now(); // the quiet before the page is up does not count
    const limit = last + timeout;
    while (open.size > 0 || Date.now() - last < calm) {
      if (Date.now() > limit) throw new Error(`${path} still loads after ${timeout / 1000}s: ${[...open].map((r) => r.url()).join(", ") || "new requests keep coming"}`);
      await page.waitForTimeout(50);
    }
  } finally {
    page.off("request", start).off("requestfinished", end).off("requestfailed", end);
  }
}
