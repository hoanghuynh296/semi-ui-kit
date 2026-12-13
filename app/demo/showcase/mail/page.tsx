"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  FilterChipRow,
  HintTextarea,
  Item,
  ListReaderLayout,
  NewTag,
  Page,
  ReaderHeader,
  SearchPill,
  SkeletonList,
  StickyContextBar,
  confirmDelete,
  normalizeSearch,
  toast,
  useDetailParam,
  useFilterParams,
  type FilterSpec,
  type HintToken,
} from "@semi/ui";
import { BASE, money, short, total, waits, type Thread } from "../_lib/data";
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

export default function MailPage() {
  const { threads, orders, drafts, setDraft, markRead, archive, reply } = useStore();
  const router = useRouter();
  const [demo, leaveDemo] = useDemoState();
  const detail = useDetailParam();
  const f = useFilterParams(SPECS);
  const [gone, setGone] = useState<string[]>([]);
  const q = f.params.get("q") ?? "";
  const box = f.values.box[0] ?? "all";

  const all = demo === "empty" ? [] : threads.filter((t) => !gone.includes(t.id));
  const needle = normalizeSearch(q);
  const shown = all.filter(
    (t) =>
      (box === "archived" ? t.archived : !t.archived && (box !== "waiting" || waits(t))) &&
      (!needle || normalizeSearch(`${t.name} ${t.subject} ${t.messages.map((m) => m.text).join(" ")}`).includes(needle)),
  );
  const open = all.find((t) => t.id === detail.openId) ?? null;
  const order = open?.orderId ? orders.find((o) => o.id === open.orderId) : undefined;
  const draft = open ? drafts[open.id] ?? "" : "";

  const openId = open?.id;
  useEffect(() => {
    if (openId) markRead(openId);
  }, [openId, markRead]);

  const send = () => {
    if (!open || !draft.trim()) return;
    reply(open.id, draft.trim());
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

  return (
    <Page
      fixed
      title="Thư khách"
      toolbar={
        <StickyContextBar label="Tìm và lọc thư" className={open ? "max-md:hidden" : undefined}>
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
          empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
          list={
            shown.length === 0 ? (
              q || box !== "all" ? (
                <EmptyState
                  variant="no-results"
                  onClearFilters={() => {
                    f.onClear();
                    f.setParams({ q: null });
                  }}
                />
              ) : (
                <EmptyState icon="mail" title="Chưa có thư nào" />
              )
            ) : (
              shown.map((t) => (
                <Item
                  key={t.id}
                  media={<Avatar name={t.name} size="sm" />}
                  title={
                    <>
                      {t.name} {t.unread && <NewTag />}
                    </>
                  }
                  description={t.subject}
                  meta={<span className="tabular-nums">{short(t.messages[t.messages.length - 1].time)}</span>}
                  selected={open?.id === t.id}
                  onClick={() => detail.open(t.id)}
                />
              ))
            )
          }
          reader={
            open && (
              <>
                <ReaderHeader
                  title={open.subject}
                  meta={`${open.name} · ${open.email}`}
                  action={order ? { label: `Đơn ${order.id}`, icon: "bag", onClick: () => router.push(`${BASE}orders/?open=${order.id}`) } : undefined}
                  moreActions={[
                    { label: "Lưu trữ", icon: "folder", hidden: open.archived, onSelect: () => (archive(open.id), detail.close()) },
                    { label: "Xoá thư", icon: "trash", danger: true, onSelect: () => void remove(open) },
                  ]}
                />
                <div className="flex flex-col gap-group p-card">
                  {order && (
                    <p className="text-chrome text-muted tabular-nums">
                      {order.id} · {money(total(order))} · {order.paid ? "đã thu tiền" : "chưa thu tiền"}
                    </p>
                  )}
                  {open.messages.map((m) => (
                    <article key={m.id} className={m.from === "shop" ? "ml-6 sm:ml-12" : "mr-6 sm:mr-12"}>
                      <p className="pb-1 text-chrome text-muted">
                        {m.from === "shop" ? "Gốm Mộc" : open.name} · {m.time}
                      </p>
                      {/* the reader is a card: a message inside takes the next step, or it would not be seen */}
                      <p className="rounded-card bg-card-field p-card text-ui text-body whitespace-pre-wrap">{m.text}</p>
                    </article>
                  ))}
                  <form
                    className="flex flex-col gap-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      send();
                    }}
                  >
                    <HintTextarea
                      key={open.id}
                      label={`Trả lời ${open.name}`}
                      placeholder="Viết trả lời…"
                      className="max-sm:text-input"
                      autoGrow
                      value={draft}
                      onChange={(v) => setDraft(open.id, v)}
                      triggers={[{ char: "/", hint: "để chèn câu mẫu", items: SNIPPETS }]}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button type="button" icon="sparkles" onClick={suggest} disabled={draft.length > 0}>
                        Soạn giúp
                      </Button>
                      <Button type="submit" variant="primary" icon="send" disabled={!draft.trim()}>
                        Gửi
                      </Button>
                    </div>
                  </form>
                </div>
              </>
            )
          }
        />
      )}
    </Page>
  );
}
