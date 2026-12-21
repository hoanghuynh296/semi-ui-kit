"use client";

// A DataTable with a sticky header inside the list's panel: it stays under the bar, and moves up with it when the search hides.
import { useState } from "react";
import { DataTable, ListReaderLayout, Page, ReaderHeader, useDetailParam } from "../../../../src";
import { ROWS } from "../data";
import { Filters } from "../Filters";

export default function TableDemo() {
  const detail = useDetailParam("open");
  const [q, setQ] = useState("");
  const rows = ROWS.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));
  const open = ROWS.find((r) => r.id === detail.openId) ?? null;
  return (
    <Page layout="work" fixed title="Bảng thư" toolbar={<Filters q={q} onQuery={setQ} label="Tìm trong bảng" />}>
      <ListReaderLayout
        open={open !== null}
        openKey={open?.id}
        onClose={detail.close}
        listWidth="lg"
        listLabel="Bảng"
        list={
          <DataTable
            label="Đơn hàng"
            stickyHeader
            rows={rows}
            getRowId={(r) => r.id}
            onRowClick={(r) => detail.open(r.id)}
            columns={[
              { key: "title", header: "Đơn", cell: (r) => r.title },
              { key: "total", header: "Tổng", cell: (r) => r.total },
            ]}
          />
        }
        reader={open && <ReaderHeader title={open.title} />}
      />
    </Page>
  );
}
