"use client";

import { useState } from "react";
import { ChatComposer, EmptyState, Item, ListReaderLayout, MessageThread, ReaderHeader, ThreadMessage, useDetailParam, type HintTrigger } from "@semi/ui";

type Message = { own: boolean; time: string; text: string };
const TICKETS = [
  { id: "t-1", customer: "Phạm Ngọc Mai", subject: "Ấm trà có giao kịp thứ Sáu không?", time: "08:10" },
  { id: "t-2", customer: "Đỗ Minh Khang", subject: "Đĩa lót bị sứt một chiếc", time: "Hôm qua" },
  { id: "t-3", customer: "Hoàng Bích Ngọc", subject: "Cốc gốm dùng được lò vi sóng không?", time: "12/12" },
];

/** Answers used often: typed as "/" in the reply. */
const SNIPPETS: HintTrigger[] = [
  {
    char: "/",
    hint: "để chèn câu mẫu",
    items: [
      { value: "/giao", insert: "Đơn được gửi trong hôm nay, nội thành 1–2 ngày ạ.", label: "Thời gian giao", icon: "clock" },
      { value: "/doi", insert: "Shop đổi mới miễn phí cho hàng sứt vỡ trong 7 ngày ạ.", label: "Đổi hàng vỡ", icon: "refresh" },
    ],
  },
];

/** A chat with a customer (email is not a chat: the inbox example): `MessageThread` opens at the newest message and follows what is sent,
 *  `ChatComposer sticky` stays at the bottom of the reader while a long thread scrolls, send inside the box. While the
 *  box is empty "Soạn giúp" stands where send does. */
export default function ListReaderReplyExample() {
  const detail = useDetailParam("ticket");
  const active = TICKETS.find((t) => t.id === detail.openId) ?? null;
  // one draft per ticket: switching threads never loses or moves what was typed
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Record<string, Message[]>>({});
  const [closed, setClosed] = useState<string[]>([]);
  const draft = active ? (drafts[active.id] ?? "") : "";
  const setDraft = (text: string) => active && setDrafts((d) => ({ ...d, [active.id]: text }));
  const messages: Message[] = active
    ? [{ own: false, time: active.time, text: `Chào shop, mình hỏi về: ${active.subject.toLocaleLowerCase("vi")} Mình cần sớm, shop trả lời giúp nhé.` }, ...(sent[active.id] ?? [])]
    : [];
  const send = (text: string) => {
    if (!active) return;
    setSent((s) => ({ ...s, [active.id]: [...(s[active.id] ?? []), { own: true, time: "Vừa xong", text }] }));
    setDraft("");
  };

  return (
    <div className="h-[440px] flex flex-col min-h-0">
      <ListReaderLayout
        open={active !== null}
        openKey={active?.id}
        onClose={detail.close}
        listWidth="sm"
        listLabel="Danh sách trò chuyện"
        readerLabel="Cuộc trò chuyện"
        empty={<EmptyState icon="mail" title="Chọn một cuộc trò chuyện" />}
        list={TICKETS.map((t) => (
          <Item key={t.id} title={t.customer} description={t.subject} meta={closed.includes(t.id) ? "Đã đóng" : t.time} selected={active?.id === t.id} onClick={() => detail.open(t.id)} />
        ))}
        reader={
          active && (
            <>
              {/* a conversation with a customer: their name is the title, large on top of the thread on a phone */}
              <ReaderHeader
                title={active.customer}
                meta={active.subject}
                // no toast: the row says it is closed
                moreActions={[{ label: "Kết thúc trò chuyện", icon: "check", onSelect: () => setClosed((c) => [...c, active.id]) }]}
              />
              <MessageThread label={active.customer}>
                {messages.map((m, i) => (
                  <ThreadMessage key={i} own={m.own} author={m.own ? undefined : active.customer} time={m.time}>
                    {m.text}
                  </ThreadMessage>
                ))}
              </MessageThread>
              {/* each thread keeps its draft: Back and switching threads lose nothing */}
              <ChatComposer
                sticky
                key={active.id}
                value={draft}
                onChange={setDraft}
                onSend={send}
                ariaLabel={`Trả lời ${active.customer}`}
                placeholder="Viết trả lời, / chèn mẫu"
                triggers={SNIPPETS}
                emptyAction={{ icon: "sparkles", label: "Soạn giúp", onClick: () => setDraft(`Chào ${active.customer}, shop đã nhận được tin và kiểm tra ngay ạ.`) }}
              />
            </>
          )
        }
      />
    </div>
  );
}
