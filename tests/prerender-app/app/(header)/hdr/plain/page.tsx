import { Button } from "@semi/ui";
import { Page } from "@semi/ui";

// no parent: the route header is the title alone; one page action
export default function Plain() {
  return (
    <Page title="Plain page" actions={<Button variant="inverse" icon="plus">Add order</Button>}>
      <p>Plain body</p>
    </Page>
  );
}
