import { Button } from "@semi/ui";
import { Page } from "@semi/ui";

const LONG = "A very long page title that keeps going past every width a header could give it and still must stay on one line with an ellipsis";

// a title longer than the row: one line, cut, the actions and the tools stay in view
export default function Long() {
  return (
    <Page title={LONG} actions={<Button variant="inverse" icon="plus">Add order</Button>}>
      <p>Long body</p>
    </Page>
  );
}
