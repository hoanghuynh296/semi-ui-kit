"use client";

import { Button } from "../../../../../src/Button";
import { Card } from "../../../../../src/Card";
import { Page, PageSection, SubNav } from "../../../../../src/Page";
import { ITEMS } from "./items";


/** Settings with route items: /subnav-settings is the list on a phone (Hồ sơ beside it on a wide screen). */
export function Settings({ active }: { active: string }) {
  const item = ITEMS.find((i) => i.id === active)!;
  return (
    <Page
      layout="two-column"
      title="Cài đặt"
      actions={<Button variant="inverse" icon="plus">Mời thành viên</Button>}
      subNav={
        <SubNav
          label="Mục cài đặt"
          activeId={active}
          sections={[{ label: "Tài khoản", items: ITEMS.map((i) => ({ ...i, href: `/subnav-settings/${i.id}` })) }]}
        />
      }
    >
      <PageSection title={item.label}>
        <Card>
          <p data-testid="item-body" className="text-ui text-body">Nội dung {item.label}</p>
        </Card>
      </PageSection>
    </Page>
  );
}
