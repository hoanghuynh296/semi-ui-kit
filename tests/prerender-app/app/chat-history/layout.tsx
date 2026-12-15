import { Suspense } from "react";
import "./chat-history.css";

// The two levels of a chat with a history: tests/chat-history.spec.ts.
export default function ChatHistoryLayout({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
