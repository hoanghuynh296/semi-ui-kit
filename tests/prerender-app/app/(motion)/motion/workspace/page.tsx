"use client";

import React, { useState } from "react";
import { SegmentedControl } from "../../../../../../src/SegmentedControl";
import { WorkspaceHeader, WorkspaceLayout, WorkspaceSection } from "../../../../../../src/WorkspaceLayout";

// A workspace whose parts are tabs in its own state (no URL): choosing one is a new page.
export default function MotionWorkspacePage() {
  const [part, setPart] = useState<"a" | "b">("a");
  return (
    <WorkspaceLayout
      header={
        <WorkspaceHeader
          title="Công cụ"
          tabs={
            <SegmentedControl
              label="Phần của công cụ"
              value={part}
              onChange={setPart}
              options={[
                { key: "a", label: "Phần A" },
                { key: "b", label: "Phần B" },
              ]}
            />
          }
        />
      }
      panel={<WorkspaceSection label={part === "a" ? "Mục của phần A" : "Mục của phần B"}>Điều khiển {part}</WorkspaceSection>}
      result={
        <ul className="flex flex-col gap-2">
          {Array.from({ length: 12 }, (_, i) => (
            <li key={`${part}${i}`} role="listitem" className="px-3 py-2 rounded-control bg-panel text-ui text-strong">
              {part} dòng {i + 1}
            </li>
          ))}
        </ul>
      }
    />
  );
}
