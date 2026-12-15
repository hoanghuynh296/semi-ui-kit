"use client";

// A server-paged list: a page at a time from `load`. `?fail=3`: page 3 fails once. Every call is kept on window.
// An odd row opens a route of its own, an even one a DetailOverlay. `?paging=pages|chunks` and `?more=button` set the
// list's own choices.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Badge, DetailOverlay, Item, ItemGroup, Page, Pagination, useDetailParam, usePagedList, type PagingMode } from "@semi/ui";
import { ORDERS } from "./data";

const SIZE = 20;
let failed = false;

async function load(page: number) {
  const w = window as unknown as { loads?: number[] };
  (w.loads ??= []).push(page);
  await new Promise((r) => setTimeout(r, 250));
  if (!failed && new URLSearchParams(window.location.search).get("fail") === String(page)) {
    failed = true;
    throw new Error("offline");
  }
  return { rows: ORDERS.slice((page - 1) * SIZE, page * SIZE), total: ORDERS.length };
}

export default function Page_() {
  return (
    <Suspense>
      <ServerList />
    </Suspense>
  );
}

function ServerList() {
  const q = useSearchParams();
  const list = usePagedList({ pageSize: SIZE, load, paging: (q.get("paging") as PagingMode | null) ?? undefined, loadMore: q.get("more") === "button" ? "button" : undefined });
  const detail = useDetailParam();
  const order = ORDERS.find((o) => o.id === detail.openId);
  return (
    <Page title="Đơn hàng">
      <div className="flex flex-col gap-3">
        {list.loading && <p data-testid="first-load">Đang tải danh sách</p>}
        <ItemGroup label="Đơn">
          {list.rows.map((o, i) => (
            <Item key={o.id} title={o.name} description={o.id} {...(i % 2 ? { href: `/load-more/record?from=${o.id}` } : { onClick: () => detail.open(o.id) })} />
          ))}
        </ItemGroup>
        <Pagination {...list.pager} />
      </div>
      <DetailOverlay
        open={order !== undefined}
        onClose={detail.close}
        title={order?.name ?? ""}
        state={order?.state}
        subtitle={order?.id}
      >
        {order && (
          <>
            <Badge tone={order.state.tone}>{order.state.label}</Badge>
            {Array.from({ length: 40 }, (_, i) => (
              <p key={i} className="text-ui text-body">Dòng hàng {i + 1}</p>
            ))}
          </>
        )}
      </DetailOverlay>
    </Page>
  );
}
