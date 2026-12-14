"use client";

import { Attachment, ItemGroup } from "@semi/ui";

// A real app passes the file's URL (and `downloadHref` for a file on another origin).
const PHOTO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'/%3E";
const SHEET = "data:text/csv;charset=utf-8,sku,stock%0AGM-01,12";

export default function Example() {
  return (
    <ItemGroup label="Tệp đính kèm">
      <Attachment name="anh-san-pham.png" size={482_000} href={PHOTO} />
      <Attachment name="ton-kho-thang-12.csv" size={2_150} href={SHEET} />
    </ItemGroup>
  );
}
