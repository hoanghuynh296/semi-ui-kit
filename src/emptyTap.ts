// What a tap inside the main nav or a SubNav card leaves alone (B4, B5): one list for both, so an "empty area" means the same.
// A control, a field, a link, a menu or dialog (also one a child draws in a portal), the product's own footer (`data-nav-keep`),
// a group's label (`data-subnav-label`) and the SubNav's pinned `header`.
export const KEEPS_TAP =
  'a, button, input, select, textarea, summary, label, [role="button"], [role="link"], [role="menuitem"], [role="menu"], [role="dialog"], [tabindex], [contenteditable], [data-nav-keep], [data-subnav-label], [data-subnav-header]';

/** True when `target` is an empty area of `container`: inside it in the DOM (not a portal child bubbling through React) and not on what `KEEPS_TAP` names. */
export function isEmptyAreaTap(container: Element, target: EventTarget | null): boolean {
  const el = target as Element | null;
  return Boolean(el && container.contains(el) && !el.closest?.(KEEPS_TAP));
}
