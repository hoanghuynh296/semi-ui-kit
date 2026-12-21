"use client";

import { Item, ItemGroup } from "../../../../../../../src/Item";
import { Page } from "../../../../../../../src/Page";
import { Pagination } from "../../../../../../../src/Pagination";
import { SearchPill, StickyContextBar } from "../../../../../../../src/SearchPill";

// A long list under a sticky bar that ends with its pagination: the end of the page scrolls clear of what is docked.
export default function List() {
  return (
    <Page
      layout="work"
      title="Danh sách"
      toolbar={
        <StickyContextBar label="Tìm trong danh sách">
          <SearchPill value="" onChange={() => {}} label="Tìm" placeholder="Tìm…" />
        </StickyContextBar>
      }
    >
      <ItemGroup label="Đơn">
        {Array.from({ length: 12 }, (_, i) => (
          <Item key={i} title={`Đơn ${i + 1}`} description="Hôm nay" onClick={() => {}} />
        ))}
      </ItemGroup>
      <Pagination page={1} pages={3} onChange={() => {}} className="justify-end" />
    </Page>
  );
}
