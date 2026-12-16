"use client";

// One list and nothing else: the header has the search as an icon, the page's actions to its left. `?title=` sets the title.
import { useEffect, useState } from "react";
import { Button, DataTable, Page } from "../../../../src";
import { ROWS } from "../data";
import { Filters } from "../Filters";

export default function OrdersDemo() {
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("Đơn hàng");
  useEffect(() => setTitle(new URLSearchParams(window.location.search).get("title") ?? "Đơn hàng"), []);
  const rows = ROWS.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <Page
      layout="work"
      title={title}
      largeTitle
      actions={
        <>
          <Button variant="secondary">Xuất file</Button>
          <Button variant="inverse" icon="plus">Tạo đơn</Button>
        </>
      }
      toolbar={<Filters q={q} onQuery={setQ} label="Tìm đơn hàng" />}
    >
      <DataTable
        label="Đơn hàng"
        stickyHeader
        rows={rows}
        getRowId={(r) => r.id}
        columns={[
          { key: "title", header: "Đơn", cell: (r) => r.title },
          { key: "from", header: "Khách", cell: (r) => r.from },
          { key: "total", header: "Tổng", cell: (r) => r.total },
        ]}
      />
    </Page>
  );
}
