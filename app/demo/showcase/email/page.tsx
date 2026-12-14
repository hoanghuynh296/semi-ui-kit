"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Attachment,
  Avatar,
  Button,
  ChatComposer,
  EmptyState,
  ErrorState,
  FilterChipRow,
  Icon,
  Item,
  ItemGroup,
  ListReaderLayout,
  MessageThread,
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
  useListSelection,
  usePagedList,
  type FilterSpec,
  type ListSelection,
  type MenuItem,
  type SubNavSection,
} from "@semi/ui";
import { Logo } from "@semi/ui/logos";
import {
  IN_VIEW,
  MANY,
  SHOP,
  VIEWS,
  contact,
  counterpart,
  fileSize,
  isEmail,
  last,
  nameOf,
  whenLong,
  whenShort,
  type Conversation,
  type Mail,
  type View,
} from "../_lib/email";
import { replyFields, useMailbox } from "../_lib/mailbox";
import { useDemoState } from "../_lib/store";

const SPECS: (FilterSpec & { key: "unread" | "files" })[] = [
  { key: "unread", label: "Chưa đọc", icon: "mail", kind: "switch" },
  { key: "files", label: "Có tệp đính kèm", icon: "paperclip", kind: "switch" },
];
const PAGE_SIZE = 25;

/** A company's logo when it has one, else its initials. */
function Who({ email }: { email: string }) {
  const logo = contact(email)?.logo;
  return logo ? <Logo name={logo} size="sm" /> : <Avatar name={nameOf(email)} size="sm" />;
}

const names = (list: string[]) => list.map(nameOf).join(", ");

export default function EmailPage() {
  const box = useMailbox();
  const [demo, leaveDemo] = useDemoState();
  const detail = useDetailParam();
  const f = useFilterParams(SPECS);
  const sel = useListSelection();
  const q = f.params.get("q") ?? "";
  // the folder; the URL (`?sub=`) is the page's
  const [view, setFolder] = useState<View>("inbox");

  const all = demo === "empty" ? [] : demo === "many" ? [...box.conversations, ...MANY] : box.conversations;
  const drafts = demo === "empty" ? [] : box.drafts;
  const needle = normalizeSearch(q);
  const filtered = Boolean(q || f.values.unread.length || f.values.files.length);

  const rows = useMemo(() => {
    if (view === "drafts") return [];
    return all
      .filter(
        (c) =>
          IN_VIEW[view](c) &&
          (!f.values.unread.length || c.unread) &&
          (!f.values.files.length || c.mails.some((m) => m.attachments.length)) &&
          (!needle ||
            normalizeSearch(
              `${c.subject} ${c.mails.map((m) => `${nameOf(m.from)} ${m.from} ${names(m.to)} ${m.text} ${m.attachments.map((a) => a.name).join(" ")}`).join(" ")}`,
            ).includes(needle)),
      )
      .sort((a, b) => last(b).at.localeCompare(last(a).at));
  }, [all, view, f.values, needle]);
  const draftRows = drafts.filter((d) => !needle || normalizeSearch(`${d.subject} ${names(d.to)} ${d.text}`).includes(needle));

  const paged = usePagedList({ rows, pageSize: PAGE_SIZE, resetKey: JSON.stringify([q, view, f.values]), id: "email" });

  const open = view === "drafts" ? null : all.find((c) => c.id === detail.openId) ?? null;
  const openId = open?.id;
  const { markRead } = box;
  useEffect(() => {
    if (openId) markRead([openId]);
  }, [openId, markRead]);

  const setView = (v: View) => {
    sel.exit();
    setFolder(v);
  };
  const clearFilters = () => {
    f.onClear();
    f.setParams({ q: null });
  };

  /* What a conversation can do depends on where it is. */
  const inTrash = view === "trash";
  const inSpam = view === "spam";
  const away = view === "archive" || inSpam || inTrash;
  const leave = (ids: string[], then?: () => void) => {
    if (ids.includes(openId ?? "")) detail.close();
    sel.exit();
    then?.();
  };
  const archive = (ids: string[]) => leave(ids, () => box.moveTo(ids, "archive", ids.length === 1 ? "Đã lưu trữ thư" : `Đã lưu trữ ${ids.length} thư`));
  const toInbox = (ids: string[]) => leave(ids, () => box.moveTo(ids, "inbox", "Đã chuyển về hộp thư đến"));
  const spam = (ids: string[]) => leave(ids, () => box.moveTo(ids, "spam", "Đã chuyển vào thư rác"));
  const trash = (ids: string[]) => leave(ids, () => box.moveTo(ids, "trash", ids.length === 1 ? "Đã chuyển vào thùng rác" : `Đã chuyển ${ids.length} thư vào thùng rác`));
  const destroy = async (ids: string[]) => {
    const name = ids.length === 1 ? `thư "${all.find((c) => c.id === ids[0])?.subject}"` : `${ids.length} thư`;
    if (!(await confirmDelete({ name, message: "Thư bị xoá khỏi thùng rác sẽ không lấy lại được." }))) return;
    leave(ids, () => box.destroy(ids));
  };
  const unread = (ids: string[]) => leave(ids, () => box.markRead(ids, false));

  const selection: ListSelection | undefined =
    view === "drafts"
      ? undefined
      : {
          active: sel.active,
          selected: sel.selected,
          onEnter: sel.enter,
          onExit: sel.exit,
          primaryAction: away ? { label: "Khôi phục", icon: "inbox", onClick: toInbox } : { label: "Lưu trữ", icon: "archive", onClick: archive },
          moreActions: (ids) => [
            { label: "Đánh dấu đã đọc", icon: "check", onSelect: () => leave(ids, () => box.markRead(ids)) },
            { label: "Đánh dấu chưa đọc", icon: "mail", onSelect: () => unread(ids) },
            ...(away || view === "starred" ? [] : [{ label: "Báo thư rác", icon: "spam" as const, onSelect: () => spam(ids) }]),
            inTrash
              ? { label: "Xoá vĩnh viễn", icon: "trash", danger: true, onSelect: () => void destroy(ids) }
              : { label: "Chuyển vào thùng rác", icon: "trash", danger: true, onSelect: () => trash(ids) },
          ],
        };

  const counts: Partial<Record<View, number>> = {
    inbox: all.filter((c) => c.unread && IN_VIEW.inbox(c)).length,
    drafts: drafts.length,
    spam: all.filter((c) => c.unread && IN_VIEW.spam(c)).length,
  };
  const sections: SubNavSection[] = [
    {
      items: (Object.keys(VIEWS) as View[]).map((id) => ({ id, label: VIEWS[id].label, icon: VIEWS[id].icon, meta: counts[id] || undefined })),
    },
  ];

  /* Spam and trash have no reply box: the way out of there is the main action instead. */
  const answerable = (c: Conversation) => c.folder !== "spam" && c.folder !== "trash";
  const replyDraft = open ? box.drafts.find((d) => d.conversationId === open.id) : undefined;
  const replyTo = open ? replyDraft?.to ?? replyFields(open, "reply").to : [];
  const reply = () => {
    if (!open || !replyDraft) return;
    // an address left wrong in the full form is fixed there
    if (!replyDraft.to.length || ![...replyDraft.to, ...replyDraft.cc].every(isEmail)) return box.openDraft(replyDraft.id);
    box.send(replyDraft.id, true);
  };

  const more = (c: Conversation): MenuItem[] => [
    { label: "Trả lời tất cả", icon: "replyAll", onSelect: () => box.compose({ conversationId: c.id, mode: "all" }) },
    { label: "Chuyển tiếp", icon: "forward", onSelect: () => box.compose({ conversationId: c.id, mode: "forward" }) },
    { label: c.starred ? "Bỏ gắn sao" : "Gắn sao", icon: "star", onSelect: () => box.star(c.id) },
    { label: "Đánh dấu chưa đọc", icon: "mail", onSelect: () => unread([c.id]) },
    ...(c.folder === "inbox"
      ? [{ label: "Lưu trữ", icon: "archive" as const, onSelect: () => archive([c.id]) }]
      : c.folder === "archive"
        ? [{ label: "Về hộp thư đến", icon: "inbox" as const, onSelect: () => toInbox([c.id]) }]
        : []),
    ...(c.folder === "spam" ? [] : [{ label: "Báo thư rác", icon: "spam" as const, onSelect: () => spam([c.id]) }]),
    c.folder === "trash"
      ? { label: "Xoá vĩnh viễn", icon: "trash", danger: true, onSelect: () => void destroy([c.id]) }
      : { label: "Chuyển vào thùng rác", icon: "trash", danger: true, onSelect: () => trash([c.id]) },
  ];

  const list =
    view === "drafts" ? (
      draftRows.length === 0 ? (
        q ? <EmptyState variant="no-results" onClearFilters={clearFilters} /> : <EmptyState icon={VIEWS.drafts.icon} title={VIEWS.drafts.empty} />
      ) : (
        draftRows.map((d) => (
          <Item
            key={d.id}
            icon="fileText"
            title={d.to.length ? `Tới ${names(d.to)}` : "Chưa có người nhận"}
            description={d.subject || "Không có tiêu đề"}
            meta={<span className="tabular-nums">{whenShort(d.at)}</span>}
            onClick={() => box.openDraft(d.id)}
          />
        ))
      )
    ) : rows.length === 0 ? (
      filtered ? (
        <EmptyState variant="no-results" onClearFilters={clearFilters} />
      ) : (
        <EmptyState
          icon={VIEWS[view].icon}
          title={VIEWS[view].empty}
          action={
            all.length === 0 ? (
              <Button variant="inverse" icon="plus" onClick={() => box.compose()}>
                Soạn thư
              </Button>
            ) : undefined
          }
        />
      )
    ) : (
      <>
        {paged.rows.map((c) => {
          const m = last(c);
          const who = view === "sent" ? m.to[0] ?? counterpart(c) : counterpart(c);
          const files = c.mails.some((x) => x.attachments.length);
          return (
            <Item
              key={c.id}
              media={<Who email={who} />}
              title={view === "sent" ? `Tới ${nameOf(who)}` : nameOf(who)}
              badge={c.unread ? <NewTag /> : undefined}
              description={
                <>
                  {c.starred && <Icon name="star" filled size="sm" title="Gắn sao" className="mr-1 inline align-[-0.15em]" />}
                  {files && <Icon name="paperclip" size="sm" title="Có tệp đính kèm" className="mr-1 inline align-[-0.15em]" />}
                  {c.subject}
                </>
              }
              meta={<span className="tabular-nums">{m.failed ? "Chưa gửi" : m.sending ? "Đang gửi…" : whenShort(m.at)}</span>}
              checked={sel.isChecked(c.id)}
              onCheckedChange={(on) => sel.toggle(c.id, on)}
              selected={open?.id === c.id}
              onClick={() => detail.open(c.id)}
            />
          );
        })}
        <Pagination {...paged.pager} className="justify-center p-card" />
      </>
    );

  return (
    <Page
      layout="two-column"
      fixed
      title="Email"
      subNav={<SubNav sections={sections} activeId={view} onSelect={(id) => setView(id as View)} label="Thư mục email" />}
      // an empty mailbox offers the same action in its place: one at a time
      actions={
        all.length === 0 && view !== "drafts" ? undefined : (
          <Button variant="inverse" icon="plus" onClick={() => box.compose()}>
            Soạn thư
          </Button>
        )
      }
      toolbar={
        <StickyContextBar label="Tìm và lọc thư">
          <SearchPill
            value={q}
            onChange={(v) => f.setParams({ q: v || null }, "replace")}
            label="Tìm thư"
            placeholder="Tìm thư, người gửi, tệp…"
            focusKey="/"
            config={view === "drafts" ? undefined : { filters: f.filters, onChange: f.onChange, onClear: f.onClear, resultCount: rows.length }}
          />
          {view !== "drafts" && <FilterChipRow className="max-sm:hidden" filters={f.filters} onChange={f.onChange} onClear={f.onClear} selection={selection} />}
        </StickyContextBar>
      }
    >
      {demo === "loading" ? (
        <SkeletonList rows={6} avatar />
      ) : demo === "error" ? (
        <ErrorState message="Không tải được hộp thư." onRetry={leaveDemo} />
      ) : (
        <ListReaderLayout
          open={open !== null}
          openKey={open?.id}
          recordTitle={open?.subject}
          onClose={detail.close}
          listLabel={VIEWS[view].label}
          readerLabel="Nội dung thư"
          empty={<EmptyState icon="mail" title="Chọn một thư để đọc" />}
          list={list}
          reader={
            open && (
              <>
                <ReaderHeader
                  title={open.subject}
                  // names and times are on the messages: here the address, which tells who it really is
                  meta={open.mails.length > 1 ? `${counterpart(open)} · ${open.mails.length} thư` : counterpart(open)}
                  action={answerable(open) ? undefined : { label: "Về hộp thư đến", icon: "inbox", onClick: () => toInbox([open.id]) }}
                  moreActions={more(open)}
                />
                <MessageThread key={open.id} label={open.subject}>
                  {open.mails.map((m) => (
                    <MailMessage key={m.id} mail={m} other={counterpart(open)} onRetry={() => box.retry(open.id, m.id)} />
                  ))}
                </MessageThread>
                {answerable(open) && (
                  <ChatComposer
                    key={open.id}
                    sticky
                    value={replyDraft?.text ?? ""}
                    onChange={(text) => box.writeReply(open.id, text)}
                    onSend={reply}
                    ariaLabel={`Trả lời thư "${open.subject}"`}
                    placeholder={`Trả lời ${replyTo.length === 1 ? nameOf(replyTo[0]) : `${replyTo.length} người`}…`}
                    toolbar={
                      // files, Cc and the subject are in the full form, on the same draft
                      <Button size="sm" variant="ghost" icon="paperclip" onClick={() => box.compose({ conversationId: open.id, mode: "reply" })}>
                        {replyDraft?.attachments.length ? `${replyDraft.attachments.length} tệp đính kèm` : "Đính kèm"}
                      </Button>
                    }
                  />
                )}
              </>
            )
          }
        />
      )}
    </Page>
  );
}

/** One mail of the conversation. The shop is on the right; recipients are said only when they are not the obvious ones. */
function MailMessage({ mail: m, other, onRetry }: { mail: Mail; other: string; onRetry: () => void }) {
  const own = m.from === SHOP.email;
  const to = own && (m.to.length > 1 || m.to[0] !== other) ? `Tới ${names(m.to)}` : "";
  const cc = m.cc.length ? `Cc ${names(m.cc)}` : "";
  const author = [own ? to : nameOf(m.from), cc].filter(Boolean).join(" · ");
  return (
    <ThreadMessage own={own} author={author || undefined} time={whenLong(m.at)} status={m.failed ? "failed" : m.sending ? "sending" : undefined} onRetry={onRetry}>
      <span className="whitespace-pre-wrap">{m.text}</span>
      {m.attachments.length > 0 && (
        <ItemGroup label="Tệp đính kèm" className="mt-stack">
          {m.attachments.map((a) => (
            // the demo keeps names and sizes only: the download is a placeholder file under that name
            <Attachment key={a.name} name={a.name} size={fileSize(a.size)} href={`data:text/plain;charset=utf-8,${encodeURIComponent(a.name)}`} />
          ))}
        </ItemGroup>
      )}
    </ThreadMessage>
  );
}
