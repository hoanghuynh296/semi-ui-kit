"use client";

import { ErrorState, Item, ItemGroup, Pagination, Skeleton, usePagedList } from "@semi/ui";

const ORDERS = Array.from({ length: 64 }, (_, i) => ({ id: `DH-${1040 + i}`, customer: ["Cửa hàng Minh An", "Nhà sách Phú Lợi", "Quán Bếp Nhà"][i % 3] }));
const SIZE = 12;
let offline = true;

// stands for the server: one page and the size of the whole result
async function fetchOrders(page: number) {
  await new Promise((done) => setTimeout(done, 600));
  if (page === 3 && offline) {
    offline = false; // once, to show the retry
    throw new Error("offline");
  }
  return { rows: ORDERS.slice((page - 1) * SIZE, page * SIZE), total: ORDERS.length };
}

// A touch device (an iPad too) or a window below md: no page numbers, the next rows load as the end is reached. With a mouse from md
// the numbered pager shows. A feed would pass paging="chunks", an admin table paging="pages", a list with a footer loadMore="button".
export default function PaginationPhone() {
  const list = usePagedList({ pageSize: SIZE, load: fetchOrders });
  return (
    <div className="flex flex-col gap-3">
      {list.loading ? (
        <Skeleton className="h-40 w-full" />
      ) : list.error && !list.rows.length ? (
        // the pager below offers the retry
        <ErrorState title="Không tải được đơn hàng" />
      ) : (
        <ItemGroup label="Đơn hàng">
          {list.rows.map((o) => (
            <Item key={o.id} title={o.customer} description={o.id} />
          ))}
        </ItemGroup>
      )}
      <Pagination {...list.pager} />
    </div>
  );
}
