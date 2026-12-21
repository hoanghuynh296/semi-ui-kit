"use client";

import React, { useEffect, useRef, useState } from "react";
import { AppShell, BarActions, Item, ListReaderLayout, Page, ReaderHeader, SearchPill, StickyContextBar, useDetailParam, type BarAction } from "../../../src";
import { useSearchPlace } from "../searchPlace";

const row = (i: number) => ({ id: `m-${i + 1}`, subject: `Thư trao đổi #${i + 1} — báo giá và lịch giao hàng`, from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái"][i % 3] });

/** A fixed two-pane page (`AppShell page="fixed"` + `Page fixed` + `ListReaderLayout`): the card does not scroll, the list pane
 * does. It loads rows while it scrolls (`?lazy=1`: 20 more each time the list nears its end), the way a feed does. */
export default function StickyFixedDemoLayout({ children }: { children: React.ReactNode }) {
  const detail = useDetailParam("open");
  const place = useSearchPlace();
  const [q, setQ] = useState("");
  const [count, setCount] = useState(40);
  const lazy = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("lazy");
  const shown = Array.from({ length: count }, (_, i) => row(i)).filter((m) => `${m.subject} ${m.from}`.toLowerCase().includes(q.toLowerCase()));
  const active = shown.find((m) => m.id === detail.openId) ?? null;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!lazy || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setCount((n) => n + 20), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [lazy, count]);
  const actions: BarAction[] = [{ key: "compose", label: "Soạn thư", icon: "plus", primary: true, onSelect: () => {} }];

  return (
    <AppShell
      page="fixed"
      productName="Semi Sticky"
      sections={[{ items: [{ id: "mail", label: "Hộp thư", icon: "inbox", href: "/demo/sticky-fixed" }] }]}
      activeId="mail"
      header={{ account: { name: "Hoang Huynh", detail: "Owner" } }}
    >
      <Page
        layout="two-column"
        fixed
        title="Hộp thư"
        toolbar={
          <StickyContextBar label="Tìm thư">
            <SearchPill value={q} onChange={setQ} label="Tìm thư" place={place} focusKey="/" debounce={0} actions={<BarActions actions={actions} />} />
          </StickyContextBar>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          recordTitle={active?.subject}
          onClose={detail.close}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={
            <>
              {shown.map((m) => (
                <Item key={m.id} title={m.subject} description={m.from} meta="9:30" selected={active?.id === m.id} onClick={() => detail.open(m.id)} />
              ))}
              {lazy && <div ref={end} data-list-end="" className="h-px shrink-0" />}
            </>
          }
          reader={active && <ReaderHeader title={active.subject} meta={active.from} />}
        />
      </Page>
      {children}
    </AppShell>
  );
}
