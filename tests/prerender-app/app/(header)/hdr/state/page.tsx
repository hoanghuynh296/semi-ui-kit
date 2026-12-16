"use client";

import { Button, Page, useRecordCrumb } from "@semi/ui";

// E9 / C-182: a record with a state mark and a long Vietnamese title under a parent: the header's two lines cut nothing
export default function State() {
  useRecordCrumb("DH-1043");
  return (
    <Page title="Ổ cứng Ấn Độ đặt hàng ủy quyền cho đại lý phía Nam, đợt giao thứ hai của quý này" state={{ label: "Chờ giao", tone: "amber", icon: "info" }} actions={<Button variant="inverse" icon="plus">Add item</Button>}>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="py-6">Line {i + 1}</p>
      ))}
    </Page>
  );
}
