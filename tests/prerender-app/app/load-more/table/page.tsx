"use client";

// Rows in memory: DataTable pageSize, with nothing else to do for phones.
import { useRouter } from "next/navigation";
import { DataTable, Page } from "@semi/ui";
import { ORDERS } from "../data";

export default function TableList() {
  const router = useRouter();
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
        onRowClick={(o) => router.push(`/load-more/record?from=${o.id}`)}
      />
    </Page>
  );
}
