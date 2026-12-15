import { appManifest } from "@semi/ui";
import { BASE } from "./_lib/data";

// The shop installs as its own app: the scope is the shop's root, under the docs site's base path (docs/components/app-install.md).
export const dynamic = "force-static";

export default function manifest() {
  return appManifest({
    name: "Gốm Mộc · Quản lý cửa hàng",
    shortName: "Gốm Mộc",
    description: "Đơn hàng, thư khách và email của cửa hàng.",
    theme: "dark",
    lang: "vi",
    root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${BASE}`,
  });
}
