"use client";

// Internal: a script that runs before the first paint, from the server HTML only. React never runs a <script> it creates
// on the client and warns in development, so a client render (a navigation, a Suspense boundary React renders itself
// rather than hydrate) gets none: the component's layout effect does the same work there. It leaves after hydration.
import React, { useSyncExternalStore } from "react";

const never = () => () => {};

export function InlineScript({ code }: { code: string }) {
  const server = useSyncExternalStore(never, () => false, () => true);
  return server ? <script dangerouslySetInnerHTML={{ __html: code }} /> : null;
}
