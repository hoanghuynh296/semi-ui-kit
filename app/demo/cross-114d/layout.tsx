import type { Metadata } from "next";
import { Shell } from "./Shell";

export const metadata: Metadata = { title: "Cross-part demo · Semi Design System" };

/** Round 114d's parts together: the header title and parent line, the search placement, the detail header (tests/cross-114d.spec.ts). */
export default function CrossLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
