import type { Metadata } from "next";

export const metadata: Metadata = { title: "Detail title demo · Semi Design System" };

/** A detail panel with a 160-character title (tests/detail-title.spec.ts). */
export default function DetailTitleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
