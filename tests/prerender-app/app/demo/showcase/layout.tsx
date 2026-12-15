import { Shell } from "../../../../../app/demo/showcase/Shell";
import { ConfirmHost } from "../../../../../src/confirmDialog";
import "./showcase.css";

// The docs showcase (#371) server-rendered under Cache Components, as a product would be: its shell reads the URL, its
// pages read the query string. The toast and ⌘K hosts are the root layout's; the pages' commands reach that palette.
export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ConfirmHost />
      <Shell>{children}</Shell>
    </>
  );
}
