# List + reader

A list card beside a reader card (`ListReaderLayout`) with a sticky `ReaderHeader` (the whole title at rest beside [•••] and one main action, one line once the content scrolls). Each panel scrolls independently in `Page fixed` under `AppShell page="fixed"` (a layout shared by routes that scroll differently passes `page` per route) with zero hand-tuned `calc()`. Open item lives in `?open=` (`useDetailParam`) and `RouteHeader` breadcrumbs (`useRecordCrumb`); when the layout is too narrow for the list and a 360px reader (its own width, not the viewport), the reader replaces the list with a Back button, and as a direct child of a `Page` it takes the page's title, search and filters off the screen too. Nothing is preselected.

## When to use

- Mail inboxes, support tickets, chat queues, notification centres or log viewers where people scan a list and read items side by side.

## Use something else when

| Need | Use |
|---|---|
| A table or card grid where opening a record shows a modal overlay | DetailOverlay + useDetailParam |
| A tool with a 380px control panel and live result | WorkspaceLayout |

## Import

```tsx
import { ListReaderLayout, ReaderHeader } from "@semi/ui";
```

## Examples

### Mail inbox (list + reader)

The mail recipe: sender, recipients, time and attachments; reply in the header opens the composer; a send can be undone.

```tsx
"use client";

import { useState } from "react";
import { Attachment, EmptyState, Field, FormActions, Input, Item, ItemGroup, ListReaderLayout, Modal, MultiCombobox, ReaderHeader, Textarea, toast, useDetailParam } from "@semi/ui";

type Mail = { id: string; subject: string; from: string; address: string; time: string; preview: string; paragraphs: string[]; files?: { name: string; size: number; href: string }[] };
type Draft = { heading: string; to: string[]; subject: string; body: string };

const ME = "mua.hang@lamson.vn";
const SENDERS = [
  ["Gia vị Tây Nguyên", "banhang@taynguyen.vn"],
  ["HTX Chư Sê", "lienhe@chuse.vn"],
  ["Hương Quế Yên Bái", "sales@huongque.vn"],
  ["Nông sản Đắk Lắk", "kho@daklak.vn"],
];
// Your files' URLs
const PRICES = "data:text/csv;charset=utf-8,sku,price%0AGM-01,120000";

const MAILS: Mail[] = Array.from({ length: 12 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i} — xác nhận quy cách đóng gói`,
  from: SENDERS[i % 4][0],
  address: SENDERS[i % 4][1],
  time: `${9 + (i % 9)}:${String((i * 13) % 60).padStart(2, "0")}`,
  preview: "Gửi anh chị bảng giá cập nhật theo lô 10 tấn và chứng từ kiểm định mới nhất.",
  paragraphs: Array.from(
    { length: 8 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng và chuẩn bị hồ sơ xuất xưởng.`,
  ),
  files: i === 0 ? [{ name: "bao-gia-quy-4.csv", size: 2_150, href: PRICES }] : undefined,
}));

/** Email is not a chat: it is read from the top (sender, recipients, time, attachments), the reply is in the header and
 *  opens the composer form, and a send can be undone. A chat is `MessageThread` (doc message-thread). */
export default function ListReaderInboxExample() {
  const detail = useDetailParam("mail");
  const [gone, setGone] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const mails = MAILS.filter((m) => !gone.includes(m.id));
  // only what the person picked (?mail=): a preselected first item would open a phone straight on the reader
  const active = mails.find((m) => m.id === detail.openId) ?? null;

  const compose = (heading: string, to: string[], prefix: string) => active && setDraft({ heading, to, subject: `${prefix}: ${active.subject}`, body: "" });
  // a sent mail cannot be recalled: the send is held while "Hoàn tác" shows, and undo brings the form back
  const send = () => {
    const mail = draft;
    setDraft(null);
    toast.undo("Đã gửi thư", () => setDraft(mail), { onCommit: () => {} /* send `mail` here */ });
  };
  const discard = () => {
    const kept = draft;
    setDraft(null);
    if (kept?.body) toast.undo("Đã bỏ thư nháp", () => setDraft(kept));
  };
  const remove = (done: string, id: string) => {
    setGone((g) => [...g, id]);
    detail.close();
    toast.undo(done, () => setGone((g) => g.filter((x) => x !== id)));
  };

  return (
    <div className="h-[440px] flex flex-col min-h-0">
      <ListReaderLayout
        open={active !== null}
        openKey={active?.id}
        recordTitle={active?.subject}
        onClose={detail.close}
        empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
        listLabel="Danh sách thư"
        readerLabel="Nội dung thư"
        list={mails.map((item) => (
          <Item
            key={item.id}
            title={item.subject}
            description={`${item.from} · ${item.preview}`}
            meta={item.time}
            selected={active?.id === item.id}
            onClick={() => detail.open(item.id)}
          />
        ))}
        reader={
          active && (
            <>
              <ReaderHeader
                title={active.subject}
                meta={`${active.from} · ${active.time}`}
                moreActions={[
                  { label: "Chuyển tiếp", icon: "send", onSelect: () => compose("Chuyển tiếp", [], "Fwd") },
                  { label: "Lưu trữ", icon: "folder", onSelect: () => remove("Đã lưu trữ thư", active.id) },
                  { label: "Xoá thư", icon: "trash", danger: true, onSelect: () => remove("Đã xoá thư", active.id) },
                ]}
                action={{ label: "Trả lời", icon: "reply", onClick: () => compose("Trả lời", [active.address], "Re") }}
              />
              <div className="p-4 sm:p-5 flex flex-col gap-3">
                <div className="text-chrome text-muted wrap-anywhere">
                  <p>Từ: {active.address}</p>
                  <p>Đến: {ME}</p>
                </div>
                {active.paragraphs.map((text, idx) => (
                  <p key={idx} className="text-ui text-body">
                    {text}
                  </p>
                ))}
                {active.files && (
                  <ItemGroup label="Tệp đính kèm">
                    {active.files.map((file) => (
                      <Attachment key={file.name} {...file} />
                    ))}
                  </ItemGroup>
                )}
              </div>
            </>
          )
        }
      />
      <Modal
        open={draft !== null}
        onClose={discard}
        title={draft?.heading ?? ""}
        closeOnBackdrop={false}
        footer={<FormActions placement="modal" submitLabel="Gửi" disabled={!draft?.to.length} onCancel={discard} onSubmit={send} />}
      >
        {draft && (
          <>
            <Field label="Đến" required>
              <MultiCombobox freeEntry value={draft.to} onChange={(to) => setDraft({ ...draft, to })} options={SENDERS.map(([label, value]) => ({ value, label }))} />
            </Field>
            <Field label="Tiêu đề">
              <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            </Field>
            <Field label="Nội dung">
              <Textarea rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </Field>
          </>
        )}
      </Modal>
    </div>
  );
}
```

### A chat with a customer

The customer's name as the title (large on a phone), a MessageThread; ChatComposer sticky at the bottom of the reader, with / snippets and "Soạn giúp" while empty.

```tsx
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
```

### The reply box in an app

`Page fixed` under `AppShell page="fixed"`: on a phone the thread is a screen and only the box rises over the keyboard.

```tsx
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
```

### In a fixed AppShell (page="fixed" + Page fixed)

Full-height list + reader: `AppShell page="fixed"` with `Page layout="two-column" fixed` (zero calc()). Full screen at /demo/list-reader/.

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, EmptyState, Item, ListReaderLayout, Page, ReaderHeader, SearchPill, StickyContextBar, SubNav, toast, useDetailParam, type SubNavSection } from "@semi/ui";

type Thread = { id: string; subject: string; from: string; time: string; paragraphs: string[] };

const THREADS: Thread[] = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : i === 1
        ? // a subject longer than 3 lines: clamped, the chevron beside it shows it in full (#196)
          "Hợp đồng khung cung cấp quế và hồi sấy khô năm 2027: điều khoản giá theo quý, lịch giao container tại cảng Cát Lái, thanh toán L/C trả ngay cho lô đầu tiên, bảo hiểm hàng hoá trong suốt hành trình và kiểm định chất lượng tại kho"
        : `Trao đổi đơn hàng #${1040 + i} — xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  time: `${9 + (i % 9)}:${String((i * 13) % 60).padStart(2, "0")}`,
  paragraphs: Array.from(
    { length: 18 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng và chuẩn bị hồ sơ xuất xưởng.`,
  ),
}));

/** Full-height ListReaderLayout: AppShell page="fixed" + Page layout="two-column" fixed, the pair of a fixed screen (zero calc()). A layout shared with scrolling routes passes `page` per route. */
export default function ListReaderInShell() {
  const detail = useDetailParam("open");
  const [folder, setFolder] = useState("inbox");
  const active = THREADS.find((t) => t.id === detail.openId) ?? null;
  const [q, setQ] = useState("");
  const needle = q.trim().toLocaleLowerCase("vi");
  const shown = THREADS.filter((t) => `${t.subject} ${t.from}`.toLocaleLowerCase("vi").includes(needle));

  const sections: SubNavSection[] = [
    {
      label: "Thư mục",
      items: [
        { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: THREADS.length },
        { id: "sent", label: "Đã gửi", icon: "send" },
        { id: "archive", label: "Lưu trữ", icon: "folder" },
      ],
    },
  ];

  return (
    <AppShell
      page="fixed"
      productName="Sales Hub"
      logoIcon="mail"
      activeId="inbox"
      sections={[
        {
          items: [
            { id: "inbox", label: "Hộp thư", icon: "mail", href: "/demo/list-reader/" },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: "/demo/list-reader/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page
        layout="two-column"
        fixed
        subNav={<SubNav sections={sections} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
        title="Hộp thư"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast.info("Soạn thư mới")}>
            Soạn thư
          </Button>
        }
        // the list's search and filters sit where every list page has them: above both panes, never inside one
        // from md the bar is drawn at the top of the list panel: beside a mail, the search is the list's
        toolbar={
          <StickyContextBar label="Tìm thư">
            <SearchPill value={q} onChange={setQ} label="Tìm thư" placeholder="Tìm tiêu đề, người gửi…" focusKey="/" />
          </StickyContextBar>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          recordTitle={active?.subject}
          onClose={detail.close}
          empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={shown.map((item) => (
            <Item
              key={item.id}
              title={item.subject}
              description={item.from}
              meta={item.time}
              selected={active?.id === item.id}
              onClick={() => detail.open(item.id)}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  title={active.subject}
                  meta={`${active.from} · ${active.time}`}
                  moreActions={[
                    { label: "Chuyển tiếp", icon: "send", onSelect: () => toast.info("Chuyển tiếp") },
                    { label: "Lưu trữ", icon: "folder", onSelect: () => toast.info("Đã lưu trữ") },
                  ]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => toast.info("Mở form soạn thư") }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                </div>
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
```

### Hide the list and the sub-nav

hideList (1.5.0+): a toggle in the pane that stays, Alt / ⌥ + \; the SubNav beside it collapses to a rail (Alt / ⌥ + [).

```tsx
"use client";

import { useState } from "react";
import { AppShell, Button, EmptyState, Item, ListReaderLayout, Page, ReaderHeader, SubNav, Textarea, toast, type SubNavSection } from "@semi/ui";

const THREADS = Array.from({ length: 24 }, (_, i) => ({
  id: `m-${i + 1}`,
  subject:
    i === 0
      ? "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4 và lịch giao container tại cảng Cát Lái"
      : `Trao đổi đơn hàng #${1040 + i}, xác nhận quy cách đóng gói`,
  from: ["Gia vị Tây Nguyên", "HTX Chư Sê", "Hương Quế Yên Bái", "Nông sản Đắk Lắk"][i % 4],
  paragraphs: Array.from(
    { length: 9 },
    (_, p) =>
      `Đoạn ${p + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00 để bộ phận kho giữ hàng.`,
  ),
}));

const SECTIONS: SubNavSection[] = [
  {
    label: "Thư mục",
    items: [
      { id: "inbox", label: "Hộp thư đến", icon: "inbox", meta: THREADS.length },
      { id: "sent", label: "Đã gửi", icon: "send" },
      { id: "archive", label: "Lưu trữ", icon: "folder" },
    ],
  },
];

/** A long mail gets the room: hideList hides the list (Alt / ⌥ + \), the SubNav collapses to a rail by itself (Alt / ⌥ + [). */
export default function ListReaderHidePanes() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [folder, setFolder] = useState("inbox");
  const active = THREADS.find((t) => t.id === openId) ?? null;

  return (
    <AppShell
      page="fixed"
      productName="Sales Hub"
      logoIcon="mail"
      activeId="inbox"
      sections={[
        {
          items: [
            { id: "inbox", label: "Hộp thư", icon: "mail", href: "/demo/list-reader/" },
            { id: "orders", label: "Đơn hàng", icon: "bag", href: "/demo/list-reader/" },
          ],
        },
      ]}
      header={{ account: { name: "Hoàng Huỳnh", detail: "Quản trị" } }}
    >
      <Page
        layout="two-column"
        fixed
        subNav={<SubNav sections={SECTIONS} activeId={folder} onSelect={setFolder} label="Thư mục hộp thư" />}
        title="Hộp thư của bộ phận thu mua"
        actions={
          <Button variant="inverse" icon="plus" onClick={() => toast.info("Soạn thư mới")}>
            Soạn thư
          </Button>
        }
      >
        <ListReaderLayout
          open={active !== null}
          openKey={active?.id}
          onClose={() => setOpenId(null)}
          hideList
          empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
          listLabel="Danh sách thư"
          readerLabel="Nội dung thư"
          list={THREADS.map((item) => (
            <Item
              key={item.id}
              title={item.subject}
              description={item.from}
              selected={active?.id === item.id}
              onClick={() => setOpenId(item.id)}
            />
          ))}
          reader={
            active && (
              <>
                <ReaderHeader
                  title={active.subject}
                  meta={active.from}
                  moreActions={[
                    { label: "Lưu trữ", icon: "folder", onSelect: () => toast.info("Đã lưu trữ") },
                    { label: "Đóng thư", icon: "close", onSelect: () => setOpenId(null) },
                  ]}
                  action={{ label: "Trả lời", icon: "send", onClick: () => toast.info("Mở form soạn thư") }}
                />
                <div className="p-4 sm:p-5 flex flex-col gap-3 max-w-3xl">
                  {active.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-ui text-body">
                      {p}
                    </p>
                  ))}
                  <Textarea aria-label="Trả lời nhanh" rows={2} />
                </div>
              </>
            )
          }
        />
      </Page>
    </AppShell>
  );
}
```

## API

### ListReaderLayout

List + reader layout (#149, #118): a list card on the left and a reader card on the right, each its own independent
scroll container (`overflow-y-auto overscroll-contain`), filling the remaining height of a fixed screen (`AppShell page="fixed"`
and `<Page fixed>` together, a pair; a layout shared by routes that scroll differently passes `page` per route) with zero hand-tuned `calc()`. Drive `open` and `onClose` from `useDetailParam()` (`?open=`, Back
closes); `recordTitle` tells the shell a record is open (the phone's record screen); it is not a breadcrumb: the trail never
names a record opened in a reader (`useRecordCrumb` is for a record that is a route of its own).
When the layout itself is narrower than the list + 16px + a 360px reader (a container query, not the viewport: a rail,
a sub-nav or a side panel all count), opening an item swaps the reader in place of the list (with `ReaderHeader`'s
Back button), so the reader never drops below 360px (#188). As a direct child of a `Page` body it then also takes the
page's header (title, actions, search, filters) off the screen, until Back. On a phone the record is then a screen of
its own: edge to edge down to the tab bar, without the card.
Pick nothing for the person: `open` comes from the URL (`useDetailParam`), never a preselected first item, which would
open a phone straight on the reader; side by side the reader shows `empty`.
From 768px a `StickyContextBar` of the page (its `SearchPill`, filters and sort) is drawn at the top of the list panel,
since the reader beside it would make a search in the header ambiguous; the page writes nothing for it. A list hidden by
an open record takes it along.
On a phone (below 664px) a fixed page with this layout scrolls as one, under `AppShell`: the title scrolls away, a
`StickyContextBar` in `toolbar` sticks at the top and the rows run down to the tab bar. Nothing to write for it.
Under a `StickyContextBar` (a scrolling page) the layout stays in the page's one scroller: the list flows in it and,
side by side, the reader sticks (under a bar over the layout; at the top when the bar is in the list panel) and scrolls on
its own, so the bar sticks natively. On a fixed page (here: the card stays and
the list pane scrolls) the bar is stuck while the list is scrolled, at every width from 664px; nothing to write.
The panel sticks the moment the bar sticks and always ends at the bottom of the view, before and after (its room is a scroll-driven
animation from where it sits to the bottom of the view).

| Prop | Type | Default | Description |
|---|---|---|---|
| `list` * | `React.ReactNode` |  | List items (e.g. `Item` rows with `selected={openId === id}`). Scrolls inside the list card. |
| `reader` * | `React.ReactNode` |  | The open record (`<ReaderHeader … />` + body). Shown when `open` is true. |
| `open` * | `boolean` |  | True while an item is open (`openId !== null` from `useDetailParam()`). Never preselect an item: see above. |
| `openKey` | `null \| string` |  | Identifier of the open item (resets reader scroll to top when switching items). |
| `onClose` | `() => void` |  | Close handler (`useDetailParam().close`, wired to `ReaderHeader`'s Back button while the reader replaces the list). |
| `recordTitle` | `null \| string` |  | The open record's name, while `open` is true: the shell knows a record is on screen (a phone's record screen has its own header). It is not a breadcrumb. |
| `empty` | `React.ReactNode` |  | Empty state shown in the reader card, while list and reader sit side by side, when no item is open. |
| `listWidth` | `'sm' \| 'md' \| 'lg'` | `"md"` | Width of the list card side by side: `"sm"` 288px, `"md"` 352px (default), `"lg"` 400px. Side by side from 664 / 728 / 776px of layout width. |
| `hideList` | `boolean \| PaneHideOptions` | `false` | Lets people hide the list while it sits beside an open record (1.5.0+): a toggle at the start of the reader (in `ReaderHeader`, or in a row of its own without one) and Alt / ⌥ + `\`. The toggle brings the list back; with nothing open the list always shows, and the next opening hides it again. While the reader replaces the list (narrow) there is no toggle. Pass options to start hidden, to remember the choice or to turn the shortcut off. |
| `listLabel` | `string` |  | Accessible name of the list region (default locale `listLabel`). |
| `readerLabel` | `string` |  | Accessible name of the reader region (default locale `readerLabel`). |
| `className` | `string` |  | Classes of the outer element (`data-list-reader`, the container the split is measured on): size and placement. |
| `gridClassName` | `string` |  | Classes of the inner grid that holds the two panes (gap, columns). Before 1.1 `className` landed here. |

### ReaderHeader

Sticky header of a detail panel (general pattern for mail, tickets, chat; C-180): one row of fixed height that never
resizes while the body scrolls.
- Left: Back button while the reader replaces the list (wired automatically from `ListReaderLayout`'s `onClose`;
  below `lg` with your own `onBack`).
- Right: `[•••]` `Menu` (all secondary / overflow actions) then one main `action`, top right, both buttons at
  identical `md` (`h-control`) height.
- At rest the whole `title` is between them, on their row, however long (no line limit), with `meta` under it and the
  `state` mark beside it; its further lines go down into the body.
- Once the body scrolls, the row turns solid and shows the title and `meta`, one line each, cut with … (a crossfade;
  none under reduced motion). The row stays stuck (`sticky top-0 z-sticky bg-app`). A thread that opens at its newest
  message starts this way.
- In a narrow panel (the title would get less than 240px beside a labelled `action`) the object form of `action`
  draws its `icon` alone, its `label` still its name and tooltip; without an `icon` it moves into `•••`. A custom
  element keeps its own size.
- It renders two siblings, the row and the title under it, so put it straight into the element that scrolls, with no
  `gap` or `space-y-*` in that element.
- On a phone (below md) the row holds Back, `•••` and the main action; `title` (large) and `meta` are under it, and
  move into it once they have scrolled away. For a conversation with a customer pass their name as `title`: it is the
  large title at the top of the thread.

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` * | `React.ReactNode` |  | Subject or record title (a thread: the customer's name). Whole at rest, however long: from md beside the actions, below md large under the header's row. Once the body scrolls, one line in the header. |
| `state` | `RecordState` |  | The record's state (a ticket, an order): its icon beside the title, also in the header once scrolled past. Give the state row in the body (a `Badge`) the same tone, icon and word. |
| `meta` | `React.ReactNode` |  | Optional quiet meta line directly under the title (sender and time, channel, ticket id). |
| `action` | `ReaderMainAction \| React.ReactNode` |  | The one main action on the right (e.g. Trả lời / Reply), or a custom button element at `size="md"`. |
| `moreActions` | `MenuItem[]` |  | Every other reader action (Chuyển tiếp, Lưu trữ, Đóng ticket, Xoá…) goes into this `•••` Menu. |
| `moreLabel` | `string` |  | Accessible name of the `•••` menu (default locale `moreActions`). |
| `onBack` | `() => void` |  | Back handler (defaults to the enclosing `ListReaderLayout`'s `onClose`). Inside a `ListReaderLayout` the button shows while the reader replaces the list; outside one, below `lg`. |
| `backLabel` | `string` |  | Accessible name of the phone Back button (default locale `backToList`). |
| `headingLevel` | `1 \| 2 \| 3` | `2` | Heading level for the reader title (default 2: the page `h1` sits above). |
| `className` | `string` |  |  |

## Accessibility

- List and reader are named <section> landmarks; the open item marks aria-current="true" on its row; while the reader replaces the list (narrow layout) the Back button returns to the list and closes ?open=.
- ReaderHeader keeps [•••] and the main action at the top right at identical height with every secondary action inside •••; a narrow panel's icon-only main action keeps its label as name and tooltip, and the scrolled header's copy of the title is hidden from assistive technology (one heading).
- `hideList` (1.5.0+): one toggle in the reader hides and brings back the list, so focus stays on it; its name says what it does now (Ẩn / Hiện danh sách). A hidden list is out of the tab order. Hidden by the shortcut from inside the list, focus moves to the toggle; closing the record shows the list and focuses its row.

## Notes

- **Its search is the list's (round 114d, F1).** Write `StickyContextBar` + `SearchPill` (and filters) in `Page toolbar`: from 768px Semi draws the bar at the top of the list panel, the panel's width, so a search never reads as "find in this mail". Only the search leaves on a scroll down; a list hidden by an open record takes it along. Nothing to write.
- On a phone (below 664px, under AppShell) a `Page fixed` with this layout scrolls as one, as any list page: the title scrolls away, a `StickyContextBar` in `toolbar` sticks at the top and the rows run down to the tab bar; a record is a screen of its own and Back returns to the list's place. Nothing to write; wide screens keep independent panes.
- On a phone (below md) `ReaderHeader` is one sticky row, Back, then ⋯ and the main action at the top right; `title` (large) and `meta` are under it and move into the row, one line each, once scrolled away. In a chat the `title` is the person's name. Nothing to write.
- General pattern for every list + reader (mail, tickets, chat): [•••] plus one main action at the top right, the whole title beside them at rest, one line with … once the content scrolls; every other action goes into •••. Give `action` an `icon`: in a narrow panel it is drawn alone (without one the action moves into •••). `ReaderHeader` is the first thing in the reader, with no `gap` between it and the body.
- In a two-column Page, choosing another SubNav item closes the open record and drops its history entry by itself: write no `close()` in `onSelect`. `close()` keeps the item shown.
- Open only what the person picked (`?open=`): never preselect the first item, which opens a phone straight on the reader. Side by side the reader shows `empty`.
- Email, tickets written as documents and other long reading are not chats (the inbox example): large title with sender and time, then recipients, the text and `Attachment`s, read from the top; "Trả lời" is the header's main action and opens the composer form (reply all, forward, new mail too), never a box under the text; a send is `toast.undo` holding it until `onCommit`.
- A chat in the reader is `MessageThread` + `ThreadMessage` (doc message-thread): it opens at the newest message, never past its start.
- The list's rows are one line each (`Item truncate`, on by default here): a long subject or message is cut with an ellipsis.
- A chat's reply box is `ChatComposer sticky`, the last child of the reader: one box with send inside, `emptyAction` ("Soạn giúp") in send's place while it is empty, `triggers` for / snippets; never a `Textarea` beside a button. On a phone with the keyboard up only the box rises: the reader's header stays and the messages scroll. A chat has no "Trả lời" action in its header: one way to start one job.
- `recordTitle` (the open record's name) tells the shell a record is open (a phone's record screen has its own header); it is not a breadcrumb: the route header's trail never names a record opened in a reader (round 114c, E8). A record that is a route of its own uses `useRecordCrumb`.
- Inside Page two-column with a SubNav, the SubNav gives way first (from md a trigger in the route header, after the title, that opens the SubNav's items as a dropdown list; on a phone the SubNav is the list screen and a folder opens its list) before the reader replaces the list.
- `hideList` (1.5.0+, off by default) for long records: a toggle at the start of the reader and Alt / ⌥ + \ (by key position; ignored in fields, while composing, in popovers, menus and open selects, while a dialog elsewhere is open, and when the app took the key; with several layouts the one that holds the focus takes it). Only while list and reader sit side by side. Not remembered unless `storageKey` is set: the choice is read after mount, so a hard load then shifts once. With nothing open the list always shows; the next opening hides it again.
- Keep `ReaderHeader` rendered while a record loads: the toggle sits in it, and in a row of its own only without one.
- A thread or record with a state (open ticket, shipped order) passes `ReaderHeader state`: its icon beside the title, also once scrolled away; the body keeps the state row.

<!-- GENERATED by scripts/build-docs.mjs from examples/list-reader/ and the types in src/ -->
