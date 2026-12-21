"use client";

// A page with a parent: the parent above the title in the header once scrolled, the large title whole in the content.
// `?title=` sets the title, `?state=1` gives it a record state mark.
import { useEffect, useState } from "react";
import { Button, Page } from "../../../../src";
import { PARAGRAPHS } from "../data";

export default function ChildDemo() {
  const [title, setTitle] = useState("Đơn hàng");
  const [marked, setMarked] = useState(false);
  useEffect(() => {
    const found = new URLSearchParams(window.location.search);
    setTitle(found.get("title") ?? "Đơn hàng");
    setMarked(found.get("state") === "1");
  }, []);
  return (
    <Page layout="work" title={title} state={marked ? { tone: "amber", label: "Chờ trả lời" } : undefined} actions={<Button variant="inverse">Tạo đơn</Button>}>
      <div className="flex flex-col gap-3">
        {PARAGRAPHS.map((text) => (
          <p key={text} className="text-ui text-body">{text}</p>
        ))}
      </div>
    </Page>
  );
}
