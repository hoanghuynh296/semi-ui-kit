"use client";

// List + reader: the search and filters are at the top of the list's panel, the reader's long title is beside its actions.
import { useState } from "react";
import { Button, Item, ListReaderLayout, Page, ReaderHeader, useDetailParam } from "../../../../src";
import { PARAGRAPHS, ROWS, TITLE } from "../data";
import { Filters } from "../Filters";

export default function ReaderDemo() {
  const detail = useDetailParam("open");
  const [q, setQ] = useState("");
  const rows = ROWS.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));
  const open = ROWS.find((r) => r.id === detail.openId) ?? null;
  return (
    <Page layout="work" fixed title="Thư khách" actions={<Button variant="inverse">Soạn thư</Button>} toolbar={<Filters q={q} onQuery={setQ} label="Tìm thư" />}>
      <ListReaderLayout
        open={open !== null}
        openKey={open?.id}
        onClose={detail.close}
        listLabel="Thư"
        list={rows.map((r) => (
          <Item key={r.id} title={r.title} description={r.from} selected={r.id === open?.id} onClick={() => detail.open(r.id)} />
        ))}
        reader={
          open && (
            <>
              <ReaderHeader title={TITLE} meta={`${open.from} · 09:12`} moreActions={[{ label: "Lưu trữ", onSelect: () => {} }]} action={{ label: "Trả lời", icon: "reply", onClick: () => {} }} />
              <div className="p-4 sm:p-5 flex flex-col gap-3">
                {PARAGRAPHS.map((text) => (
                  <p key={text} className="text-ui text-body">{text}</p>
                ))}
              </div>
            </>
          )
        }
      />
    </Page>
  );
}
