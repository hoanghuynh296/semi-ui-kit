"use client";

import { Switch, useFullscreen } from "@semi/ui";

// "Giao diện" already has this switch; use the hook only for a control of your own (a viewer's toolbar).
// null: nothing to offer (an installed app, a browser without the Fullscreen API such as iPhone Safari).
export default function FullscreenSwitch() {
  const fs = useFullscreen();
  if (!fs) return <p className="text-ui text-muted">Full screen is not available here.</p>;
  return <Switch label="Toàn màn hình" checked={fs.on} onChange={fs.set} />;
}
