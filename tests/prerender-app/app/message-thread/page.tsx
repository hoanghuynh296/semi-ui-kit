"use client";

// `?open=long`: a thread whose newest message is taller than a phone. `&late=1`: the history arrives after the thread is
// on screen.
import { AppShell, ChatComposer, EmptyState, Item, ListReaderLayout, MessageThread, Page, ReaderHeader, ThreadMessage, useDetailParam } from "@semi/ui";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const LONG = ["Đoạn đầu: shop ơi mình kể chi tiết nhé.", ...Array.from({ length: 30 }, (_, i) => `Đoạn ${i + 2}: chiếc ấm giao hôm qua bị sứt ở vòi.`)].join("\n\n");
const HISTORY = [...Array.from({ length: 8 }, (_, i) => ({ own: i % 2 === 1, text: `Tin ${i + 1}` })), { own: false, text: LONG }];

export default function ThreadPage() {
  const detail = useDetailParam("open");
  const late = useSearchParams().get("late") !== null;
  const [messages, setMessages] = useState(late ? [] : HISTORY);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => setMessages(HISTORY), 300);
    return () => clearTimeout(timer);
  }, [late]);

  return (
    <AppShell page="fixed" productName="Gốm Mộc" logoIcon="mail" activeId="inbox" sections={[{ items: [{ id: "inbox", label: "Tin nhắn", icon: "mail", href: "/message-thread" }] }]}>
      <Page fixed title="Tin nhắn">
        <ListReaderLayout
          open={detail.openId !== null}
          openKey={detail.openId ?? undefined}
          onClose={detail.close}
          listLabel="Danh sách tin"
          readerLabel="Nội dung"
          empty={<EmptyState icon="mail" title="Chọn một người" />}
          list={<Item title="Phạm Ngọc Mai" onClick={() => detail.open("long")} />}
          reader={
            detail.openId !== null && (
              <>
                <ReaderHeader title="Phạm Ngọc Mai" />
                <MessageThread label="Phạm Ngọc Mai">
                  {messages.map((m, i) => (
                    <ThreadMessage key={i} own={m.own}>
                      {m.text}
                    </ThreadMessage>
                  ))}
                </MessageThread>
                <ChatComposer
                  sticky
                  value={draft}
                  onChange={setDraft}
                  onSend={(text) => {
                    setMessages((s) => [...s, { own: true, text }]);
                    setDraft("");
                  }}
                  ariaLabel="Trả lời"
                  placeholder="Nhắn tin…"
                />
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
