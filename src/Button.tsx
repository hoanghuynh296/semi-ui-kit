"use client";

// Button and Spinner: the component form of BTN_* / MODAL_BTN_* (docs/DESIGN_SYSTEM.md §9).
// Icon-only buttons must carry an aria-label (the type requires it); loading keeps the width and blocks clicks.
import React, { useContext } from "react";
import Link from "next/link";
import { ExternalLink } from "./ExternalLink";
import { Icon, type IconName } from "./Icon";
import { buttonClass, type ButtonSizeName, type ButtonVariantName } from "../styles/buttons";
import { CountBadge } from "./CountBadge";
import { showsText } from "./buttonText";
import { NAV_BUTTON, NAV_LABEL, NavLabelContext } from "./navLabel";
import { cn } from "../styles/utils";

/** Indeterminate activity mark for a button or field running its own action (§13b: no page spinners). */
export function Spinner({ className = "w-4 h-4", label }: { className?: string; label?: string }) {
  return (
    <svg data-semi="Spinner"
      viewBox="0 0 24 24"
      fill="none"
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("animate-spin shrink-0", className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="14 43" />
    </svg>
  );
}

/**
 * 1.0 variants (#146): `subtle` (default, ordinary actions) · `surface` (toolbar actions) · `inverse` (the main action of a
 * card or a list title row) · `outline` (beside an inverse one) · `ghost` (icon buttons, the nav bottom row) · `primary`
 * (the one main button of a page, a dialog or the nav: neutral unless the product opts into the brand) · `brand` /
 * `secondary` (brand fills, opt-in per button) · `danger` (solid red, #189) · `danger-subtle` (the danger tint, the
 * pre-#189 look).
 */
export type ButtonVariant = ButtonVariantName;
export type ButtonSize = ButtonSizeName;

type Base = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  ref?: React.Ref<HTMLButtonElement>;
  /**
   * Look of the button. `subtle` ordinary action · `surface` toolbar action · `inverse` the main action of a card or a
   * list title row · `outline` beside an inverse one · `ghost` icon buttons, the nav bottom row · `primary` the one
   * main button of a page, a dialog (its commit) or the nav: the neutral inverse fill, or the brand primary when the
   * whole product opts in (`data-buttons="brand"` on `<html>`, or `"buttons": "brand"` in `brand.json`) · `brand` the
   * brand primary whatever the product's main buttons are: its one signature action · `secondary` the brand secondary
   * (the primary when the brand has none), only when the app's owner asks · `danger` a destructive action: solid red
   * with white text · `danger-subtle` a destructive action that is not the main one: the danger tint and line with
   * danger text.
   * Disabled is neutral for every variant.
   * @default "subtle"
   */
  variant?: ButtonVariant;
  /**
   * md = h-control (34px, 14px text) · lg = 40px, 14px text: the one call to action of a page header (lint
   * `one-large-button`) · sm = 28px, text-control (12px) (dense rows, toolbars) · xs = 24px, text-control (12px) (the inverse pill of a list
   * title row) · pill = 24px, text-control (12px), fully rounded (a small pill CTA) · modal = 44px and 15px text on phones,
   * h-control from sm (dialog footers, a full-width commit). On a touch phone every size is at least 44 × 44px.
   * @default "md"
   */
  size?: ButtonSize;
  /** Attention count (brand fill, "99+" cap): after the text of a button with text (neutral on a brand or danger fill); at the top-right corner of an icon button, and wherever the children are not plainly text (an `<Icon>`, a label in a component or hidden at some width): unread, waiting jobs. 0 hides it. The drawn badge is aria-hidden: with an `aria-label`, say the count in it ("Thông báo, 12 chưa đọc"); without one, Button adds the count as screen-reader text. */
  badge?: number;
  /** Leading icon from the Semi registry. */
  icon?: IconName;
  /** Shows a spinner in place of the icon and blocks clicks (aria-busy). */
  loading?: boolean;
  fullWidth?: boolean;
  /**
   * `round`: fully round instead of the control radius: a circle with `iconOnly` (media tiles, overlay headers,
   * carousel arrows), a pill otherwise (the inverse pill of a list title row, `size="xs"`). Lint `raw-pill-button` flags
   * hand-made ones.
   * @default "default"
   */
  shape?: "default" | "round";
  /**
   * A link that looks like a button: draws `next/link` with the same look. For going somewhere (another page, a new
   * record's form, a file), never for an action; an `onClick` still runs. While `disabled` or `loading` it is a disabled
   * button (a link cannot be disabled). `ref` then holds the anchor.
   */
  href?: string;
  /** With `href`: `"_blank"` opens a new tab (`rel` is then `noopener noreferrer` unless given). An `http(s)://` address
   *  always does: it is drawn with `ExternalLink`. */
  target?: string;
  /** With `href`. */
  rel?: string;
  /** With `href`: download instead of navigating. */
  download?: string | boolean;
};

export type ButtonProps =
  | (Base & { iconOnly?: false; children: React.ReactNode })
  | (Base & { iconOnly: true; icon: IconName; "aria-label": string; children?: never });

/** A solid fill that may be the brand's: the brand count would sink in it, so it is neutral there. */
const SOLID: ButtonVariant[] = ["primary", "brand", "secondary", "danger"];

/** The action control (docs/DESIGN_SYSTEM.md §9): `subtle` by default, `primary` for the one main action (neutral unless opted into the brand), `danger` for a destructive one. */
export function Button({
  ref,
  variant = "subtle",
  size = "md",
  icon,
  loading = false,
  fullWidth = false,
  iconOnly = false,
  shape = "default",
  badge,
  type = "button",
  disabled,
  className,
  children,
  href,
  target,
  rel,
  download,
  ...rest
}: ButtonProps) {
  // its role: icon-sm in a 24px button, beside text-control in a 28px one (also icon-only), else icon-lg alone, icon-md with text
  const iconCls =
    size === "xs" || size === "pill" ? "icon-sm icon-unset-3" : size === "sm" ? "icon-md-control icon-unset-3.5" : cn(iconOnly ? "icon-lg" : "icon-md", size === "modal" || size === "lg" ? "icon-unset-4" : "icon-unset-3.5");
  // the count follows text the button draws; over an icon, and where a label may be hidden, it stays on the corner
  const inline = !iconOnly && showsText(children);
  // in a phone item screen's title row a labelled button with an icon shows the icon (navLabel.ts)
  const symbol = useContext(NavLabelContext) && Boolean(icon) && !iconOnly;
  const look = buttonClass(variant, size, { iconOnly, round: shape === "round", fullWidth, className: symbol ? cn(className, NAV_BUTTON) : className });
  const content = (
    <>
      {loading ? <Spinner className={iconCls} /> : icon && <Icon name={icon} className={iconCls} />}
      {!iconOnly && (symbol ? <span className={NAV_LABEL}>{children}</span> : children)}
      {badge ? (inline ? <CountBadge count={badge} tone={SOLID.includes(variant) ? "neutral" : undefined} className="shrink-0" aria-hidden /> : <CountBadge count={badge} corner aria-hidden />) : null}
      {/* No aria-label to carry the count: screen readers get it from here (the drawn badge is aria-hidden). */}
      {badge && badge > 0 && !rest["aria-label"] && !rest["aria-labelledby"] ? <span className="sr-only">{` (${badge > 99 ? "99+" : badge})`}</span> : null}
    </>
  );
  const title = iconOnly ? rest["aria-label"] : undefined;
  if (href !== undefined && !disabled && !loading) {
    // another site: ExternalLink (always a new tab), as every link that leaves the app
    const external = /^https?:\/\//.test(href);
    const Anchor = (external ? ExternalLink : Link) as typeof Link;
    return (
      <Anchor
        data-semi="Button"
        {...(rest as unknown as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        ref={ref as unknown as React.Ref<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel ?? (target === "_blank" ? "noopener noreferrer" : undefined)}
        download={download}
        title={rest.title ?? title}
        className={look}
      >
        {content}
      </Anchor>
    );
  }
  return (
    <button data-semi="Button" ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} title={title} className={look} {...rest}>
      {content}
    </button>
  );
}
