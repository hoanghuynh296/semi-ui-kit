import "../(subnav)/subnav.css";
import { HeaderShell } from "./HeaderShell";

// Fixture (A3, A7): AppShell with a main nav that overflows a short window, a system item (Settings, the default
// `settingsId`), a nav item with a sub-item (a page with a parent) and pages with and without title and actions.
// tests/shell-header.spec.ts
export default function HeaderLayout({ children }: { children: React.ReactNode }) {
  return <HeaderShell>{children}</HeaderShell>;
}
