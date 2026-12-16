import type { Metadata } from "next";

export const metadata: Metadata = { title: "Title toggle demo · Semi Design System" };

/** A DetailOverlay with a constant long title and no `?open=` in the URL (tests/push-screen.spec.ts). */
export default function TitleToggleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
