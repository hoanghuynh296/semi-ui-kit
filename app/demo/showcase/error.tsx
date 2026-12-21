"use client";

import { ErrorState } from "@semi/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState headingLevel={1} onRetry={reset} detail={error.digest} />;
}
