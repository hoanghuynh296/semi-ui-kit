import type { Metadata } from "next";
import PageSettingsList from "../../../examples/page/settings-list";

export const metadata: Metadata = { title: "Settings list demo · Semi Design System" };

/** examples/page/settings-list.tsx full screen (AppShell + Page two-column + SubNav). */
export default function SettingsListDemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageSettingsList />
      {children}
    </>
  );
}
