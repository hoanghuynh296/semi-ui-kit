/** Options of a pane people can hide (`ListReaderLayout hideList`; 1.5.0+) or collapse to a rail (`Page hideSubNav`, an alias since round 114b: the SubNav always collapses, these options tune it). */
export interface PaneHideOptions {
  /** Start hidden (the sub-nav: collapsed to its rail). One that arrives late (the options, a `subNav` that loads) applies until the person or a remembered choice decides. @default false */
  defaultHidden?: boolean;
  /**
   * Remember the choice on this device under this name (localStorage). The list reads it after mount: on a hard load the page shifts
   * once when it differs from `defaultHidden`; without it every visit starts with `defaultHidden`. The SubNav is remembered per page
   * without it (one key from the folder its route items share, else the route) and reads it before paint: no shift.
   */
  storageKey?: string;
  /** Alt / ⌥ + `\` (list) or `[` (sub-nav), by key position. `false` turns the shortcut off. @default true */
  shortcut?: boolean;
  /** Told after every change by the person (the toggle or the shortcut), not when a remembered choice is read. */
  onHiddenChange?: (hidden: boolean) => void;
}
