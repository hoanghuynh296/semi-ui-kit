"use client";

import "./motion.css";
import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "../../../../src/AppShell";

export default function MotionShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFixed = pathname === "/motion/fixed";
  const activeId = pathname?.split("/").pop() || "orders";
  const mounts = useRef(0);
  useEffect(() => {
    mounts.current += 1;
    (window as unknown as { __motionShellMounts?: number }).__motionShellMounts = mounts.current;
  }, []);

  return (
    <AppShell
      flush
      mobileNav="tabs"
      page={isFixed ? "fixed" : "scroll"}
      productName="Semi Motion"
      sections={[
        {
          label: "Motion",
          items: [
            { id: "orders", label: "Orders", icon: "bag", href: "/motion/orders" },
            { id: "catalog", label: "Catalog", icon: "sparkles", href: "/motion/catalog" },
            { id: "fixed", label: "Fixed", icon: "inbox", href: "/motion/fixed" },
            { id: "slow", label: "Slow", icon: "clock", href: "/motion/slow" },
            { id: "workspace", label: "Workspace", icon: "tag", href: "/motion/workspace" },
            { id: "sub", label: "Sub", icon: "folder", href: "/motion/sub" },
            { id: "under", label: "Under", icon: "tag", href: "/motion/under" },
            { id: "off", label: "Off", icon: "tag", href: "/motion/off" },
          ],
        },
      ]}
      activeId={activeId}
      header={{
        account: { name: "Ada Lovelace", detail: "Engineer" },
      }}
    >
      {children}
    </AppShell>
  );
}
