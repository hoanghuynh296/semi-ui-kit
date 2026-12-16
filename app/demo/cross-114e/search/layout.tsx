import type { Metadata } from "next";
import { Shell } from "./Shell";

export const metadata: Metadata = { title: "Sub view search demo · Semi Design System" };

/** A settings-like sub nav with a searchable list in a sub view (tests/panel-title.spec.ts covers the behaviour). */
export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
