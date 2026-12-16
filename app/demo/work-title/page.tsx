"use client";

// Work titles that do not fit one line (PageTitle and SubpageToolbar), for tests/work-title.spec.ts: two lines, then clamped.
import { PageTitle, SubpageToolbar } from "../../../src";

const TITLE = "Hợp đồng cung cấp vật liệu và bảo trì máy in quý bốn năm 2026 cho chuỗi cửa hàng Phú Lợi";

export default function WorkTitleDemo() {
  return (
    <main className="p-4 flex flex-col gap-6">
      <SubpageToolbar title={TITLE} onPrimaryAction={() => {}} />
      <PageTitle title={TITLE} />
    </main>
  );
}
