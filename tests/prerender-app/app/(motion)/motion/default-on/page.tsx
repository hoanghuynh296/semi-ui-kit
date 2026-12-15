"use client";

import React from "react";
import { Page, PageSection } from "../../../../../../src/Page";
import { PageEnter } from "../../../../../../src/PageEnter";

// A product that made the page change animation on by default, once, in its layout: a person who never chose gets it on.
export default function MotionDefaultOnPage() {
  return (
    <PageEnter defaultOn>
      <Page title="Mặc định bật">
        <PageSection title="Danh sách">
          <p className="text-ui text-body">Nội dung</p>
        </PageSection>
      </Page>
    </PageEnter>
  );
}
