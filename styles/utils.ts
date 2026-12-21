// Small shared helpers of the Semi classes (no dependencies).

/** Join class names, skipping falsy parts: cn(BTN_PRIMARY, busy && "opacity-60", className). Later classes are
 * appended, not merged: to change a Semi surface pick another constant / prop instead of overriding it. */
export function cn(...parts: Array<string | false | null | undefined | 0>): string {
  return parts.filter(Boolean).join(" ");
}

/** Keyboard focus ring for custom controls (buttons, tabs, options). Visible on keyboard focus only. */
export const FOCUS_RING =
  "outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid";

/** Press feedback (#218; three sizes since round 114c, E4): the pressed element itself (never its text span, so a label cannot
 * shift) shrinks by about 2px whatever its width, in the hover timing (`transition-hover` carries `scale`). Only where motion
 * is welcome (`motion-safe:`), so reduced motion keeps it still. CSS cannot divide by the width, so there are three steps,
 * chosen by what is pressed: `PRESS_ICON` (0.95, `--motion-press-icon`) an icon-only control under about 48px: icon buttons,
 * checkboxes, switches, dots; `PRESS` (0.98, `--motion-press`) a button, chip, toggle, tab or inline item; `PRESS_ROW` (0.99,
 * `--motion-press-row`) a wide row you press, 160px and up (a nav item: `data-nav-item` does it for you). Never a literal
 * `scale-[0.98]` (lint `hand-press`). Buttons, icon buttons, chips, toggles, checkboxes and switches only: never a list
 * item, a card or a table row (a large surface that shrinks looks broken); those press with their hover fill (`active:bg-item-hover`,
 * see PRESSABLE). */
export const PRESS = "motion-safe:active:scale-(--motion-press)";
/** `PRESS` for an icon-only control under about 48px (0.95 = the same shrink in px as the 0.98 of a button). */
export const PRESS_ICON = "motion-safe:active:scale-(--motion-press-icon)";
/** `PRESS` for a wide row of 160px and up that is pressed as a control (0.99). A nav item already has it (`data-nav-item`). */
export const PRESS_ROW = "motion-safe:active:scale-(--motion-press-row)";

/** The click area of a control drawn smaller than 24px (a dot, a thumb, a text button in a line): at least 24 × 24 px
 * around its centre (WCAG 2.5.8), 44 × 44 px on a touch screen (and on every touch width under a text size, `semi-touch:`), from a pseudo-element, so the visible size and the
 * layout stay. The control needs `relative` (or another position) and no ::before of its own. */
export const HIT_AREA =
  "before:absolute before:top-1/2 before:left-1/2 before:size-6 before:min-w-full before:min-h-full before:-translate-1/2 max-sm:any-pointer-coarse:before:size-[44px] semi-touch:before:size-(--semi-touch-target)";

/** Marks a flex row of icon-only controls (#250). Since 1.12.0 it changes nothing: from 640px touch screens use the
 * desktop sizes and gaps, and below it the controls are 44px themselves. Kept so existing rows still compile; leave it out
 * of new code and keep a plain gap class. */
export const TOUCH_ROW = "semi-touch-row";

/** The chosen segment of a segmented control (Toggle, theme / style switcher). The tonal fill alone
 * is too faint to tell which one is on, so an inset control-line ring marks it at ≥ 3:1 (WCAG 1.4.11). */
export const SEGMENT_ON = "bg-raised text-strong ring-1 ring-inset ring-control-line";

/** Full-screen backdrop of modals, dialogs and sheets (themed overlay colour + blur). Add a z-* layer. */
export const OVERLAY = "fixed inset-0 bg-overlay backdrop-blur-lg";
