import { Button } from "@semi/ui";
import { Page } from "@semi/ui";

// a page under a nav item's sub-item: the trail is the muted prefix of the title; two actions
export default function Parent() {
  return (
    <Page
      title="Open orders"
      actions={
        <>
          <Button variant="secondary">Export</Button>
          <Button variant="inverse" icon="plus">Add order</Button>
        </>
      }
    >
      <p>Parent body</p>
    </Page>
  );
}
