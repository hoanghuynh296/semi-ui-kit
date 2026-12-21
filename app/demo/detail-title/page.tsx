"use client";

// Fixture of tests/detail-title.spec.ts (C-180): a detail panel's long title beside its actions, then on one line once
// the body scrolls. `?open=1` opens the record; `?action=plain` an action without an icon, `?thread=1` a thread that opens
// at its newest message, `?page=1` a page that scrolls under a StickyContextBar; `?quick=1` the DetailOverlay.
import { useEffect, useState } from "react";
import { Button, DetailOverlay, Item, ListReaderLayout, MessageThread, Page, ReaderHeader, SearchPill, StickyContextBar, ThreadMessage, useDetailParam } from "../../../src";

/** 160 characters. */
const TITLE = "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4, lịch giao ba container tại cảng Cát Lái và yêu cầu bổ sung chứng thư kiểm dịch, hoá đơn VAT cho từng lô hàng gấp ạ.";
const PARAGRAPHS = Array.from({ length: 24 }, (_, i) => `Đoạn ${i + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00.`);

export default function DetailTitleDemo() {
  const detail = useDetailParam("open");
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [sent, setSent] = useState("");
  const [quick, setQuick] = useState(false);
  useEffect(() => {
    const found = new URLSearchParams(window.location.search);
    setParams(found);
    setQuick(found.get("quick") === "1");
  }, []);
  if (!params) return null;
  const plain = params.get("action") === "plain";
  const scrolls = params.get("page") === "1";

  const header = (
    <ReaderHeader
      title={TITLE}
      meta="Gia vị Tây Nguyên · 09:12"
      state={{ tone: "amber", label: "Chờ trả lời" }}
      moreActions={[{ label: "Lưu trữ", onSelect: () => setSent("Lưu trữ") }]}
      action={{ label: "Trả lời", icon: plain ? undefined : "reply", onClick: () => setSent("Trả lời") }}
    />
  );
  const layout = (
    <ListReaderLayout
      open={detail.openId !== null}
      openKey={detail.openId}
      onClose={detail.close}
      list={Array.from({ length: scrolls ? 30 : 3 }, (_, i) => (
        <Item key={i} title={`Thư ${i + 1}`} selected={detail.openId === String(i + 1)} onClick={() => detail.open(String(i + 1))} />
      ))}
      reader={
        <>
          {header}
          {params.get("thread") === "1" ? (
            <MessageThread label="Trao đổi">
              {PARAGRAPHS.map((text, i) => (
                <ThreadMessage key={i} author="Gia vị Tây Nguyên" time="09:12">
                  {text}
                </ThreadMessage>
              ))}
            </MessageThread>
          ) : (
            <div className="p-4 sm:p-5 flex flex-col gap-3">
              {PARAGRAPHS.map((text) => (
                <p key={text} className="text-ui text-body">
                  {text}
                </p>
              ))}
            </div>
          )}
        </>
      }
    />
  );

  return (
    <main className="h-dvh flex flex-col p-4">
      <output data-sent="" className="sr-only">
        {sent}
      </output>
      <Button onClick={() => setQuick(true)} className="self-start mb-2">
        Xem nhanh
      </Button>
      {scrolls ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <Page layout="work" toolbar={<StickyContextBar><SearchPill value="" onChange={() => {}} label="Tìm thư" /></StickyContextBar>}>
            {layout}
          </Page>
        </div>
      ) : (
        layout
      )}
      <DetailOverlay
        open={quick}
        onClose={() => setQuick(false)}
        title={TITLE}
        subtitle="Gia vị Tây Nguyên · 09:12"
        state={{ tone: "amber", label: "Chờ trả lời" }}
        index={0}
        total={3}
        onNext={() => {}}
        actions={<Button variant="inverse">Trả lời</Button>}
        side={<p className="text-ui text-body">Thông tin đơn</p>}
      >
        {PARAGRAPHS.map((text) => (
          <p key={text} className="text-ui text-body">
            {text}
          </p>
        ))}
      </DetailOverlay>
    </main>
  );
}
