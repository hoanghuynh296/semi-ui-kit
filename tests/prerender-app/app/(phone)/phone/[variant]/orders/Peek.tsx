"use client";

import { Suspense } from "react";
import { Button } from "../../../../../../../src/Button";
import { DetailOverlay, useDetailParam } from "../../../../../../../src/DetailOverlay";
import { Menu } from "../../../../../../../src/Overlay";

/** A record over its list on a phone: a screen above the tab bar, its actions at its foot. */
function Record() {
  const detail = useDetailParam();
  return (
    <>
      <button type="button" onClick={() => detail.open("DH-1")} className="self-start text-ui text-strong">
        Xem nhanh
      </button>
      <DetailOverlay
        open={detail.openId !== null}
        onClose={detail.close}
        title={`Đơn ${detail.openId}`}
        subtitle="Cửa hàng Minh An · 09:12"
        index={detail.openId === "DH-1" ? 0 : 1}
        total={2}
        onPrev={detail.openId === "DH-2" ? () => detail.show("DH-1") : undefined}
        onNext={detail.openId === "DH-1" ? () => detail.show("DH-2") : undefined}
        actions={
          <>
            <Button variant="primary" icon="truck">
              Giao hàng
            </Button>
            <Menu label="Thao tác khác" items={[{ label: "Xoá đơn", onSelect: () => {} }]} />
          </>
        }
      >
        {Array.from({ length: 20 }, (_, i) => (
          <p key={i} className="text-ui text-body">{`Dòng ${i + 1} của đơn`}</p>
        ))}
      </DetailOverlay>
    </>
  );
}

export function Peek() {
  return (
    <Suspense>
      <Record />
    </Suspense>
  );
}
