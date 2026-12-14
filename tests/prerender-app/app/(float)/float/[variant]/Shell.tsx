"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "../../../../../../src/AppShell";
import { Button } from "../../../../../../src/Button";
import { AIChat } from "../../../../../../src/Chat";

export function Shell({ variant, children }: { variant: string; children: React.ReactNode }) {
  const [chat, setChat] = useState({ open: false, minimized: false });
  const [draft, setDraft] = useState("");
  const openChat = () => setChat({ open: true, minimized: false });
  const base = `/float/${variant}`;
  const [, , , section = "", record] = usePathname().replace(/\/$/, "").split("/");
  return (
    <>
      <AppShell
        productName="Float"
        mobileNav={variant === "drawer" ? "drawer" : "tabs"}
        mobileTabIds={variant === "drawer" ? undefined : ["home", "orders", "settings"]}
        activeId={record ? section : section || "home"}
        header={{
          floatAction:
            variant === "plain"
              ? undefined
              : variant === "create"
                ? { label: "Tạo đơn mới", icon: "plus", href: `${base}/new` }
                : { label: "Trợ lý", icon: "sparkles", onClick: openChat, opensChat: true },
          actions: variant === "plain" || variant === "create" ? <Button variant="ghost" icon="sparkles" onClick={openChat}>Hỏi AI</Button> : <Button variant="ghost" iconOnly icon="search" aria-label="Tìm kiếm" />,
          account: { name: "Lan Anh", onSignOut: () => {} },
        }}
        sections={[
          {
            label: "Bán hàng",
            items: [
              { id: "home", label: "Trang chủ", icon: "grid", href: base },
              { id: "orders", label: "Đơn hàng", icon: "bag", href: `${base}/orders` },
              { id: "settings", label: "Cài đặt", icon: "settings", href: `${base}/settings` },
              { id: "inbox", label: "Hộp thư", icon: "inbox", href: `${base}/inbox` },
              { id: "scoped", label: "Kho", icon: "box", href: `${base}/scoped` },
            ],
          },
        ]}
      >
        {children}
      </AppShell>
      {chat.open && (
        <AIChat
          title="Trợ lý kho"
          widthKey={null}
          minimized={chat.minimized}
          onMinimizedChange={(minimized) => setChat((c) => ({ ...c, minimized }))}
          onClose={() => setChat({ open: false, minimized: false })}
          messages={[]}
          busy={false}
          value={draft}
          onValueChange={setDraft}
          onSend={() => {}}
        />
      )}
    </>
  );
}
