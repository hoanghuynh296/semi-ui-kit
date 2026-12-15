// Install as an app (src/appInstall.ts, DESIGN_SYSTEM.md §2c): the manifest, the Apple meta tags, the viewport, the scaffold file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { appManifest, appMetadata, appViewport } from "../../src/appInstall.ts";
import { manifestSource } from "../../plugin/skills/semi-new-app/scripts/setup.mjs";
import tokens from "../../tokens/tokens.json" with { type: "json" };

const panel = tokens.semantic["color-panel"];
const canvas = tokens.semantic["color-canvas"];

test("appManifest: standalone, the scope is the app root and so are start_url and id", () => {
  const m = appManifest({ name: "Acme Manager" });
  assert.equal(m.display, "standalone");
  assert.deepEqual([m.scope, m.start_url, m.id], ["/", "/", "/"]);
  assert.equal(m.short_name, "Acme Manager");
  // a base path moves the scope, the start URL and the default icons together; a missing slash is added
  const based = appManifest({ name: "Acme", root: "/semi-ui-kit", startPath: "inbox/" });
  assert.deepEqual([based.scope, based.start_url], ["/semi-ui-kit/", "/semi-ui-kit/inbox/"]);
  assert.ok(based.icons.every((i) => i.src.startsWith("/semi-ui-kit/icon")));
  assert.deepEqual(appManifest({ name: "A", root: "/" }).icons.map((i) => [i.src, i.sizes, i.purpose]), [
    ["/icon-192.png", "192x192", "any"],
    ["/icon-512.png", "512x512", "any"],
    ["/icon-maskable-512.png", "512x512", "maskable"],
  ]);
});

test("appManifest: the name comes from the brand kit, colours default to Semi's, the brand colour only on request", () => {
  const brand = { name: "3D Noobs", primary: { fill: "#00ae42" } };
  assert.equal(appManifest({ brand }).name, "3D Noobs");
  assert.equal(appManifest({ brand, name: "3D Noobs Manager", shortName: "Noobs" }).short_name, "Noobs");
  const dark = appManifest({ brand });
  assert.deepEqual([dark.theme_color, dark.background_color], [panel.dark, canvas.dark]);
  const light = appManifest({ name: "A", theme: "light" });
  assert.deepEqual([light.theme_color, light.background_color], [panel.light, canvas.light]);
  assert.equal(appManifest({ brand, themeColor: "brand" }).theme_color, "#00ae42");
  assert.equal(appManifest({ name: "A", themeColor: "brand" }).theme_color, panel.dark); // no brand: Semi's
  assert.equal(appManifest({ name: "A", backgroundColor: "#123456" }).background_color, "#123456");
  assert.throws(() => appManifest({}), /name/);
});

test("appMetadata and appViewport: the Apple tags, viewport-fit=cover and no zoom lock", () => {
  const md = appMetadata({ name: "Acme" });
  assert.deepEqual(md.appleWebApp, { capable: true, title: "Acme", statusBarStyle: "default" });
  assert.equal(md.other["apple-mobile-web-app-capable"], "yes"); // Next writes only mobile-web-app-capable for `capable`
  assert.equal(md.applicationName, "Acme");
  assert.equal(appMetadata({ name: "A", statusBarStyle: "black-translucent" }).appleWebApp.statusBarStyle, "black-translucent");
  const v = appViewport();
  assert.equal(v.viewportFit, "cover");
  assert.equal(v.width, "device-width");
  assert.ok(!("maximumScale" in v) && !("userScalable" in v) && !("themeColor" in v));
  assert.equal(appViewport({ themeColor: "#000000" }).themeColor, "#000000");
});

test("/semi-new-app writes app/manifest.ts: scope from the base path, the mark as the icon or a TODO", () => {
  const withIcon = manifestSource({ appName: 'Acme "Pro"', theme: "light", icon: "/icon.svg" });
  assert.match(withIcon, /name: "Acme \\"Pro\\""/);
  assert.match(withIcon, /theme: "light"/);
  assert.match(withIcon, /root: `\$\{base\}\/`/);
  assert.match(withIcon, /src: `\$\{base\}\/icon\.svg`, sizes: "any", type: "image\/svg\+xml"/);
  assert.match(manifestSource({ appName: "A" }), /icons: \[\], \/\/ TODO/);
  assert.match(manifestSource({ appName: "A", theme: "system" }), /theme: "dark"/);
});
