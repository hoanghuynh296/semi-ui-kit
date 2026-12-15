"use client";
// The "Toàn màn hình" switch of the "Giao diện" screen (AppearancePane): only where a browser can go fullscreen.
import { CARD, CARD_ROW } from "../styles/surfaces";
import { cn } from "../styles/utils";
import { Switch } from "./Choice";
import { useSemiLocale } from "./locale";
import { useFullscreen } from "./useFullscreen";

/**
 * A row that takes the page fullscreen and back, for a browser tab (desktop browsers, Safari on iPad). It renders nothing in an
 * installed app (the app is already without a browser bar, see "Install as an app") and where the browser has no Fullscreen API.
 */
export function FullscreenRow({ className }: { className?: string }) {
  const t = useSemiLocale();
  const fs = useFullscreen();
  if (!fs) return null;
  return (
    <section data-semi="FullscreenRow" className={cn("flex flex-col gap-2 min-w-0", className)}>
      <div className={cn(CARD, CARD_ROW)}>
        <Switch label={t.fullscreen} description={t.fullscreenHint} checked={fs.on} onChange={fs.set} />
      </div>
    </section>
  );
}
