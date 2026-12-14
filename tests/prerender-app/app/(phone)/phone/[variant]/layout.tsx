import { Suspense } from "react";
import { Shell } from "./Shell";
import "../../../(subnav)/subnav.css";

// Phones under the bottom tab bar (C-105): no header bar. `data`: a data account, the first item is home.
// `slot`: the app's own account slot and no dashboard (`homeId={false}`). `bare`: no Settings item. `flat`: Settings is a
// plain page without a SubNav (the report one), and the last
// two nav items are behind "Menu".
export function generateStaticParams() {
  return [{ variant: "data" }, { variant: "slot" }, { variant: "bare" }, { variant: "flat" }];
}

export default function PhoneLayout({ children, params }: { children: React.ReactNode; params: Promise<{ variant: string }> }) {
  return (
    <Suspense>
      {params.then(({ variant }) => (
        <Shell variant={variant}>{children}</Shell>
      ))}
    </Suspense>
  );
}
