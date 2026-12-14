# Pagination

Page numbers with previous / next for a long list, from md. A phone has no numbers: the same pager (usePagedList) loads the next chunk as the end of the list is reached (LoadMore).

## When to use

- A long list of rows or cards, in memory or paged by the server: draw usePagedList's rows and spread its pager.
- LoadMore itself: a list with no page numbers (a cursor, a feed).

## Use something else when

| Need | Use |
|---|---|
| A table of rows | DataTable pageSize (chunks on phones by itself) |

## Import

```tsx
import { Pagination, LoadMore, pageWindow, usePagedList, type PagedList, type PagedListOptions, type LoadMoreProps } from "@semi/ui";
```

## Examples

### Basic

```tsx
"use client";

import { useState } from "react";
import { Pagination } from "@semi/ui";

export default function PaginationBasic() {
  const [page, setPage] = useState(3);
  return <Pagination page={page} pages={12} onChange={setPage} />;
}
```

### A server list: pages from md, chunks on a phone

```tsx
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

// Make the window narrow (below md): no page numbers, the next rows load as the end is reached.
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
```

### A page past the last one

```tsx
"use client";

import { useState } from "react";
import { Button, Pagination } from "@semi/ui";

// 21 rows, 20 a page; the user is on page 2 and deletes the last row, so only page 1 is left.
export default function PaginationPastEnd() {
  const [rows, setRows] = useState(21);
  const [page, setPage] = useState(2);
  const onPage = Math.max(0, Math.min(20, rows - (page - 1) * 20));
  return (
    <div className="space-y-3">
      <p className="text-ui text-body text-center tabular-nums">{onPage > 0 ? `${onPage} dòng ở trang ${page}` : "Trang này không còn dòng nào"}</p>
      <Pagination page={page} pages={Math.ceil(rows / 20)} onChange={setPage} />
      <div className="flex justify-center">
        {rows > 20 ? (
          <Button onClick={() => setRows(20)}>Xoá dòng cuối</Button>
        ) : (
          <Button
            onClick={() => {
              setRows(21);
              setPage(2);
            }}
          >
            Đặt lại
          </Button>
        )}
      </div>
    </div>
  );
}
```

### Locked while a page loads

```tsx
"use client";

import { useEffect, useState } from "react";
import { Pagination } from "@semi/ui";

export default function PaginationLoading() {
  const [page, setPage] = useState(3);
  const [loading, setLoading] = useState(false);
  // stands for the request that loads the page
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, [loading]);
  return (
    <div className="space-y-3">
      <p role="status" className="text-ui text-body text-center tabular-nums">
        {loading ? `Đang tải trang ${page}…` : `Trang ${page} / 12`}
      </p>
      <Pagination
        page={page}
        pages={12}
        disabled={loading}
        onChange={(p) => {
          setPage(p);
          setLoading(true);
        }}
      />
    </div>
  );
}
```

## API

### Pagination

Page-number pager. Hidden while there is one page or none, unless `page` is past the last page (rows were deleted, a
stale `?page=` link): then it stays, with no current page, and Previous goes to the last page. Phones (below md) have
no numbered pager: spread `usePagedList`'s `pager` and the same element loads the next chunk as the end is reached.

| Prop | Type | Default | Description |
|---|---|---|---|
| `page` * | `number` |  | Current page, 1-based. It may be past `pages`: no button is current then, and Previous goes to the last page. |
| `pages` * | `number` |  | Total number of pages. |
| `onChange` * | `(page: number) => void` |  |  |
| `disabled` | `boolean` | `false` | Lock every button (native `disabled`), e.g. while the next page loads. The current page keeps `aria-current`, and the button that had focus gets it back on unlock (the current page when that button is gone or disabled). |
| `className` | `string` | `""` |  |
| `more` | `LoadMoreProps` |  | The same list loaded in chunks: below md this is drawn in place of the numbers (`LoadMore`); its error also shows above the numbers. Comes with `usePagedList`'s `pager`, whose rows are every loaded chunk on a phone. |

### LoadMore

Put it right after the rows of a list loaded in chunks, in the same container (its count sticks to the bottom of the
view while rows are left). Never render every row and hide some: hand it only what is loaded. `Pagination` (with
`usePagedList`'s `pager`) and `DataTable pageSize` already draw it on phones; use it yourself for a list with no page
numbers (a cursor).

| Prop | Type | Default | Description |
|---|---|---|---|
| `shown` * | `number` |  | Rows on screen. |
| `total` | `number` |  | Rows of the whole result: stays on screen beside the rows. Leave it out while it is not known. |
| `hasMore` * | `boolean` |  | There are rows after these. |
| `onMore` * | `() => void` |  | Load the next chunk. Called when the end of the list is reached, never while `loading` or with an `error`. |
| `loading` | `boolean` | `false` | The next chunk is on its way. |
| `error` | `string \| boolean` | `false` | The next chunk failed: `true`, or what to say. Nothing loads by itself until the person retries. |
| `onRetry` | `() => void` | `onMore` | The retry button. |
| `anchorRef` | `RefObject<HTMLDivElement \| null>` |  | Internal: what `usePagedList` and `DataTable` use to put a list back as it was left. |

## Accessibility

- A nav landmark; the current page has aria-current="page"; arrows are labelled.
- A page past the last one has no current page; Previous goes to the last page. disabled uses the native attribute, so a locked button takes no click and no focus; on unlock the button that had focus gets it back (the current page, else Previous, when that button is gone or disabled).
- LoadMore: the count and the end mark are read as they change (role=status); a failed chunk is an alert with a retry button. Rows load as scrolling or tabbing reaches the end.

## Notes

- Hidden when there is one page or none, unless page is past the last one (deleted rows, a stale ?page= link): then it stays as the way back. Render it on an empty page too, never behind your own pages > 1 check, and give it the real page count (while the count is not known yet, leave it out).
- disabled while a page loads: a second click would race the first request.
- usePagedList: `rows` (in memory) or `load(page, signal)` answering `{ rows, total }`. Put what the result depends on (query, filters, sort) in `resetKey`. `rows` is the page from md and every loaded chunk below it: never slice it, never hide rows with CSS. `loading` is the first load (draw a skeleton), `error` the last failed page (the pager offers the retry); `reload()` asks the server again after a record changed.
- On a phone Back from a record (a route, a DetailOverlay, a reload of the entry) shows the same chunks at the same scroll position; a new visit starts at the first chunk. Give two lists on one page their own `id`. Keep the query and filters in the URL (useFilterParams), so the list that comes back is the one that was left.
- Put the pager right after the rows, in the same container: the count (20 / 70) sticks to the bottom of the view while rows are left. A plain `<Pagination page pages onChange />` without `more` keeps its numbers on a phone: switch it to usePagedList.

<!-- GENERATED by scripts/build-docs.mjs from examples/pagination/ and the types in src/ -->
