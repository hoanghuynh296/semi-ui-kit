"use client";

import React, { useState } from "react";
import { Page, PageSection, SubNav, type SubNavSection } from "../../../../../../src/Page";

const SECTIONS: SubNavSection[] = [
  {
    label: "Thư mục",
    items: [
      { id: "inbox", label: "Hộp thư đến" },
      { id: "sent", label: "Đã gửi" },
    ],
  },
];

// A two-column page whose SubNav items swap the content (`?sub=`): choosing one is a new page.
export default function MotionSubPage() {
  const [active, setActive] = useState("inbox");
  return (
    <Page layout="two-column" title="Hộp thư" subNav={<SubNav sections={SECTIONS} activeId={active} onSelect={setActive} label="Thư mục" />}>
      <PageSection title={`Thư: ${active}`}>
        <ul className="flex flex-col gap-2">
          {Array.from({ length: 12 }, (_, i) => (
            <li key={`${active}${i}`} role="listitem" className="px-3 py-2 rounded-control bg-panel text-ui text-strong">
              {active} thư {i + 1}
            </li>
          ))}
        </ul>
      </PageSection>
    </Page>
  );
}
