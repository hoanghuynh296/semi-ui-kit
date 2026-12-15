"use client";

// Rows in memory: DataTable pageSize, with nothing else to do for phones.
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DataTable, Page, type PagingMode } from "@semi/ui";
import { ORDERS } from "../data";

export default function Table_() {
  return (
    <Suspense>
      <TableList />
    </Suspense>
  );
}

function TableList() {
  const router = useRouter();
  const q = useSearchParams();
  return (
    <Page title="Bảng">
      <DataTable
        label="Đơn"
        rows={ORDERS}
        columns={[
          { key: "name", header: "Đơn", sortable: true },
          { key: "id", header: "Mã" },
        ]}
        getRowId={(o) => o.id}
        pageSize={20}
        paging={(q.get("paging") as PagingMode | null) ?? undefined}
        loadMore={q.get("more") === "button" ? "button" : undefined}
        onRowClick={(o) => router.push(`/load-more/record?from=${o.id}`)}
      />
    </Page>
  );
}
