// gotoQuiet (tests/quiet.ts), on a small server of its own.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { gotoQuiet } from "./quiet";

let server: Server;
let base = "";
test.beforeAll(async () => {
  server = createServer((req, res) => {
    const html = (body: string, after = 0) => setTimeout(() => res.writeHead(200, { "content-type": "text/html" }).end(body), after);
    if (req.url === "/a") html("<main>A</main><script>let n = 0; setInterval(() => fetch('/never?' + n++), 60)</script>");
    else if (req.url === "/b") html("<main>B</main><script>setTimeout(() => fetch('/late'), 200)</script>", 400);
    else if (req.url === "/slow-hydration") html("<main>H</main><script>setTimeout(() => { document.querySelector('main')['__reactFiber$x'] = 1; fetch('/late'); }, 1200)</script>");
    else if (req.url === "/busy") html("<main>busy</main><script>fetch('/never?busy')</script>");
    else if (req.url === "/late") setTimeout(() => res.end("ok"), 300);
    // /never…: no answer
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test("gotoQuiet: what the page before still asks for does not count, what this page asks for late does", async ({ page }) => {
  await page.goto(`${base}/a`);
  let late = false;
  page.on("requestfinished", (r) => (late ||= r.url().endsWith("/late")));
  await gotoQuiet(page, `${base}/b`, { hydrated: false, timeout: 5000 });
  expect(late).toBe(true);
});

test("gotoQuiet: the quiet before React is up does not count", async ({ page }) => {
  let late = false;
  page.on("requestfinished", (r) => (late ||= r.url().endsWith("/late")));
  await gotoQuiet(page, `${base}/slow-hydration`);
  expect(late).toBe(true);
});

test("gotoQuiet: a page that stays busy is named with the request it waits for", async ({ page }) => {
  await expect(gotoQuiet(page, `${base}/busy`, { hydrated: false, timeout: 1000 })).rejects.toThrow(/\/busy still loads after 1s: .*\/never\?busy/);
});
