"use client";

import { useState } from "react";
import { Button, Item, ListReaderLayout, Page, ReaderHeader, SubNav, useDetailParam } from "@semi/ui";

const MAILS = Array.from({ length: 12 }, (_, i) => ({ id: `m-${i + 1}`, subject: `Order question ${i + 1}`, from: "Ada" }));

// E8: the nav's sub-item "Inbox" is current, the SubNav shows it, a record opens in the reader (`?open=`): the trail has no level for any of them
export default function Mail() {
  const detail = useDetailParam("open");
  const [box, setBox] = useState("inbox");
  const open = MAILS.find((m) => m.id === detail.openId) ?? null;
  return (
    <Page
      layout="two-column"
      fixed
      title="Mail"
      actions={<Button variant="inverse" icon="plus">Compose</Button>}
      subNav={<SubNav label="Folders" activeId={box} onSelect={setBox} sections={[{ label: "Folders", items: [{ id: "inbox", label: "Inbox", icon: "inbox" }, { id: "sent", label: "Sent", icon: "send" }] }]} />}
    >
      <ListReaderLayout
        open={open !== null}
        openKey={open?.id}
        recordTitle={open?.subject}
        onClose={detail.close}
        listLabel="Mails"
        readerLabel="Mail"
        list={MAILS.map((m) => (
          <Item key={m.id} title={m.subject} description={m.from} selected={m.id === open?.id} onClick={() => detail.open(m.id)} />
        ))}
        reader={open && <ReaderHeader title={open.subject} />}
      />
    </Page>
  );
}
