"use client";

import { useState } from "react";
import { Page, PageSection, SubNav } from "../../../../../../../src/Page";

export default function Settings() {
  const [active, setActive] = useState("profile");
  return (
    <Page
      layout="two-column"
      title="Cài đặt"
      subNav={
        <SubNav
          label="Mục cài đặt"
          activeId={active}
          onSelect={setActive}
          sections={[{ items: [{ id: "profile", label: "Hồ sơ" }, { id: "security", label: "Bảo mật" }] }]}
        />
      }
    >
      <PageSection title={active === "profile" ? "Hồ sơ" : "Bảo mật"}>
        <p className="text-ui text-body">Nội dung</p>
      </PageSection>
    </Page>
  );
}
