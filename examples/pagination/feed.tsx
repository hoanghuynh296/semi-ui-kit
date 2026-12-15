"use client";

import { Item, ItemGroup, Pagination, usePagedList } from "@semi/ui";

const POSTS = Array.from({ length: 48 }, (_, i) => ({ id: i + 1, title: `Bản tin ${i + 1}`, text: "Máy in số 2 đã in xong 14 chi tiết." }));

// A feed: chunks on every device (paging="chunks"), and "Tải thêm" instead of an endless scroll because a footer follows the
// list (loadMore="button"), so the end of the page stays reachable. An admin table that needs a total, a jump to a page or an
// export would pass paging="pages" instead; the default ("auto") is chunks on a touch device and the numbered pager with a mouse.
export default function PaginationFeed() {
  const list = usePagedList({ pageSize: 8, rows: POSTS, paging: "chunks", loadMore: "button" });
  return (
    <div className="flex flex-col gap-3">
      <ItemGroup label="Bản tin">
        {list.rows.map((p) => (
          <Item key={p.id} title={p.title} description={p.text} />
        ))}
      </ItemGroup>
      <Pagination {...list.pager} />
      <p className="text-ui text-muted">Điều khoản · Liên hệ · Trợ giúp</p>
    </div>
  );
}
