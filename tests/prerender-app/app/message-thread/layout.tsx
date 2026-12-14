import { Suspense } from "react";
import "./message-thread.css";

// Where a MessageThread opens when its newest message is taller than the screen: tests/phone-chat.spec.ts.
export default function MessageThreadLayout({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
