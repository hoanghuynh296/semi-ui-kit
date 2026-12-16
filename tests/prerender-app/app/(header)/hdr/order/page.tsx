"use client";

import { Button, Page, useRecordCrumb } from "@semi/ui";

// E9: a real route under a nav item, its record a level of the trail: a tablet shows ORDERS above, the large title in the content, a body that scrolls
export default function Order() {
  useRecordCrumb("DH-1042");
  return (
    <Page title="Order DH-1042" actions={<Button variant="inverse" icon="plus">Add item</Button>}>
      <p>Order body</p>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="py-6">Line {i + 1}</p>
      ))}
    </Page>
  );
}
