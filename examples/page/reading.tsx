"use client";

import { Page, Prose } from "@semi/ui";

export default function PageReadingExample() {
  return (
    <Page layout="reading" title="Chọn vật liệu cho bản in" titleVariant="reading" intro="Vật liệu đúng giúp bản in bền và ổn định kích thước ngay từ lần đầu.">
      <Prose>
        <h2>Nhựa PLA+</h2>
        <p>Dễ in, ít cong vênh: hợp với mô hình trưng bày.</p>
        <h2>Nhựa PETG</h2>
        <p>Chịu nhiệt tốt hơn PLA, hợp với vỏ thiết bị.</p>
        <h2>Nhựa ABS</h2>
        <p>Bền cơ học cao, cần buồng in kín.</p>
      </Prose>
    </Page>
  );
}
