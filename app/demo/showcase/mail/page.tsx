"use client";

import { useEffect, useState } from "react";
import {
  Avatar,
  Button,
  ChatComposer,
  CustomSelect,
  EmptyState,
  ErrorState,
  Field,
  FilterChipRow,
  FormActions,
  HintTextarea,
  IconTile,
  Item,
  ListReaderLayout,
  MessageThread,
  Modal,
  MultiCombobox,
  NewTag,
  Page,
  Pagination,
  ReaderHeader,
  SearchPill,
  SkeletonList,
  StickyContextBar,
  SubNav,
  ThreadMessage,
  confirmDelete,
  normalizeSearch,
  toast,
  useDetailParam,
  useFilterParams,
  usePagedList,
  type FilterSpec,
  type HintToken,
  type SubNavSection,
} from "@semi/ui";
import { Logo } from "@semi/ui/logos";
import { ChannelMark } from "../_components/ChannelMark";
import { BASE, CUSTOMERS, OUTBOUND, SOURCE, money, short, total, waits, type Source, type Thread } from "../_lib/data";
import { useDemoState, useStore } from "../_lib/store";

const SPECS: (FilterSpec & { key: "box" })[] = [
  {
    key: "box",
    label: "Hộp thư",
    kind: "single",
    clearValue: "all",
    options: [
      { value: "all", label: "Tất cả" },
      { value: "waiting", label: "Chờ trả lời" },
      { value: "archived", label: "Lưu trữ" },
    ],
  },
];

/** Answers used often: typed as "/" in the reply. */
const SNIPPETS: HintToken[] = [
  { value: "/giao", insert: "Đơn được gửi trong hôm nay, nội thành 1–2 ngày, tỉnh khác 3–4 ngày ạ.", label: "Thời gian giao", icon: "truck" },
  { value: "/doi", insert: "Shop đổi mới miễn phí cho hàng sứt vỡ trong 7 ngày. Anh chị gửi giúp em một ảnh chỗ sứt nhé.", label: "Đổi hàng vỡ", icon: "refresh" },
  { value: "/si", insert: "Đơn từ 30 bộ shop chiết khấu 12%, từ 60 bộ chiết khấu 15%. In logo lên hộp thêm 8.000 ₫ mỗi hộp.", label: "Giá đặt số lượng", icon: "tag" },
];

const TRIGGERS = [{ char: "/", hint: "để chèn câu mẫu", items: SNIPPETS }];

const SOURCES = Object.keys(SOURCE) as Source[];
const PAGE_SIZE = 25;

/** Where a message came from, at a glance: the company's logo, or an icon for the shop's own website and mail. */
function SourceMark({ source }: { source: Source }) {
  const { mark, label } = SOURCE[source];
  // the row's only word for its source is this mark: it carries the name
  return "logo" in mark ? (
    <Logo name={mark.logo} size="md" title={label} />
  ) : (
    <IconTile name={mark.icon} size="sm" title={label} />
  );
}

export default function MailPage() {
  const { threads, orders, drafts, setDraft, markRead, archive, reply, retry, startThread } = useStore();
  const [demo, leaveDemo] = useDemoState();
  const detail = useDetailParam();
  const f = useFilterParams(SPECS);
  const [gone, setGone] = useState<string[]>([]);
  const q = f.params.get("q") ?? "";
  const box = f.values.box[0] ?? "all";
  // the inbox people look at: one source or all of them; the URL (`?sub=`) is the page's
  const [src, setSrc] = useState<Source | "all">("all");
  const [writing, setWriting] = useState(false);
  // kept while the dialog is closed: typed work is never lost
  const [newMessage, setNewMessage] = useState(EMPTY_NEW);

  const all = demo === "empty" ? [] : threads.filter((t) => !gone.includes(t.id));
  const needle = normalizeSearch(q);
  const shown = all.filter(
    (t) =>
      (src === "all" || t.source === src) &&
      (box === "archived" ? t.archived : !t.archived && (box !== "waiting" || waits(t))) &&
      (!needle || normalizeSearch(`${t.name} ${t.subject} ${t.messages.map((m) => m.text).join(" ")}`).includes(needle)),
  );
  const paged = usePagedList({ rows: shown, pageSize: PAGE_SIZE, resetKey: JSON.stringify([q, box, src]), id: "customer-mail" });
  const open = all.find((t) => t.id === detail.openId) ?? null;
  const order = open?.orderId ? orders.find((o) => o.id === open.orderId) : undefined;
  const draft = open ? drafts[open.id] ?? "" : "";

  const openId = open?.id;
  useEffect(() => {
    if (openId) markRead(openId);
  }, [openId, markRead]);

  const send = (text: string) => {
    if (!open) return;
    reply(open.id, text);
    setDraft(open.id, "");
  };

  const suggest = () => {
    if (!open) return;
    const hello = `Chào ${open.name}, `;
    const body = /giao|kịp/i.test(open.subject)
      ? "đơn của mình shop gửi ngay trong hôm nay, dự kiến đến Đà Nẵng ngày 16/12, kịp trước thứ Sáu ạ."
      : /sứt|vỡ/i.test(open.subject)
        ? "shop xin lỗi vì chiếc đĩa bị sứt. Em gửi bù một chiếc mới trong hôm nay, mình không cần trả lại chiếc cũ ạ."
        : /báo giá/i.test(open.subject)
          ? "60 bộ bát đĩa gia đình được chiết khấu 15%, còn 1.003.000 ₫ một bộ; in logo lên hộp thêm 8.000 ₫. Shop giao được trước 15/01 ạ."
          : "Gốm Mộc đã nhận được thư, em kiểm tra và báo lại mình trong hôm nay ạ.";
    setDraft(open.id, hello + body);
  };

  const remove = async (t: Thread) => {
    if (!(await confirmDelete({ name: `thư của ${t.name}` }))) return;
    setGone((g) => [...g, t.id]);
    detail.close();
    toast.undo("Đã xoá thư", () => setGone((g) => g.filter((id) => id !== t.id)));
  };

  const waiting = (source?: Source) => all.filter((t) => waits(t) && (!source || t.source === source)).length || undefined;
  const sections: SubNavSection[] = [
    { items: [{ id: "all", label: "Tất cả nguồn", icon: "inbox", meta: waiting() }] },
    {
      label: "Nguồn",
      // the same marks as the rows: a company's logo, else an icon
      items: SOURCES.map((id) => {
        const { label, mark } = SOURCE[id];
        return { id, label, meta: waiting(id), ...("logo" in mark ? { leading: <Logo name={mark.logo} size="sm" /> } : { icon: mark.icon }) };
      }),
    },
  ];

  const sendNew = (to: { name: string; contact: string; source: Source }, text: string) => {
    setWriting(false);
    const id = startThread(to, text);
    setNewMessage(EMPTY_NEW);
    // the list follows the message
    if (src !== "all") setSrc(to.source);
    detail.open(id);
  };

  return (
    <>
      <Page
        layout="two-column"
        fixed
        title="Thư khách"
        subNav={<SubNav sections={sections} activeId={src} onSelect={(id) => setSrc(id as Source | "all")} label="Nguồn thư" />}
        // an empty inbox offers the same action in its place: one at a time
        actions={
          all.length === 0 ? undefined : (
            <Button variant="inverse" icon="plus" onClick={() => setWriting(true)}>
              Tin nhắn mới
            </Button>
          )
        }
        toolbar={
          <StickyContextBar label="Tìm và lọc thư">
            <SearchPill value={q} onChange={(v) => f.setParams({ q: v || null }, "replace")} label="Tìm thư" placeholder="Tìm khách, tiêu đề…" focusKey="/" />
            <FilterChipRow inline filters={f.filters} onChange={f.onChange} onClear={f.onClear} />
          </StickyContextBar>
        }
      >
        {demo === "loading" ? (
          <SkeletonList rows={5} avatar />
        ) : demo === "error" ? (
          <ErrorState message="Không tải được hộp thư." onRetry={leaveDemo} />
        ) : (
          <ListReaderLayout
            open={open !== null}
            openKey={open?.id}
            recordTitle={open?.name}
            onClose={detail.close}
            listLabel="Danh sách thư"
            readerLabel="Nội dung thư"
            empty={<EmptyState icon="comment" title="Chọn một thư để đọc" />}
            list={
              shown.length === 0 ? (
                // the source is a place, as a mail folder is: clearing filters stays in it
                q || box !== "all" ? (
                  <EmptyState
                    variant="no-results"
                    onClearFilters={() => {
                      f.onClear();
                      f.setParams({ q: null });
                    }}
                  />
                ) : (
                  <EmptyState
                    icon="comment"
                    title="Chưa có thư nào"
                    action={
                      all.length === 0 ? (
                        <Button variant="inverse" icon="plus" onClick={() => setWriting(true)}>
                          Tin nhắn mới
                        </Button>
                      ) : undefined
                    }
                  />
                )
              ) : (
                <>
                  {paged.rows.map((t) => (
                  <Item
                    key={t.id}
                    // inside one source its mark would repeat on every row: the person instead
                    media={src === "all" ? <SourceMark source={t.source} /> : <Avatar name={t.name} size="sm" />}
                      title={t.name}
                    badge={t.unread ? <NewTag /> : undefined}
                    description={t.subject}
                    meta={<span className="tabular-nums">{t.messages[t.messages.length - 1].status === "failed" ? "Chưa gửi" : short(t.messages[t.messages.length - 1].time) || "Đang gửi…"}</span>}
                    selected={open?.id === t.id}
                    onClick={() => detail.open(t.id)}
                  />
                  ))}
                  <Pagination {...paged.pager} className="justify-center p-card" />
                </>
              )
            }
            reader={
              open && (
                <>
                  <ReaderHeader
                    // a thread with a customer is named after them
                    title={open.name}
                    meta={
                      <span className="inline-flex items-center gap-2">
                        <ChannelMark source={open.source} />
                        {/* a number or an address is worth reading; a profile name repeats the title */}
                        {/[@\d]/.test(open.contact) ? `${open.contact} · ${open.subject}` : open.subject}
                      </span>
                    }
                    action={
                      order && (
                        // quiet: the view's main action is send, in the reply box
                        <Button href={`${BASE}orders/?open=${order.id}`} icon="bag">
                          Đơn {order.id}
                        </Button>
                      )
                    }
                    moreActions={[
                      { label: "Lưu trữ", icon: "archive", hidden: open.archived, onSelect: () => (archive(open.id), detail.close()) },
                      { label: "Xoá thư", icon: "trash", danger: true, onSelect: () => void remove(open) },
                    ]}
                  />
                  {order && (
                    <p className="px-card pt-card text-chrome text-muted tabular-nums">
                      {money(total(order))} · {order.paid ? "đã thu tiền" : "chưa thu tiền"}
                    </p>
                  )}
                  {/* the customer's name is the title: no message needs to name its sender */}
                  <MessageThread label={`Trò chuyện với ${open.name}`}>
                    {open.messages.map((m) => (
                      <ThreadMessage key={m.id} own={m.from === "shop"} time={m.time || undefined} status={m.status} onRetry={() => retry(open.id, m.id)}>
                        {m.text}
                      </ThreadMessage>
                    ))}
                  </MessageThread>
                  <ChatComposer
                    key={open.id}
                    sticky
                    value={draft}
                    onChange={(v) => setDraft(open.id, v)}
                    onSend={send}
                    ariaLabel={`Trả lời ${open.name} qua ${SOURCE[open.source].label}`}
                    placeholder="Viết trả lời, / chèn mẫu"
                    triggers={TRIGGERS}
                    emptyAction={{ icon: "sparkles", label: "Soạn giúp", onClick: suggest }}
                  />
                </>
              )
            }
          />
        )}
      </Page>
      <NewMessage
        open={writing}
        onClose={() => setWriting(false)}
        value={newMessage}
        onChange={setNewMessage}
        threads={threads}
        initialSource={src === "all" ? undefined : src}
        onSend={sendNew}
      />
    </>
  );
}

type NewMessageValue = { customer: string; source: Source | ""; text: string };
const EMPTY_NEW: NewMessageValue = { customer: "", source: "", text: "" };

/** How a source reaches a customer: the address they used there before, else what the shop knows of them. */
function contactOn(name: string, source: Source, threads: Thread[]) {
  const before = threads.find((t) => t.name === name && t.source === source);
  if (before) return before.contact;
  const c = CUSTOMERS.find((x) => x.name === name);
  return source === "zalo" ? c?.phone ?? "" : source === "email" ? c?.email ?? "" : name;
}

function NewMessage({
  open,
  onClose,
  value,
  onChange,
  threads,
  initialSource,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  value: NewMessageValue;
  onChange: (v: NewMessageValue) => void;
  threads: Thread[];
  initialSource?: Source;
  onSend: (to: { name: string; contact: string; source: Source }, text: string) => void;
}) {
  const [tried, setTried] = useState(false);
  const names = [...new Set([...CUSTOMERS.map((c) => c.name), ...threads.map((t) => t.name)])];
  // the source they wrote on last, else the inbox being looked at, else Zalo
  const usual = (name: string): Source => {
    const last = threads.find((t) => t.name === name && OUTBOUND.includes(t.source))?.source;
    return last ?? (initialSource && OUTBOUND.includes(initialSource) ? initialSource : "zalo");
  };
  const source = value.source || (value.customer ? usual(value.customer) : initialSource && OUTBOUND.includes(initialSource) ? initialSource : "zalo");
  const reachable = OUTBOUND.filter((s) => !value.customer || contactOn(value.customer, s, threads));
  const contact = value.customer ? contactOn(value.customer, source, threads) : "";
  const errors = {
    customer: tried && !value.customer ? "Chọn khách nhận tin" : undefined,
    text: tried && !value.text.trim() ? "Viết nội dung tin nhắn" : undefined,
  };
  const close = () => {
    setTried(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Tin nhắn mới"
      closeOnBackdrop={false}
      footer={
        <FormActions
          placement="modal"
          onCancel={close}
          submitLabel="Gửi"
          onSubmit={() => {
            setTried(true);
            if (!value.customer || !value.text.trim() || !contact) return;
            setTried(false);
            onSend({ name: value.customer, contact, source }, value.text.trim());
          }}
        />
      }
    >
      <div className="flex flex-col gap-stack">
        <Field label="Khách hàng" required error={errors.customer}>
          <MultiCombobox
            single
            value={value.customer ? [value.customer] : []}
            onChange={([customer = ""]) => onChange({ ...value, customer, source: "" })}
            options={names.map((n) => ({ value: n, label: n }))}
            placeholder="Chọn khách…"
            searchPlaceholder="Tìm tên khách…"
          />
        </Field>
        <Field label="Gửi qua" hint={contact ? `Tới ${contact}` : undefined}>
          <CustomSelect
            variant="field"
            iconsInList
            value={source}
            onChange={(v) => onChange({ ...value, source: v as Source })}
            options={reachable.map((s) => ({ value: s, label: SOURCE[s].label, icon: <ChannelMark source={s} /> }))}
          />
        </Field>
        <Field label="Nội dung" required error={errors.text}>
          <HintTextarea
            placeholder="Viết tin nhắn…"
            className="max-sm:text-input"
            autoGrow
            value={value.text}
            onChange={(text) => onChange({ ...value, text })}
            triggers={TRIGGERS}
          />
        </Field>
      </div>
    </Modal>
  );
}
