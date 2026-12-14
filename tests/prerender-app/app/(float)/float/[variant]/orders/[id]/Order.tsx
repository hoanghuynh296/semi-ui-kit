"use client";

import { Page } from "../../../../../../../../src/Page";
import { useRecordCrumb } from "../../../../../../../../src/RouteHeader";

export function Order({ id }: { id: string }) {
  useRecordCrumb(id);
  return (
    <Page title={id} largeTitle>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="text-ui text-body">Dòng hàng {i + 1}</p>
      ))}
    </Page>
  );
}
