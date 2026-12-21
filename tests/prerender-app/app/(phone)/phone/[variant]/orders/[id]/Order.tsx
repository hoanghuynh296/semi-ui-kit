"use client";

import { Button } from "../../../../../../../../src/Button";
import { Menu } from "../../../../../../../../src/Overlay";
import { Page } from "../../../../../../../../src/Page";
import { useRecordCrumb } from "../../../../../../../../src/RouteHeader";

export function Order({ id }: { id: string }) {
  useRecordCrumb(id);
  return (
    <Page
      title={id}
      largeTitle
      actions={
        <>
          <Menu label="Thao tác khác" items={[{ label: "In phiếu", onSelect: () => {} }]} />
          <Button variant="primary" icon="truck">
            Giao hàng
          </Button>
        </>
      }
    >
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="text-ui text-body">Dòng hàng {i + 1}</p>
      ))}
    </Page>
  );
}
