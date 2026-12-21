import { Suspense } from "react";
import { Shell } from "./Shell";
import "../../../(subnav)/subnav.css";

// The float buttons of a phone (AppShell `header.floatAction`, a minimised chat). `tabs` / `drawer`: the assistant is
// the main action. `plain`: no main action, the assistant is one of the header's actions. `create`: the main action is
// something else than the chat.
export function generateStaticParams() {
  return [{ variant: "tabs" }, { variant: "drawer" }, { variant: "plain" }, { variant: "create" }];
}

export default function FloatLayout({ children, params }: { children: React.ReactNode; params: Promise<{ variant: string }> }) {
  return (
    <Suspense>
      {params.then(({ variant }) => (
        <Shell variant={variant}>{children}</Shell>
      ))}
    </Suspense>
  );
}
