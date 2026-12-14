"use client";

import { Button } from "@semi/ui";

// Going somewhere looks like a button when it is a page's action: `href` draws next/link with the button's look.
export default function ButtonLinkExample() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="inverse" icon="plus" href="/components/form-actions/">
        Tạo đơn
      </Button>
      <Button icon="external" href="https://example.com/huong-dan" target="_blank">
        Hướng dẫn
      </Button>
    </div>
  );
}
