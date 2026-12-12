"use client";

import { useRef } from "react";
import { SCROLL_EDGE, cn, useScrollEdges } from "@semi/ui";

/** Your own scrolling area on the panel surface: the hook says which edges continue, SCROLL_EDGE draws the fades. */
export default function ScrollEdgeTerms() {
  const ref = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(ref);
  return (
    <div className="max-w-md bg-panel border border-line rounded-panel p-4">
      <div className="relative">
        <div
          ref={ref}
          role="region"
          aria-label="Điều khoản sử dụng"
          tabIndex={edges.focusable ? 0 : undefined}
          className="h-48 overflow-y-auto overscroll-contain space-y-3 outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid rounded-control"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <p key={i} className="text-ui text-body">
              Điều {i + 1}. Người dùng chịu trách nhiệm về nội dung tải lên và đồng ý để hệ thống lưu bản sao trong 30 ngày.
            </p>
          ))}
        </div>
        <span aria-hidden className={cn(SCROLL_EDGE.top, edges.top ? "opacity-100" : "opacity-0")} />
        <span aria-hidden className={cn(SCROLL_EDGE.bottom, edges.bottom ? "opacity-100" : "opacity-0")} />
      </div>
    </div>
  );
}
