"use client";

import { useState } from "react";
import { AppShell, ChatComposer, EmptyState, Item, ListReaderLayout, MessageThread, Page, ReaderHeader, ThreadMessage, useDetailParam } from "@semi/ui";

const THREADS = [
  { id: "m-1", customer: "Phạm Ngọc Mai", subject: "Ấm trà có giao kịp thứ Sáu không?" },
  { id: "m-2", customer: "Đỗ Minh Khang", subject: "Đĩa lót bị sứt một chiếc" },
];

/** A chat in an app: on a phone the open thread is a screen of its own; with the keyboard up only the box rises,
 *  the header stays and the messages scroll. Nothing to write for it. */
export default function ListReaderReplyShell() {
  const detail = useDetailParam("open");
  const active = THREADS.find((t) => t.id === detail.openId) ?? null;
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const messages = [...Array.from({ length: 12 }, (_, i) => `Tin ${i + 1}: ${active?.subject ?? ""} Shop trả lời giúp mình nhé.`), ...sent];

  return (
    <AppShell
      page="fixed"
      productName="Gốm Mộc"
      logoIcon="comment"
      activeId="inbox"
      sections={[{ items: [{ id: "inbox", label: "Tin nhắn", icon: "comment", href: "/demo/example/list-reader/reply-shell/" }] }]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page fixed title="Tin nhắn">
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          recordTitle={active?.customer}
          onClose={detail.close}
          listLabel="Danh sách trò chuyện"
          readerLabel="Cuộc trò chuyện"
          empty={<EmptyState icon="comment" title="Chọn một cuộc trò chuyện" />}
          list={THREADS.map((t) => (
            <Item key={t.id} title={t.customer} description={t.subject} selected={active?.id === t.id} onClick={() => detail.open(t.id)} />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader title={active.subject} meta={active.customer} />
                <MessageThread label={active.customer}>
                  {messages.map((text, i) => (
                    <ThreadMessage key={i} own={i >= 12}>
                      {text}
                    </ThreadMessage>
                  ))}
                </MessageThread>
                <ChatComposer
                  sticky
                  value={draft}
                  onChange={setDraft}
                  onSend={(text) => {
                    setSent((s) => [...s, text]);
                    setDraft("");
                  }}
                  ariaLabel={`Trả lời ${active.customer}`}
                  placeholder="Viết trả lời…"
                />
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
