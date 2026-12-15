import type { Metadata } from "next";
import { appMetadata, appViewport } from "@semi/ui";
import { ShopShell } from "./_components/ShopShell";
import { BASE } from "./_lib/data";

// Install as an app (docs/components/app-install.md): the Apple meta tags, viewport-fit=cover and the manifest of the shop's own scope.
export const metadata: Metadata = {
  title: "Gốm Mộc · Quản lý cửa hàng",
  ...appMetadata({ name: "Gốm Mộc", manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${BASE}manifest.webmanifest` }),
};
export const viewport = appViewport();

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShopShell>{children}</ShopShell>;
}
