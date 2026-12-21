import ShopLayout from "../../../../../app/demo/showcase/layout";
import { ConfirmHost } from "../../../../../src/confirmDialog";
import "./showcase.css";

export { metadata, viewport } from "../../../../../app/demo/showcase/layout";

// The docs showcase (the shop app) server-rendered under Cache Components, as a product would be: the real layout and its
// shell, with the confirm host the docs root layout mounts. The toast and ⌘K hosts are this app's root layout's.
export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ConfirmHost />
      <ShopLayout>{children}</ShopLayout>
    </>
  );
}
