"use client";

import { Activity, useEffect, useState } from "react";
import { Page } from "../../../../../src/Page";
import { PageEnter } from "../../../../../src/PageEnter";

// #343: the hidden Page sits inside PageEnter (container > [data-motion-enter] > Page); the wrapper is what Activity hides.
export default function HiddenEnter() {
  const [mode, setMode] = useState<"visible" | "hidden">("visible");
  useEffect(() => setMode("hidden"), []);
  // the button shows and hides it again (the live mark follows: src/liveMark.ts)
  return (
    <>
      <Activity mode={mode}>
        <PageEnter>
          <Page title="Hidden page">Hidden</Page>
        </PageEnter>
      </Activity>
      <button type="button" data-testid="toggle-activity" onClick={() => setMode((m) => (m === "hidden" ? "visible" : "hidden"))}>
        Toggle
      </button>
      <div data-testid="plain-view">Plain view</div>
    </>
  );
}
