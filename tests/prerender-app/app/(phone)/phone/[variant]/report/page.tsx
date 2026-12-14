"use client";

import { Page } from "../../../../../../../src/Page";
import { PillTabs } from "../../../../../../../src/PillTabs";

export default function Report() {
  return (
    <Page largeTitle title="Báo cáo doanh thu" tabs={<PillTabs label="Kỳ" sticky items={[{ key: "day", label: "Ngày" }, { key: "month", label: "Tháng" }]} value="day" onChange={() => {}} />}>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="text-ui text-body">Ngày {i + 1}</p>
      ))}
    </Page>
  );
}
