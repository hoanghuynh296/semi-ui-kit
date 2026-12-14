"use client";

import { TextTabs } from "../../../../../../../src/TextTabs";

export default function Views() {
  return (
    <TextTabs label="Xem" items={[{ key: "a", label: "Mới" }, { key: "b", label: "Đã xong" }]} value="a" onChange={() => {}}>
      <p className="text-ui text-body">Nội dung</p>
    </TextTabs>
  );
}
