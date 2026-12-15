"use client";

// Internal (not exported from index): the strip at the bottom of AppShell's nav (B1), pinned under the system group. It holds
// what is app-wide: the account avatar, the assistant (`header.floatAction`), the app's header actions (search…), the
// product's `tools` and the ⋯ (`toolsMenu`). A row in the expanded nav, one vertical column in the rail (tooltips and menus
// to the right). What does not fit goes into the ⋯, by measuring.
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ShellFloatAction } from "./floatDock";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { Menu, Tooltip, TooltipSideContext, type MenuItem } from "./Overlay";
import type { ShellPhoneStore } from "./shellPhone";
import type { ShellTool } from "./AppShell";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";

const TOOL_CLASS = cn("semi-icon-btn motion-safe:active:scale-[0.98] relative w-control h-control semi-touch:size-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover cursor-pointer", FOCUS_RING);
/** The most of the nav's height the strip may take in the rail before tools go into the ⋯. */
const COLUMN_SHARE = 0.4;

const countBadge = (count?: number) =>
  count ? (
    // semi-lint-allow brand-colour-use: the attention count badge
    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary text-badge leading-4 tabular-nums text-center">
      {count > 99 ? "99+" : count}
    </span>
  ) : null;

/** A tool that fell into the ⋯ as menu items: a link or action is one item, a tool with its own menu a group of its items. */
function overflowItems(tool: ShellTool, onSelect?: (id: string) => void): MenuItem[] {
  if (tool.menu) return tool.menu.map((it) => ({ ...it, group: tool.label }));
  const run = () => (tool.onClick ? tool.onClick() : onSelect?.(tool.id));
  const count = tool.count ? (tool.count > 99 ? "99+" : String(tool.count)) : undefined;
  // semi-lint-allow external-link: a menu item has no target of its own, so an external tool opens its tab from onSelect
  if (tool.href && tool.external) return [{ label: tool.label, icon: tool.icon, shortcut: count, onSelect: () => { onSelect?.(tool.id); window.open(tool.href, "_blank", "noopener,noreferrer"); } }];
  return [{ label: tool.label, icon: tool.icon ?? "box", href: tool.href, shortcut: count, onSelect: run }];
}

/** The flex items of a row, looking through `display: contents` holders; hidden ones (an empty node) are left out. */
function flexItems(el: HTMLElement): HTMLElement[] {
  return [...el.children].flatMap((c) => {
    const k = c as HTMLElement;
    if (getComputedStyle(k).display === "contents") return flexItems(k);
    return k.getClientRects().length ? [k] : [];
  });
}

export interface NavStripProps {
  tools: ShellTool[];
  toolsMenu: MenuItem[];
  /** The app's main header action: an icon button here. */
  float?: ShellFloatAction;
  store: ShellPhoneStore;
  /** The nav is the rail: a vertical column. */
  rail: boolean;
  asideRef: React.RefObject<HTMLElement | null>;
  onSelect?: (id: string) => void;
}

export function NavStrip({ tools, toolsMenu, float, store, rail, asideRef, onSelect }: NavStripProps) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(tools.length);
  // a tool's size, kept while none is drawn
  const size = useRef({ w: 0, h: 0 });
  const side = rail ? "right" : "top";
  const places = useMemo(() => ({ account: store.strip("account"), actions: store.strip("actions") }), [store]);

  const fit = useCallback(() => {
    const el = ref.current;
    const aside = asideRef.current;
    if (!el || !aside || !el.getClientRects().length) return; // the nav is hidden (a phone)
    const vertical = getComputedStyle(el).flexDirection === "column";
    const tool = el.querySelector<HTMLElement>("[data-nav-tool]");
    if (tool) size.current = { w: tool.getBoundingClientRect().width, h: tool.getBoundingClientRect().height };
    const s = (vertical ? size.current.h : size.current.w) || 32;
    const cs = getComputedStyle(el);
    const gap = parseFloat(vertical ? cs.rowGap : cs.columnGap) || 0;
    const fixed = flexItems(el).filter((k) => !k.hasAttribute("data-nav-tool") && !k.hasAttribute("data-nav-more"));
    const fixedExtent = fixed.reduce((sum, k) => sum + (vertical ? k.getBoundingClientRect().height : k.getBoundingClientRect().width), 0);
    const room = vertical ? aside.clientHeight * COLUMN_SHARE : el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const extent = (k: number) => {
      const more = k < tools.length || toolsMenu.length > 0 ? 1 : 0;
      const items = fixed.length + k + more;
      return fixedExtent + (k + more) * s + Math.max(0, items - 1) * gap;
    };
    let k = tools.length;
    while (k > 0 && extent(k) > room + 0.5) k--;
    setShown(k);
  }, [asideRef, tools.length, toolsMenu.length]);

  useLayoutEffect(() => {
    fit();
    const el = ref.current;
    const aside = asideRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (aside) ro.observe(aside);
    // the app's own actions arrive or leave (a node moved in): measure again
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [fit, rail, asideRef]);

  const visible = tools.slice(0, shown);
  const hidden = tools.slice(shown);
  const hiddenCount = hidden.reduce((n, x) => n + (x.count ?? 0), 0);
  const more: MenuItem[] = [...hidden.flatMap((x) => overflowItems(x, onSelect)), ...toolsMenu.map((it, i) => (i === 0 && hidden.length ? { ...it, separator: true } : it))];
  const placement = rail ? ("right" as const) : ("below" as const);

  const renderTool = (tool: ShellTool) => {
    // the name is the label, then the visible count (axe label-content-name-mismatch): "Thông báo 12"
    const inner = (
      <>
        <Icon name={tool.icon ?? "box"} size="lg" className={cn("icon-unset-4", tool.iconHidden && "opacity-0")} />
        <span className="sr-only">{tool.label} </span>
        {countBadge(tool.count)}
      </>
    );
    if (tool.menu) {
      return (
        <Menu
          key={tool.id}
          align="left"
          placement={placement}
          label={tool.label}
          items={tool.menu}
          trigger={
            <Tooltip content={tool.label} side={side}>
              <button type="button" data-nav-tool="" className={TOOL_CLASS}>
                {inner}
              </button>
            </Tooltip>
          }
        />
      );
    }
    return (
      <Tooltip key={tool.id} content={tool.label} side={side}>
        {tool.href ? (
          <Link
            href={tool.href}
            data-nav-tool=""
            target={tool.external ? "_blank" : undefined}
            rel={tool.external ? "noopener noreferrer" : undefined}
            onClick={() => onSelect?.(tool.id)}
            className={TOOL_CLASS}
          >
            {inner}
          </Link>
        ) : (
          <button type="button" data-nav-tool="" onClick={() => (tool.onClick ? tool.onClick() : onSelect?.(tool.id))} className={TOOL_CLASS}>
            {inner}
          </button>
        )}
      </Tooltip>
    );
  };

  const floatInner = float && (
    <>
      <Icon name={float.icon} size="lg" className="icon-unset-4" />
      <span className="sr-only">{float.label}</span>
    </>
  );

  return (
    <TooltipSideContext.Provider value={side}>
      <div
        ref={ref}
        data-semi-nav-tools=""
        className={cn("shrink-0 px-(--semi-nav-pad) pt-3 pb-4 border-t border-divider flex flex-row items-center gap-1", TOUCH_ROW, "@max-[120px]/nav:flex-col")}
      >
        {/* the account avatar and the header's actions (search…) are drawn by the route header's nodes, moved here (shellPhone.tsx) */}
        <div ref={places.account} className="contents" />
        {float && (
          <Tooltip content={float.label} side={side}>
            {float.href ? (
              <Link href={float.href} data-nav-float="" onClick={float.onClick} className={TOOL_CLASS}>
                {floatInner}
              </Link>
            ) : (
              <button type="button" data-nav-float="" onClick={float.onClick} className={TOOL_CLASS}>
                {floatInner}
              </button>
            )}
          </Tooltip>
        )}
        <div ref={places.actions} className="contents" />
        {visible.map(renderTool)}
        {more.length > 0 && (
          <Menu
            align="left"
            placement={placement}
            label={t.moreTools}
            items={more}
            trigger={
              <Tooltip content={t.moreTools} side={side}>
                <button type="button" data-nav-tool="" data-nav-more="" aria-label={hiddenCount ? `${t.moreTools} (${hiddenCount})` : t.moreTools} className={TOOL_CLASS}>
                  <Icon name="more" size="lg" className="icon-unset-4" />
                  {countBadge(hiddenCount)}
                </button>
              </Tooltip>
            }
          />
        )}
      </div>
    </TooltipSideContext.Provider>
  );
}
