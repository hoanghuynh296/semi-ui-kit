import { Button, Page } from "@semi/ui";

// more actions than a tablet's header has room for: they fold into a ⋯
export default function Many() {
  return (
    <Page
      title="Many actions"
      actions={
        <>
          <Button variant="secondary">Import orders</Button>
          <Button variant="secondary">Export orders</Button>
          <Button variant="secondary">Print labels</Button>
          <Button variant="secondary">Merge duplicates</Button>
          <Button variant="inverse" icon="plus">Add order</Button>
        </>
      }
    >
      <p>Many body</p>
    </Page>
  );
}
