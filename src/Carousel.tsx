"use client";

// Slides in a row that scroll by swipe, trackpad, arrows or the dots (scroll-snap, no library). For product photos,
// onboarding steps, featured items; never for content people must not miss.
import React, { Children, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { FOCUS_RING, cn } from "../styles/utils";

const SM = "(min-width: 640px)";
const subscribeSm = (cb: () => void) => {
  const mq = window.matchMedia(SM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function Carousel({
  label,
  perView = 1,
  className,
  children,
}: {
  /** Accessible name of the carousel ("Ảnh sản phẩm"). */
  label: string;
  /** Slides visible at once from sm up (phones always show one and a peek of the next). */
  perView?: 1 | 2 | 3 | 4;
  className?: string;
  /** One child per slide. */
  children: React.ReactNode;
}) {
  const t = useSemiLocale();
  const slides = Children.toArray(children);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // phones show one slide at a time: dots and the last page follow what is on screen (server render assumes sm+)
  const wide = useSyncExternalStore(subscribeSm, () => window.matchMedia(SM).matches, () => true);
  const view = wide ? perView : 1;
  const pages = Math.max(1, slides.length - view + 1);
  const width = { 1: "sm:basis-full", 2: "sm:basis-[calc((100%-0.75rem)/2)]", 3: "sm:basis-[calc((100%-1.5rem)/3)]", 4: "sm:basis-[calc((100%-2.25rem)/4)]" }[perView];

  const go = useCallback((i: number) => {
    const track = trackRef.current;
    const slide = track?.children[Math.max(0, Math.min(i, slides.length - 1))] as HTMLElement | undefined;
    if (track && slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: "smooth" });
  }, [slides.length]);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      const first = track.children[0] as HTMLElement | undefined;
      const step = first ? first.offsetWidth + 12 : track.clientWidth;
      setIndex(Math.round(track.scrollLeft / step));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, []);

  const nav = cn("w-control h-control semi-touch:size-(--semi-touch-target) rounded-full bg-panel border motion-safe:active:scale-(--motion-press-icon) border-line shadow-float flex items-center justify-center text-body hover:text-strong disabled:opacity-0 transition", FOCUS_RING);
  return (
    <section data-semi="Carousel" aria-roledescription="carousel" aria-label={label} className={cn("relative", className)}>
      <div
        ref={trackRef}
        tabIndex={0}
        onKeyDown={(e) => {
          // only on the track itself: arrows typed in a field or a control inside a slide stay theirs
          if (e.target !== e.currentTarget) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            go(index + (e.key === "ArrowRight" ? 1 : -1));
          }
        }}
        className="flex gap-3 overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain scroll-smooth rounded-card outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid"
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={t.slide(i + 1, slides.length)}
            // slides off screen are out of the tab order and hidden from screen readers until scrolled in
            inert={i < index || i >= index + view}
            className={cn("snap-start shrink-0 basis-[85%]", width)}>
            {slide}
          </div>
        ))}
      </div>
      {slides.length > view && (
        <>
          <div className="pointer-events-none absolute inset-y-0 left-2 right-2 hidden sm:flex items-center justify-between">
            <button type="button" aria-label={t.prevSlide} disabled={index <= 0} onClick={() => go(index - 1)} className={cn(nav, "pointer-events-auto")}>
              <Icon name="back" size="sm" className="icon-unset-4" />
            </button>
            <button type="button" aria-label={t.nextSlide} disabled={index >= pages - 1} onClick={() => go(index + 1)} className={cn(nav, "pointer-events-auto")}>
              <Icon name="chevron" size="sm" className="icon-unset-4" />
            </button>
          </div>
          {/* a dot is drawn 6px inside a real button box, 24 × 24 with a mouse and 44 × 44 on any touch screen (phones, tablets,
              touch laptops), no gap: neighbouring boxes touch and never overlap (no pseudo-element hit area). Many dots shrink;
              under a text size they keep 44px and wrap */}
          <div className="mt-1 max-sm:any-pointer-coarse:mt-0 flex justify-center semi-touch:flex-wrap">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={t.goToSlide(i + 1)}
                aria-current={i === index || undefined}
                onClick={() => go(i)}
                className={cn("group/dot flex items-center justify-center h-6 min-w-6 motion-safe:active:scale-(--motion-press-icon) transition-hover rounded-full max-sm:any-pointer-coarse:size-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target)", FOCUS_RING)}
              >
                <span aria-hidden className={cn("block h-1.5 rounded-full [transition:width_var(--motion-hover),background-color_var(--motion-hover)] motion-reduce:transition-none", i === index ? "w-5 bg-inverted" : "w-1.5 bg-line-hover group-hover/dot:bg-muted")} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
