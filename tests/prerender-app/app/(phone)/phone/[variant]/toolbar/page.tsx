"use client";

import { SubpageToolbar } from "../../../../../../../src/SubpageToolbar";

export default function Toolbar() {
  return (
    <>
      <SubpageToolbar title="Sản phẩm" primaryActionLabel="Thêm" onPrimaryAction={() => {}} />
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i} className="text-ui text-body">Sản phẩm {i + 1}</p>
      ))}
    </>
  );
}
