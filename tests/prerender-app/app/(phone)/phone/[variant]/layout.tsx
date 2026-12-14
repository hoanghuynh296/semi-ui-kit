import { Suspense } from "react";
import { Shell } from "./Shell";
import "../../../(subnav)/subnav.css";

// Phones under the bottom tab bar (C-105): no header bar. `data`: a data account, the first item is home.
// `slot`: the app's own account slot and no dashboard (`homeId={false}`). `bare`: no Settings item.
export function generateStaticParams() {
  return [{ variant: "data" }, { variant: "slot" }, { variant: "bare" }];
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
