"use client";

import { useMemo } from "react";
import { Badge, DetailOverlay, Item, ItemGroup, useDetailParam } from "@semi/ui";

const LEADS = [
  { id: "kh-201", name: "Chuỗi cửa hàng Minh An cần báo giá 12 điểm tại Thủ Đức và Bình Thạnh trước Tết", area: "TP. Hồ Chí Minh", hot: true },
  { id: "kh-202", name: "Nhà sách Phú Lợi", area: "Bình Dương", hot: false },
  { id: "kh-203", name: "Quán Bếp Nhà", area: "Đà Nẵng", hot: false },
];

// On a phone (below md) every record looks like this, nothing to turn on: the title and subtitle large on top of the
// content, one line each in the header once scrolled away. `barTitle` is the header's text for a title with a Badge.
export default function DetailOverlayLarge() {
  const { openId, open, show, close } = useDetailParam("lead");
  const index = LEADS.findIndex((l) => l.id === openId);
  const lead = index >= 0 ? LEADS[index] : null;
  // memoised: a new node on a render would scroll the content to its top
  const title = useMemo(
    () =>
      lead && (
        <>
          {lead.name} {lead.hot && <Badge tone="amber">Gấp</Badge>}
        </>
      ),
    [lead],
  );
  return (
    <>
      <ItemGroup label="Khách tiềm năng">
        {LEADS.map((l) => (
          <Item key={l.id} title={l.name} description={l.area} onClick={() => open(l.id)} />
        ))}
      </ItemGroup>
      <DetailOverlay
        open={lead !== null}
        onClose={close}
        title={title}
        label={lead?.name}
        barTitle={lead?.name}
        subtitle={lead?.area}
        index={index}
        total={LEADS.length}
        onPrev={index > 0 ? () => show(LEADS[index - 1].id) : undefined}
        onNext={index >= 0 && index < LEADS.length - 1 ? () => show(LEADS[index + 1].id) : undefined}
      >
        {lead && (
          <ItemGroup label="Lịch sử trao đổi">
            {Array.from({ length: 24 }, (_, i) => (
              <Item key={i} title={`Cuộc gọi ${24 - i}`} description="Hỏi giá sỉ và lịch giao" />
            ))}
          </ItemGroup>
        )}
      </DetailOverlay>
    </>
  );
}
