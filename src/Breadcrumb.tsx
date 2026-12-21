"use client";

// Where the page sits in the app: a trail of links, the last item is the current page. Long trails collapse their
// middle items into a "…" menu (maxItems).
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { Menu } from "./Overlay";
import { useSemiLocale } from "./locale";
import { FOCUS_RING, cn } from "../styles/utils";

// touch phones (pointer-coarse + max-sm): every link and the "…" button is a 44 × 44px target; the trail grows taller
// rather than giving its links areas that overlap the chevrons and each other (#187). Inside a text size a 44px link has
// room for marks around its centred text, so it drops the semi-marks pair (pt + negative mt): that pair pulled its box
// 0.12em above the "…" button and the other items of the row (#294).
const LINK_HIT = "min-h-6 min-w-6 pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 pointer-coarse:max-sm:justify-center semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) semi-touch:justify-center semi-touch:pt-0 semi-touch:mt-0";

export interface BreadcrumbItem {
  label: string;
  /** Link of the item; the last item is the current page and needs none. */
  href?: string;
  icon?: IconName;
}

export function Breadcrumb({
  items,
  maxItems = 4,
  className,
  "aria-label": ariaLabel,
}: {
  items: BreadcrumbItem[];
  /** More items than this collapse the middle ones into a "…" menu (first + last two stay). */
  maxItems?: number;
  className?: string;
  /** Name of the trail (default: locale `breadcrumb`, "Đường dẫn"). Only needed when a page has two trails, so their
   *  landmarks differ. */
  "aria-label"?: string;
}) {
  const t = useSemiLocale();
  const router = useRouter();
  const collapse = items.length > maxItems && maxItems >= 3;
  const hidden = collapse ? items.slice(1, items.length - 2) : [];
  const shown: (BreadcrumbItem | "more")[] = collapse ? [items[0], "more", ...items.slice(-2)] : items;
  return (
    <nav data-semi="Breadcrumb" aria-label={ariaLabel ?? t.breadcrumb} className={className}>
      <ol className="flex flex-wrap items-center gap-1 text-control">
        {shown.map((it, i) => {
          const last = i === shown.length - 1;
          return (
            <li key={i} className="flex items-center gap-1 min-w-0">
              {it === "more" ? (
                <Menu
                  label={t.showHidden}
                  align="left"
                  items={hidden.map((h) => ({ label: h.label, icon: h.icon, onSelect: () => h.href && router.push(h.href) }))}
                  trigger={
                    <button type="button" aria-label={t.showHidden} className={cn("inline-flex items-center justify-center px-1 rounded-chip text-muted motion-safe:active:scale-(--motion-press-icon) transition-hover hover:text-strong", LINK_HIT, FOCUS_RING)}>
                      …
                    </button>
                  }
                />
              ) : last ? (
                <span aria-current="page" className="inline-flex items-center gap-1 font-medium text-strong truncate semi-marks">
                  {it.icon && <Icon name={it.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
                  {it.label}
                </span>
              ) : it.href ? (
                <Link href={it.href} className={cn("inline-flex items-center gap-1 text-muted hover:text-strong rounded-chip active:opacity-70 transition-hover truncate semi-marks", LINK_HIT, FOCUS_RING)}>
                  {it.icon && <Icon name={it.icon} size="md-control" className="icon-unset-3.5 shrink-0" />}
                  {it.label}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 text-muted truncate semi-marks">{it.label}</span>
              )}
              {!last && <Icon name="chevron" size="sm" className="text-muted shrink-0" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
