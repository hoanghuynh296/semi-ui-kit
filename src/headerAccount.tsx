"use client";

// Internal (not exported from index.ts): who is signed in, at the right end of AppShell's route header from md, on the pages
// of the account area (the nav item `settingsId` names and all under it; C-185). The avatar of the nav's strip stays; this
// one opens the same account menu. It never cuts text (C-182): it takes only the room that everything else in the row
// leaves at its natural width, so it drops the detail line first, then the name, and is the avatar alone at the least.
import React, { createContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LetterAvatar } from "./Feedback";
import { Menu, Tooltip } from "./Overlay";
import { useAccountMenu } from "./accountMenu";
import { useSemiLocale } from "./locale";
import type { ShellAccount } from "./RouteHeader";
import { cn, FOCUS_RING } from "../styles/utils";

/** AppShell's: the account to show in its header, or null (another page, no `account`, a slot of the app's own). */
export const HeaderAccountContext = createContext<ShellAccount | null>(null);

type Form = "full" | "name" | "avatar";

/** The width a slot would take with nothing cut and nothing shared out. Measured and put back before the frame is drawn. */
function natural(el: HTMLElement) {
  const { flex, containerType } = el.style;
  el.style.flex = "0 0 max-content";
  el.style.containerType = "normal"; // a query container has no content width of its own
  const width = el.getBoundingClientRect().width;
  el.style.flex = flex;
  el.style.containerType = containerType;
  return width;
}

const px = (v: string) => parseFloat(v) || 0;
const shown = (parent: Element) => Array.from(parent.children).filter((c): c is HTMLElement => c.getClientRects().length > 0 && getComputedStyle(c).position !== "absolute");

/** What the header has left for `holder` once the title, the middle and the other right-hand things have their own widths. */
function roomFor(header: HTMLElement, holder: HTMLElement) {
  const style = getComputedStyle(header);
  const slots = shown(header);
  let used = px(style.paddingLeft) + px(style.paddingRight) + px(style.columnGap) * (slots.length - 1);
  for (const slot of slots) {
    if (slot.dataset.routeSlot === "left") used += natural(slot);
    // the middle never takes more than 40% of the row
    else if (slot.dataset.routeSlot === "center") used += Math.min(natural(slot), header.clientWidth * 0.4);
    else if (slot.dataset.routeSlot === "right") {
      const gap = px(getComputedStyle(slot).columnGap);
      used += px(getComputedStyle(holder).marginLeft);
      for (const item of shown(slot)) if (item !== holder) used += item.getBoundingClientRect().width + px(getComputedStyle(item).marginLeft) + gap;
    } else used += slot.getBoundingClientRect().width;
  }
  return header.clientWidth - used;
}

const TEXT_FORM = "gap-2 pl-0.5 pr-3 text-left";
const NAME = "block whitespace-nowrap text-ui leading-tight font-medium text-strong";
const DETAIL = "block whitespace-nowrap text-chrome leading-tight text-muted";
// a probe's text is drawn by CSS: it is measured, and is no second copy of the name in the page's text
const PROBE_TEXT = "before:content-[attr(data-text)]";

export function HeaderAccount({ account, bar, narrow }: { account: ShellAccount; bar: React.RefObject<HTMLElement | null>; /** The page's actions are behind the ⋯: the row has no room for text. */ narrow: boolean }) {
  const menu = useAccountMenu(account);
  const t = useSemiLocale();
  const { name, detail, avatarSrc } = account;
  const ref = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<Form>("avatar");
  const narrowRef = useRef(narrow);
  narrowRef.current = narrow;
  const read = useCallback(() => {
    const holder = ref.current;
    const header = bar.current;
    // below md it is not drawn
    if (!holder || !header || !holder.getClientRects().length) return;
    const width = (k: Form) => holder.querySelector<HTMLElement>(`[data-account-probe="${k}"]`)?.offsetWidth ?? Infinity;
    const room = narrowRef.current ? 0 : roomFor(header, holder) - 1;
    setForm(room >= width("full") ? "full" : room >= width("name") ? "name" : "avatar");
  }, [bar]);
  useLayoutEffect(read);
  useEffect(() => {
    const header = bar.current;
    if (!header || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(read);
    sizes.observe(header);
    const right = header.querySelector("[data-route-slot=right]");
    if (right) sizes.observe(right);
    // a title or a crumb that changes inside a slot of the same size resizes nothing
    const texts = new MutationObserver(read);
    texts.observe(header, { childList: true, characterData: true, subtree: true });
    document.fonts?.addEventListener?.("loadingdone", read);
    return () => {
      sizes.disconnect();
      texts.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", read);
    };
  }, [bar, read]);

  const avatar = (
    <span aria-hidden className="inline-flex shrink-0">
      <LetterAvatar name={name} src={avatarSrc} size="md" />
    </span>
  );
  const probe = (k: "full" | "name") => (
    <span data-account-probe={k} className={cn("flex items-center", TEXT_FORM)}>
      <span className="w-8 shrink-0" />
      <span>
        <span data-text={name} className={cn(NAME, PROBE_TEXT)} />
        {k === "full" && <span data-text={detail} className={cn(DETAIL, PROBE_TEXT)} />}
      </span>
    </span>
  );
  return (
    <div ref={ref} data-route-account="" data-form={form} className="relative shrink-0 ml-1 flex items-center max-md:hidden">
      <span aria-hidden className="invisible pointer-events-none absolute top-0 right-0 flex w-max">
        {detail && probe("full")}
        {probe("name")}
      </span>
      <Menu
        data-semi="AccountMenu"
        {...menu}
        trigger={
          <Tooltip content={form === "avatar" ? name : null}>
            <button
              type="button"
              // the text forms are named by their visible text (WCAG 2.5.3); the avatar alone by the label
              aria-label={form === "avatar" ? menu.label : undefined}
              className={cn(
                "semi-icon-btn h-control rounded-full flex items-center shrink-0 cursor-pointer hover:bg-item-hover motion-safe:active:scale-(--motion-press) transition-hover",
                form === "avatar" ? "w-control justify-center" : TEXT_FORM,
                FOCUS_RING,
              )}
            >
              {avatar}
              {form !== "avatar" && (
                <span>
                  <span className="sr-only">{t.account}: </span>
                  <span data-account-name="" className={NAME}>{name}</span>
                  {form === "full" && " "}
                  {form === "full" && <span data-account-detail="" className={DETAIL}>{detail}</span>}
                </span>
              )}
            </button>
          </Tooltip>
        }
      />
    </div>
  );
}
