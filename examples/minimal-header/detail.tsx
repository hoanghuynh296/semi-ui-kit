"use client";

import { Button, MinimalHeader } from "@semi/ui";

// Under AppShell the route header already shows the trail: name the record with useRecordCrumb("DH-1042") in the real
// page (not called here: the docs site runs inside an AppShell and its own crumb must not change). No `left`.
export default function MinimalHeaderDetail() {
  return (
    <MinimalHeader
      link={<a href="#" className="text-strong hover:underline active:opacity-70 transition-hover">Xem lịch sử</a>}
      primary={
        <Button variant="primary" icon="check">
          Xác nhận đơn
        </Button>
      }
    />
  );
}
