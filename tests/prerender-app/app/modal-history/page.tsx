"use client";

// Modal's `history` prop: a dialog owns one history entry by default; `history={false}` leaves it out (tests/back-overlays.spec.ts).
import React, { useState } from "react";
import { Button, Modal } from "@semi/ui";

export default function ModalHistory() {
  const [open, setOpen] = useState<"own" | "none" | null>(null);
  return (
    <main>
      <Button onClick={() => setOpen("own")}>Mở có lịch sử</Button>
      <Button onClick={() => setOpen("none")}>Mở không lịch sử</Button>
      <Modal open={open === "own"} onClose={() => setOpen(null)} title="Có lịch sử">
        <p>Nội dung</p>
      </Modal>
      <Modal open={open === "none"} onClose={() => setOpen(null)} title="Không lịch sử" history={false}>
        <p>Nội dung</p>
      </Modal>
    </main>
  );
}
