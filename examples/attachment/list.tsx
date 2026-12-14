"use client";

import { Attachment, ItemGroup } from "@semi/ui";
import { logoSrc } from "@semi/ui/logos";

// Your files' URLs (add `downloadHref` for one on another origin). Here: a picture this site serves, and a small sheet.
const PHOTO = logoSrc("momo");
const SHEET = "data:text/csv;charset=utf-8,sku,stock%0AGM-01,12";

export default function Example() {
  return (
    <ItemGroup label="Tệp đính kèm">
      <Attachment name="anh-san-pham.webp" size={482_000} href={PHOTO} />
      <Attachment name="ton-kho-thang-12.csv" size={2_150} href={SHEET} />
    </ItemGroup>
  );
}
