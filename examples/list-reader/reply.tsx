"use client";

import { useState } from "react";
import { Button, Card, EmptyState, Item, ListReaderLayout, ReaderHeader, Textarea, toast, useDetailParam } from "@semi/ui";

type Message = { from: string; time: string; text: string };
const TICKETS = [
  { id: "t-1", customer: "Phạm Ngọc Mai", subject: "Ấm trà có giao kịp thứ Sáu không?", time: "08:10" },
  { id: "t-2", customer: "Đỗ Minh Khang", subject: "Đĩa lót bị sứt một chiếc", time: "Hôm qua" },
  { id: "t-3", customer: "Hoàng Bích Ngọc", subject: "Cốc gốm dùng được lò vi sóng không?", time: "12/12" },
];

/** A thread with its reply box: the messages are Cards (a card inside the reader takes the next fill step), the box stays
 *  at the bottom of the reader pane while a long thread scrolls. */
export default function ListReaderReplyExample() {
  const detail = useDetailParam("ticket");
  const active = TICKETS.find((t) => t.id === detail.openId) ?? null;
  // one draft per ticket: switching threads never loses or moves what was typed
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Record<string, Message[]>>({});
  const draft = active ? (drafts[active.id] ?? "") : "";
  const messages: Message[] = active
    ? [{ from: active.customer, time: active.time, text: `Chào shop, mình hỏi về: ${active.subject.toLocaleLowerCase("vi")} Mình cần sớm, shop trả lời giúp nhé.` }, ...(sent[active.id] ?? [])]
    : [];
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    setSent((s) => ({ ...s, [active.id]: [...(s[active.id] ?? []), { from: "Bạn", time: "Vừa xong", text: draft.trim() }] }));
    setDrafts((d) => ({ ...d, [active.id]: "" }));
  };

  return (
    <div className="h-[440px] flex flex-col min-h-0">
      <ListReaderLayout
        open={active !== null}
        openKey={active?.id}
        onClose={detail.close}
        listWidth="sm"
        listLabel="Danh sách phiếu"
        readerLabel="Nội dung phiếu"
        empty={<EmptyState icon="mail" title="Chọn một phiếu để đọc" />}
        list={TICKETS.map((t) => (
          <Item key={t.id} title={t.customer} description={t.subject} meta={t.time} selected={active?.id === t.id} onClick={() => detail.open(t.id)} />
        ))}
        reader={
          active && (
            <>
              {/* a conversation with a customer: their name is the title, large on top of the thread on a phone */}
              <ReaderHeader
                title={active.customer}
                meta={active.subject}
                moreActions={[{ label: "Đóng phiếu", icon: "check", onSelect: () => toast.success("Đã đóng phiếu") }]}
              />
              <div className="flex flex-col gap-group p-card">
                {messages.map((m, i) => (
                  <article key={i} className={m.from === active.customer ? "mr-6" : "ml-6"}>
                    <p className="pb-1 text-chrome text-muted">
                      {m.from} · {m.time}
                    </p>
                    <Card>
                      <p className="text-ui text-body whitespace-pre-wrap">{m.text}</p>
                    </Card>
                  </article>
                ))}
              </div>
              {/* semi-lint-allow form-no-guard: each thread keeps its draft; Back and switching threads lose nothing */}
              <form onSubmit={send} className="sticky bottom-0 mt-auto shrink-0 flex items-end gap-2 border-t border-divider bg-app p-card">
                <Textarea
                  aria-label={`Trả lời ${active.customer}`}
                  placeholder="Viết trả lời…"
                  rows={1}
                  autoGrow
                  className="flex-1"
                  value={draft}
                  onChange={(e) => setDrafts((d) => ({ ...d, [active.id]: e.target.value }))}
                />
                <Button type="submit" variant="primary" iconOnly icon="send" aria-label="Gửi" disabled={!draft.trim()} />
              </form>
            </>
          )
        }
      />
    </div>
  );
}
