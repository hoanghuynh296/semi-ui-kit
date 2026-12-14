import { Suspense } from "react";
import { Shell } from "./Shell";
import "./load-more.css";

// Phones load a long list in chunks (C-130) and a record's header marks its state (C-129): tests/load-more.spec.ts.
export default function LoadMoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
