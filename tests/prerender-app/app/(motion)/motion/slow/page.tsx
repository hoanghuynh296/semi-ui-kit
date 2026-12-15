"use client";

import React, { useState } from "react";
import { Page, PageSection } from "../../../../../../src/Page";
import { Button } from "../../../../../../src/Button";
import { Table, THead, TBody, TR, TH, TD } from "../../../../../../src/Table";
import { SkeletonTable } from "../../../../../../src/Skeleton";

// Slow data: a skeleton until "Tải dữ liệu" is pressed, then 15 rows; "Thêm dòng chậm" adds rows after that.
export default function MotionSlowPage() {
  const [rows, setRows] = useState<string[] | null>(null);
  return (
    <Page
      layout="work"
      title="Dữ liệu chậm"
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="subtle" onClick={() => setRows(Array.from({ length: 15 }, (_, i) => `SL-${i + 1}`))}>
            Tải dữ liệu
          </Button>
          <Button size="sm" variant="subtle" onClick={() => setRows((r) => [...(r ?? []), `SL-${(r?.length ?? 0) + 1}`])}>
            Thêm dòng muộn
          </Button>
        </div>
      }
    >
      <PageSection title="Danh sách">
        {rows === null ? (
          <div data-testid="motion-skeleton">
            <SkeletonTable rows={4} columns={2} />
          </div>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Mã</TH>
                <TH>Trạng thái</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((id) => (
                <TR key={id} onClick={() => undefined}>
                  <TD>{id}</TD>
                  <TD>Mới</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </PageSection>
    </Page>
  );
}
