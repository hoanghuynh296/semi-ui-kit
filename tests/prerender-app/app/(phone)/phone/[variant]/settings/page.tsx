"use client";

import { useState } from "react";
import { Page, PageSection, SubNav, useSubScreen } from "../../../../../../../src/Page";

/** Inside the Page: which phone screen shows. */
function Screen() {
  return <p data-testid="screen" className="text-ui text-muted">{useSubScreen() ?? "both"}</p>;
}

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
          sections={[
            {
              items: [
                { id: "profile", label: "Hồ sơ", icon: "user" },
                { id: "security", label: "Bảo mật", icon: "shield" },
                { id: "source", label: "Nguồn", leading: <span className="block size-6 rounded-full bg-tint" /> },
              ],
            },
          ]}
        />
      }
    >
      <Screen />
      <PageSection title={active === "profile" ? "Hồ sơ" : active === "security" ? "Bảo mật" : "Nguồn"}>
        <p className="text-ui text-body">Nội dung</p>
        {/* the app changes the item itself */}
        <button type="button" onClick={() => setActive("source")} className="text-ui text-strong">Sang Nguồn</button>
      </PageSection>
      {/* enough to scroll the title away */}
      <div aria-hidden className="h-[900px]" />
    </Page>
  );
}
