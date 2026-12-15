"use client";

import React from "react";
import { Page, PageSection } from "../../../../../src/Page";
import { PageEnter } from "../../../../../src/PageEnter";

// A PageEnter around the page, as an app's layout has it. `enter={false}` on the Page must opt that page out all the same.
export function OuterEnterLab({ enter }: { enter: boolean }) {
  return (
    <PageEnter>
      <Page title="Ngoài layout" enter={enter}>
        <PageSection title="Danh sách">
          <ul className="flex flex-col gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} role="listitem" className="px-3 py-2 rounded-control bg-panel text-ui text-strong">
                Dòng {i + 1}
              </li>
            ))}
          </ul>
        </PageSection>
      </Page>
    </PageEnter>
  );
}
