"use client";

import { SegmentedControl } from "../../../../../../../src/SegmentedControl";
import { WorkspaceHeader, WorkspaceLayout } from "../../../../../../../src/WorkspaceLayout";

export default function Tool() {
  return (
    <WorkspaceLayout
      header={
        <WorkspaceHeader
          title="Báo giá"
          tabs={<SegmentedControl label="Phần" value="a" onChange={() => {}} options={[{ key: "a", label: "Mặt hàng" }, { key: "b", label: "Điều khoản" }]} />}
        />
      }
      panel={<p className="text-ui text-body">Mặt hàng</p>}
      result={<p className="text-ui text-body">Kết quả</p>}
    />
  );
}
