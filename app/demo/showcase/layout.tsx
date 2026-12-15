import type { Metadata } from "next";
import { ShopShell } from "./_components/ShopShell";

export const metadata: Metadata = { title: "Gốm Mộc · Quản lý cửa hàng" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (<><script src="/probe.js" /><ShopShell>{children}</ShopShell></>);
}
