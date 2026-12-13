"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell, Button, toast, useRegisterCommands, type CommandItem, type ShellNavSection, type UnsavedGuard } from "@semi/ui";
import { CreateOrder } from "./CreateOrder";
import { Assistant } from "./Assistant";
import { ShowcaseContext } from "./context";
import { ORDERS } from "./data";
import { Legend } from "./Legend";
import { routeOf } from "./rules";

const ROOT = "/demo/showcase/";
const PLACES = [
  { id: "overview", label: "Tổng quan", shortLabel: "Tổng", icon: "grid", href: ROOT },
  { id: "orders", label: "Đơn hàng", shortLabel: "Đơn", icon: "bag", href: `${ROOT}orders/` },
  { id: "inbox", label: "Hộp thư", shortLabel: "Thư", icon: "inbox", href: `${ROOT}inbox/` },
  { id: "settings", label: "Cấu hình", shortLabel: "Cài đặt", icon: "settings", href: `${ROOT}settings/` },
] as const;
const SECTIONS: ShellNavSection[] = [{ items: [...PLACES] }];
// an id is never given twice, also after the newest order is deleted (and may come back by Undo)
const LAST_ID = Math.max(...ORDERS.map((o) => Number(o.id.slice(3))));

/** The showcase product's frame: one shell, one palette, one create form for every screen (app/demo/showcase/layout.tsx). */
export function Shell({ children }: { children: React.ReactNode }) {
  const route = routeOf(usePathname());
  const router = useRouter();
  const [orders, setOrders] = useState(ORDERS);
  const [lastId, setLastId] = useState(LAST_ID);
  const leaveGuard = useRef<UnsavedGuard["confirmLeave"] | null>(null);
  // links are watched by the guard itself; a push from code has to ask
  const go = useCallback(
    (href: string) => {
      const push = () => router.push(href);
      if (leaveGuard.current) void leaveGuard.current(push);
      else push();
    },
    [router],
  );
  const [creating, setCreating] = useState(false);
  const [assistant, setAssistant] = useState({ open: false, minimized: false });
  const openAssistant = useCallback(() => setAssistant({ open: true, minimized: false }), []);
  const [legend, setLegend] = useState(false);
  const [marks, setMarks] = useState(true);
  const place = [...PLACES].reverse().find((p) => route.startsWith(p.href)) ?? PLACES[0];
  const value = useMemo(() => ({ orders, setOrders, createOrder: () => setCreating(true), leaveGuard, marks }), [orders, marks]);

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: "new-order", label: "Tạo đơn", group: "Hành động", icon: "plus", tone: "emerald", onSelect: () => setCreating(true) },
      { id: "rules", label: "Xem luật trên màn hình này", group: "Hành động", icon: "fileText", onSelect: () => setLegend(true) },
      { id: "assistant", label: "Mở trợ lý kho", group: "Hành động", icon: "sparkles", onSelect: openAssistant },
      ...PLACES.map((p) => ({ id: p.id, label: p.label, group: "Đi tới", icon: p.icon, href: p.href, onSelect: () => go(p.href) })),
    ],
    [go, openAssistant],
  );
  useRegisterCommands(commands);

  return (
    <ShowcaseContext.Provider value={value}>
      <AppShell
        // only the mailbox workspace fills the screen; every other page scrolls as one (§0 Core 10)
        page={place.id === "inbox" ? "fixed" : "scroll"}
        productName="Kho Mây"
        logoIcon="package"
        sections={SECTIONS}
        activeId={place.id}
        mainAction={{ label: "Tạo đơn", icon: "plus", onClick: () => setCreating(true) }}
        tools={[
          {
            id: "notifications",
            label: "Thông báo",
            icon: "bell",
            count: 2,
            menu: [
              { label: "3 mặt hàng sắp hết", icon: "alert", onSelect: () => go(ROOT) },
              { label: "Thư mới từ Tiệm Lá Xanh", icon: "mail", onSelect: () => go(`${ROOT}inbox/`) },
            ],
          },
          { id: "docs", label: "Tài liệu Semi", icon: "external", href: "/components/" },
        ]}
        header={{
          actions: (
            <>
              <Button variant="ghost" icon="sparkles" onClick={openAssistant}>
                Trợ lý
              </Button>
              <Button variant="ghost" icon="fileText" onClick={() => setLegend(true)}>
                Luật
              </Button>
            </>
          ),
          account: {
            name: "Người Dùng Mẫu",
            detail: "Kho trung tâm",
            items: [{ label: "Cấu hình", icon: "settings", onSelect: () => go(`${ROOT}settings/`) }],
            onSignOut: () => toast.info("Bản mẫu: không có phiên đăng nhập"),
          },
        }}
      >
        {/* the pages read the query string (filters, ?open=, ?tab=) */}
        <Suspense>{children}</Suspense>
      </AppShell>
      <Assistant
        open={assistant.open}
        minimized={assistant.minimized}
        onMinimizedChange={(minimized) => setAssistant((a) => ({ ...a, minimized }))}
        onClose={() => setAssistant({ open: false, minimized: false })}
      />
      <Legend open={legend} onClose={() => setLegend(false)} route={route} marks={marks} onMarks={setMarks} />
      <CreateOrder
        open={creating}
        onClose={() => setCreating(false)}
        nextId={`KM-${lastId + 1}`}
        onCreate={(order) => {
          setLastId((n) => n + 1);
          setOrders((list) => [order, ...list]);
        }}
      />
    </ShowcaseContext.Provider>
  );
}
