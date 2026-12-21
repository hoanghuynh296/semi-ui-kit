"use client";

import { useState } from "react";
import { FormActions } from "../../../../../../../src/FormActions";
import { Page, SubNav } from "../../../../../../../src/Page";

export default function Settings() {
  const [active, setActive] = useState("profile");
  return (
    <Page
      layout="two-column"
      title="Cài đặt"
      subNav={<SubNav label="Mục cài đặt" activeId={active} onSelect={setActive} sections={[{ items: [{ id: "profile", label: "Hồ sơ", icon: "user" }, { id: "security", label: "Bảo mật", icon: "shield" }] }]} />}
    >
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i} className="text-ui text-body">Mục {i + 1}</p>
      ))}
      <FormActions />
    </Page>
  );
}
