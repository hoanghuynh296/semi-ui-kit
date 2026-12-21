import { appManifest } from "@semi/ui";
import { BASE } from "../_lib/data";

// The shop installs as its own app: its scope is the shop's root under the site's base path (docs/components/app-install.md).
// Next reads `app/manifest.ts` at the site root only, and this site holds more than the shop, so the manifest is served from
// the shop's own route and linked by `appMetadata({ manifest })` in layout.tsx.
export const dynamic = "force-static";

export function GET() {
  const manifest = appManifest({
    name: "Gốm Mộc · Quản lý cửa hàng",
    shortName: "Gốm Mộc",
    description: "Đơn hàng, thư khách và email của cửa hàng.",
    theme: "dark",
    lang: "vi",
    root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${BASE}`,
  });
  return new Response(JSON.stringify(manifest), { headers: { "content-type": "application/manifest+json" } });
}
