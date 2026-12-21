"use client";

// Internal (not exported from index): the strip at the bottom of AppShell's nav (B1). It holds what is app-wide, in this order:
// the account avatar, the system items (Settings: icon buttons with their route, active mark, badge and tooltip), the assistant
// (`header.floatAction`), the app's header actions (search…), the product's `tools` and the ⋯ (`toolsMenu`). A row in the
// expanded nav, one vertical column in the rail (tooltips and menus to the right). At most MAX_STRIP_SLOTS slots, the avatar
// included: with more, the last slot is a "more" menu that lists the rest with labels (E5). What still does not fit goes
// there too, by measuring (a short rail, a narrow row).
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ShellFloatAction } from "./floatDock";
import { Icon } from "./Icon";
import { useSemiLocale } from "./locale";
import { Menu, Tooltip, TooltipSideContext, type MenuItem } from "./Overlay";
import type { ShellPhoneStore } from "./shellPhone";
import type { ShellNavItem, ShellTool } from "./AppShell";
import { NavMark, navMark } from "./navMark";
import { cn, FOCUS_RING, TOUCH_ROW } from "../styles/utils";

const TOOL_BASE = "semi-icon-btn motion-safe:active:scale-(--motion-press-icon) relative w-control h-control semi-touch:size-(--semi-touch-target) shrink-0 rounded-control flex items-center justify-center transition-hover cursor-pointer";
/** A place with nothing in it yet (the server's, before the header's node moves in) is the size of one tool. */
const HOLD = "empty:block empty:w-control empty:h-control semi-touch:empty:size-(--semi-touch-target) empty:shrink-0";
const TOOL_CLASS = cn(TOOL_BASE, "text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover", FOCUS_RING);
/** The system item of the page that is open: the nav's selected fill (the strip has no sliding mark: it is a row of icons). */
const TOOL_ON = cn(TOOL_BASE, "bg-item-selected text-strong", FOCUS_RING);
/** The most slots the strip has, the account avatar included; the last is the "more" menu when there are more (E5). */
export const MAX_STRIP_SLOTS = 5;

/** How many of `entries` (system items, the assistant, tools) are drawn: all when slots + entries + the ⋯ fit in MAX_STRIP_SLOTS, else what leaves one slot for the ⋯. */
export function stripCap(fixed: number, entries: number, hasMenu: boolean): number {
  return fixed + entries + (hasMenu ? 1 : 0) > MAX_STRIP_SLOTS ? Math.max(0, MAX_STRIP_SLOTS - fixed - 1) : entries;
}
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

/** One of the strip's own buttons: a system item (a nav item drawn as an icon), the assistant, or a product tool. */
type StripEntry = { kind: "system" | "float" | "tool"; tool: ShellTool; item?: ShellNavItem };

export interface NavStripProps {
  tools: ShellTool[];
  toolsMenu: MenuItem[];
  /** The system items (Settings…): ordinary nav items drawn here as icon buttons, after the avatar. */
  system?: ShellNavItem[];
  /** The open page's nav ids: a system item is on while one of them is its own. */
  activeId?: string;
  activeTopId?: string;
  /** A system item's tooltip (its label and shortcut) and its shortcut number (`data-nav-index`, the number badge while Alt is held). */
  tipOf?: (item: ShellNavItem) => React.ReactNode;
  indexOf?: (id: string) => number;
  keysShown?: boolean;
  /** How many slots the header's own nodes (the avatar, the actions) take: the cap before they are measured. */
  fixedSlots?: number;
  /** Which of the header's nodes (the avatar, the actions) move in after mount: the server's strip keeps their room, so the nav does not jump when the page hydrates. */
  reserve?: { account?: boolean; actions?: boolean };
  /** The app's main header action: an icon button here. */
  float?: ShellFloatAction;
  store: ShellPhoneStore;
  /** The nav is the rail: a vertical column. */
  rail: boolean;
  asideRef: React.RefObject<HTMLElement | null>;
  onSelect?: (id: string) => void;
}

export function NavStrip({ tools, toolsMenu, system = [], activeId, activeTopId, tipOf, indexOf, keysShown, fixedSlots = 0, reserve, float, store, rail, asideRef, onSelect }: NavStripProps) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const entries = useMemo<StripEntry[]>(
    () => [
      ...system.map((item): StripEntry => ({
        kind: "system",
        item,
        tool: { id: item.id, label: item.label, icon: item.icon, iconHidden: item.iconHidden, href: item.href, external: item.external, onClick: item.onClick, menu: item.menu, count: item.count },
      })),
      ...(float ? [{ kind: "float", tool: { id: "float", label: float.label, icon: float.icon, href: float.href, onClick: float.onClick } } as StripEntry] : []),
      ...tools.map((tool): StripEntry => ({ kind: "tool", tool })),
    ],
    [system, float, tools],
  );
  const [shown, setShown] = useState(() => stripCap(fixedSlots, entries.length, toolsMenu.length > 0));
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
      const more = k < entries.length || toolsMenu.length > 0 ? 1 : 0;
      const items = fixed.length + k + more;
      return fixedExtent + (k + more) * s + Math.max(0, items - 1) * gap;
    };
    // the slots first (E5), then the room as a safety
    let k = stripCap(fixed.length, entries.length, toolsMenu.length > 0);
    while (k > 0 && extent(k) > room + 0.5) k--;
    setShown(k);
  }, [asideRef, entries.length, toolsMenu.length]);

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

  const visible = entries.slice(0, shown);
  const hidden = entries.slice(shown);
  const hiddenCount = hidden.reduce((n, x) => n + (x.tool.count ?? 0), 0);
  const hiddenDot = hidden.some((x) => x.item && navMark(x.item, x.item.children));
  const more: MenuItem[] = [...hidden.flatMap((x) => overflowItems(x.tool, onSelect)), ...toolsMenu.map((it, i) => (i === 0 && hidden.length ? { ...it, separator: true } : it))];
  const placement = rail ? ("right" as const) : ("below" as const);

  const renderEntry = ({ kind, tool, item }: StripEntry) => {
    const on = Boolean(item && (activeId === item.id || activeTopId === item.id));
    const n = item && indexOf ? indexOf(item.id) : 0;
    const cls = on ? TOOL_ON : TOOL_CLASS;
    // the name is the label, then the visible count (axe label-content-name-mismatch): "Thông báo 12"
    const inner = (
      <>
        <Icon name={tool.icon ?? "box"} size="lg" className={cn("icon-unset-4", tool.iconHidden && "opacity-0")} />
        <span className="sr-only">{tool.label} </span>
        {item ? <NavMark mark={navMark(item, item.children)} className={cn("absolute -top-1 -right-1", keysShown && n && "opacity-0")} /> : countBadge(tool.count)}
        {item && keysShown && n ? (
          <span aria-hidden data-nav-num={n} className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-chip bg-raised text-chrome leading-4 text-strong tabular-nums text-center">
            {n}
          </span>
        ) : null}
      </>
    );
    const extra = {
      "data-nav-tool": "",
      ...(kind === "float" ? { "data-nav-float": "" } : {}),
      ...(kind === "system" ? { "data-nav-system-item": "", ...(n ? { "data-nav-index": n } : {}) } : {}),
    };
    const tip = item && tipOf ? tipOf(item) : tool.label;
    if (tool.menu) {
      return (
        <Menu
          key={tool.id}
          align="left"
          placement={placement}
          label={tool.label}
          items={tool.menu}
          trigger={
            <Tooltip content={tip} side={side}>
              <button type="button" {...extra} className={cls}>
                {inner}
              </button>
            </Tooltip>
          }
        />
      );
    }
    const press = () => (kind === "float" ? tool.onClick?.() : tool.onClick ? tool.onClick() : onSelect?.(tool.id));
    return (
      <Tooltip key={tool.id} content={tip} side={side}>
        {tool.href ? (
          <Link
            href={tool.href}
            {...extra}
            target={tool.external ? "_blank" : undefined}
            rel={tool.external ? "noopener noreferrer" : undefined}
            aria-current={on ? "page" : undefined}
            onClick={() => (kind === "float" ? tool.onClick?.() : onSelect?.(tool.id))}
            className={cls}
          >
            {inner}
          </Link>
        ) : (
          <button type="button" {...extra} aria-current={on && !tool.onClick ? "page" : undefined} onClick={press} className={cls}>
            {inner}
          </button>
        )}
      </Tooltip>
    );
  };

  // the strip's order: the avatar, the system items, the assistant, the header's actions (search…), the tools, the ⋯
  const first = visible.filter((e) => e.kind !== "tool");
  const rest = visible.filter((e) => e.kind === "tool");

  return (
    <TooltipSideContext.Provider value={side}>
      <div
        ref={ref}
        data-semi-nav-tools=""
        className={cn("shrink-0 px-(--semi-nav-pad) pt-3 pb-4 border-t border-divider flex flex-row items-center gap-1", TOUCH_ROW, "@max-[120px]/nav:flex-col")}
      >
        {/* the account avatar and the header's actions (search…) are drawn by the route header's nodes, moved here (shellPhone.tsx) */}
        <div ref={places.account} className={cn("contents", reserve?.account && HOLD)} />
        {first.map(renderEntry)}
        <div ref={places.actions} className={cn("contents", reserve?.actions && HOLD)} />
        {rest.map(renderEntry)}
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
                  {hiddenCount ? countBadge(hiddenCount) : hiddenDot ? <NavMark mark={{ dot: true }} className="absolute -top-0.5 -right-0.5" /> : null}
                </button>
              </Tooltip>
            }
          />
        )}
      </div>
    </TooltipSideContext.Provider>
  );
}
