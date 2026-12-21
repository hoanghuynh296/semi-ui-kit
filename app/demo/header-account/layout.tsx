import type { Metadata } from "next";
import { Shell } from "./Shell";

export const metadata: Metadata = { title: "Header account demo · Semi Design System" };

/** AppShell renders from a layout only; the pages are empty. */
export default function HeaderAccountLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
