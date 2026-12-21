"use client";

// Search and filters (#99, C-032 L3; 1.0 #149): one filter chip per facet on a single line (icon, label, count when
// active, chevron), a multi-select popover per chip, ‹ › when the row overflows, "Xoá lọc", and sort + "Chọn" (select
// mode) at the end. In selection mode, "n đã chọn" (600) and bulk actions (at most one filled button, rest in •••)
// replace the right side at the exact same height so nothing pushes the list down.
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "./Button";
import { BAR_ICON } from "./barIcon";
import { Icon, type IconName } from "./Icon";
import { cueInset, useScrollCue } from "./scrollCue";
import { SegmentedControl } from "./SegmentedControl";
import { Popover } from "./Popover";
import { Menu, type MenuItem } from "./Overlay";
import { useSemiLocale } from "./locale";
import { composing, FilterSingleSearch, NoResults, POPOVER_SEARCH, PANEL_SEARCH, SearchField, SearchPlacement, useOptionSearch } from "./FilterSearch";
import { Checkbox } from "./Choice";
import { MenuWrapContext } from "./menuWrap";
import { OneRowBarContext } from "./oneRowBar";
import {
  activeFilterCount,
  clearFilters,
  FILTER_PARAM_PREFIX,
  formatSort,
  parseSort,
  readFilters,
  readSort,
  writeFilters,
  writeSort,
  type FilterDef,
  type FilterSpec,
  type FilterValues,
} from "./filterParams";
import type { DataTableSort } from "./DataTable";
import type { SortDef } from "./SearchPill";
import { currentSearch, patchSearch, subscribeUrl, writeSearch } from "./urlState";
import { cn } from "../styles/utils";
import { scrollFade } from "./scrollFade";

/** The one filled bulk action shown directly on the filter row in selection mode; every other action goes into •••. */
export interface BulkAction {
  /**
   * The button's name. In a `StickyContextBar`: from lg it is hidden behind the `icon` (kept as the accessible name);
   * without an `icon` it shows, cut at 160px; it is the `title` at every width. Keep a count of ticked rows out of it:
   * the width, and so the bar's number of rows, would follow the selection.
   */
  label: string;
  /** In a `StickyContextBar`, from lg, the button shows this alone. */
  icon?: IconName;
  onClick: (selectedIds: string[]) => void;
  /** Button variant (default `"inverse"` inside a content card; never add a second main or brand button). */
  variant?: "inverse" | "primary" | "brand" | "subtle" | "surface";
  disabled?: boolean;
}

/**
 * Selection state and bulk actions of `FilterChipRow` and `PhoneFilterBar`.
 * When `active` is true or `selected.length > 0`, the right side of the filter row swaps in place (same height, zero
 * layout shift) to `"n đã chọn"` (600), optional `•••` menu, at most one filled bulk button, and `"Xong"`.
 */
export interface ListSelection {
  /** Whether rows can be ticked (checkboxes shown). Always true with `useListSelection()` unless it hides them. */
  active: boolean;
  /**
   * Show the "Chọn" button, for a list that hides its checkboxes until asked (`useListSelection([], { checkboxes: false })`).
   * By default there is none: the bulk actions show while something is ticked and go when nothing is.
   */
  enterButton?: boolean;
  /** Currently checked item IDs. */
  selected: string[];
  /** Enter selection mode ("Chọn"). */
  onEnter: () => void;
  /** Exit selection mode and clear checked items ("Xong"). */
  onExit: () => void;
  /**
   * At most one filled bulk action button shown directly on the row. In a `StickyContextBar` pass it while nothing is
   * ticked too (it is disabled then), so its room is kept and ticking a row never changes the bar's rows.
   */
  primaryAction?: BulkAction;
  /**
   * Every other bulk action goes into the ••• `Menu`. In a `StickyContextBar` pass it while nothing is ticked too: a
   * function or an array, also an empty one, keeps the place of •••.
   */
  moreActions?: MenuItem[] | ((selectedIds: string[]) => MenuItem[]);
}

/** The bulk actions replace the filter controls: while something is ticked (or, with `enterButton`, after "Chọn"). */
export const isSelecting = (selection: ListSelection | undefined) =>
  Boolean(selection && (selection.selected.length > 0 || (selection.enterButton && selection.active)));

/**
 * The selection of a list page (table, card grid or phone `Item` rows). Checkboxes show by default and the bulk actions
 * follow the ticks (on phones a long press on a row starts, see `Item`); `{ checkboxes: false }` hides them until a
 * "Chọn" button (`ListSelection.enterButton`). Wire `active`, `selected`,
 * `onEnter` and `onExit` to `FilterChipRow` / `PhoneFilterBar` `selection`, and `toggle` / `isChecked` to rows or cards.
 */
export function useListSelection(
  initial: string[] = [],
  {
    checkboxes = true,
  }: {
    /** `false`: no checkboxes until `enter()` (the "Chọn" button, `ListSelection.enterButton`). @default true */
    checkboxes?: boolean;
  } = {},
) {
  const [state, setState] = useState<{ entered: boolean; selected: string[] }>(() => ({ entered: false, selected: initial }));
  const setSelected = useCallback((ids: string[]) => setState((prev) => ({ ...prev, selected: ids })), []);
  const enter = useCallback(() => setState((prev) => (prev.entered ? prev : { ...prev, entered: true })), []);
  const exit = useCallback(() => setState({ entered: false, selected: [] }), []);
  const toggle = useCallback((id: string, checked?: boolean) => {
    setState((prev) => {
      const has = prev.selected.includes(id);
      const nextOn = checked === undefined ? !has : checked;
      const next = nextOn ? (has ? prev.selected : [...prev.selected, id]) : prev.selected.filter((x) => x !== id);
      return { ...prev, selected: next };
    });
  }, []);
  const isChecked = useCallback((id: string) => state.selected.includes(id), [state.selected]);
  const active = checkboxes || state.entered || state.selected.length > 0;
  return { active, selected: state.selected, enter, exit, toggle, setSelected, isChecked, enterButton: !checkboxes };
}

const CHIP =
  "shrink-0 inline-flex items-center gap-1.5 h-control pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) px-3 rounded-full text-control font-medium whitespace-nowrap transition-hover motion-safe:active:scale-(--motion-press) outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid cursor-pointer";
// a fixed width, so the popover does not jump while the list is filtered
const SEARCH_WIDTH = 320;
const SEARCH_PANEL = "p-0 flex flex-col overflow-hidden w-80 sm:w-96 max-w-[calc(100vw-16px)]";
const CHIP_ON = "bg-inverted text-on-inverted hover:bg-inverted-hover";
const CHIP_OFF = "bg-subtle-button text-body hover:text-strong hover:bg-tint-hover active:bg-tint-hover";
const selectionKey = (selected: string[]) => [...selected].sort().join("\n");

// "Xoá lọc", the text button of the row
const CLEAR =
  "shrink-0 h-control pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) motion-safe:active:scale-(--motion-press) px-2 rounded-control text-control font-medium text-muted hover:text-strong transition-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid cursor-pointer max-sm:data-segmented:hidden";
// in a StickyContextBar from lg (#429): a chip hugs its content up to 160px, a single-choice one up to 224px (its text is
// "label: option", so "Ngày đặt: Mọi ngày" shows in full). No control is widened to hold a place: the row keeps what a
// chip or the sort could still grow by as free space before the right group.
const BAR_CHIP = "lg:max-w-40";
const BAR_CHIP_SINGLE = "lg:max-w-56";
const BAR_CHIP_TEXT = "lg:min-w-0 lg:max-w-none";
const BAR_LAYER = "contents lg:flex lg:items-center lg:gap-1.5";
/** From lg the selection bar is out of flow, over the end of the row, so it never adds to the row's width. */
const BAR_SELECTION = "contents lg:flex lg:items-center lg:gap-1.5 lg:absolute lg:right-0 lg:top-1/2 lg:-translate-y-1/2 lg:h-control lg:w-max lg:z-10 lg:bg-app lg:pl-2 lg:border-l lg:border-divider";
const BAR_LAYER_OFF = "max-lg:hidden lg:invisible";

// `inline` (#385): the most options shown in full, and the most shown as a segmented control ("All" not counted)
const INLINE_MAX = 10;
const SEGMENT_MAX = 5;

/** The one filter whose options `inline` shows in full, or nothing: the row then has its usual chips. */
function inlineFilter(filters: FilterDef[]): FilterDef | undefined {
  const def = filters.length === 1 ? filters[0] : undefined;
  if (!def || def.kind === "switch" || def.kind === "action") return undefined;
  return countOptions(def) <= INLINE_MAX ? def : undefined;
}

/** The options of a filter without its `clearValue`. */
const countOptions = (def: FilterDef) => (def.options ?? []).filter((o) => o.value !== def.clearValue).length;

/** A single filter with an "All" option and few others: a SegmentedControl, whose first segment already clears. */
function isSegmented(def: FilterDef) {
  const count = countOptions(def);
  return def.kind === "single" && count > 0 && count <= SEGMENT_MAX && count < (def.options ?? []).length;
}

/**
 * Every option of one filter on the row: a single filter with an "All" option (`clearValue`) and at most five others is a
 * SegmentedControl (arrows move, Enter / Space pick: one history entry per pick); else one toggle chip per option.
 */
function InlineOptions({ def, onChange }: { def: FilterDef; onChange: (selected: string[]) => void }) {
  const options = def.options ?? [];
  const single = def.kind === "single";
  const current = def.selected[0] ?? def.clearValue;
  // options that load later: hold the row's height (the control the filter most likely gets), never show the other layout
  if (countOptions(def) === 0)
    return (
      <span aria-hidden inert className="invisible shrink-0 flex items-center">
        {single && def.clearValue ? (
          <SegmentedControl label={def.label} value="" onChange={() => {}} options={[{ key: "", label: "\u00a0" }]} />
        ) : (
          <span className={CHIP} />
        )}
      </span>
    );
  if (isSegmented(def)) {
    return (
      <SegmentedControl
        label={def.label}
        activation="manual"
        value={current as string}
        onChange={(v) => onChange(v === def.clearValue ? [] : [v])}
        options={options.map((o) => ({
          key: o.value,
          count: o.count,
          label: o.icon ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon name={o.icon} size="md" className="icon-unset-3.5" />
              {o.label}
            </span>
          ) : (
            o.label
          ),
        }))}
      />
    );
  }
  return options.map((o) => {
    const on = single ? o.value === current : def.selected.includes(o.value);
    return (
      <button
        key={o.value}
        type="button"
        aria-pressed={on}
        className={cn(CHIP, on ? CHIP_ON : CHIP_OFF)}
        onClick={() => {
          // one of N: the "All" option clears; without one, a second press on the chosen chip clears
          if (single) onChange(o.value === def.clearValue || (on && !def.clearValue) ? [] : [o.value]);
          else onChange(on ? def.selected.filter((s) => s !== o.value) : [...def.selected, o.value]);
        }}
      >
        {o.icon && <Icon name={o.icon} size="md" className="icon-unset-3.5 shrink-0" />}
        <span className="semi-marks">{o.label}</span>
        {o.count !== undefined && <span className="tabular-nums font-normal">{o.count}</span>}
      </button>
    );
  });
}

/**
 * One filter facet as a chip. A `multi` filter opens a popover of checkboxes (aria-expanded on the chip); a `switch`
 * filter toggles on click (aria-pressed); a `single` filter opens a menu of radio items (`menuitemradio`) and always
 * reads "Hộp thư: Tất cả". Active (a value other than `clearValue`), it turns solid (`bg-inverted`) and shows the one
 * value or the count. In a `StickyContextBar`, from lg, a `multi` or `single` chip is 160px wide and a longer text ends
 * in "…", in full in its `title`.
 */
export function FilterChip({ def, onChange }: { def: FilterDef; onChange: (selected: string[]) => void }) {
  const t = useSemiLocale();
  const inBar = useContext(OneRowBarContext);
  const on = def.selected.length > 0;
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLButtonElement>(null);
  const icon = def.icon && <Icon name={def.icon} size="md" className="icon-unset-3.5 shrink-0" />;
  if (def.kind === "switch") {
    return (
      <button data-semi="FilterChip" type="button" aria-pressed={on} className={cn(CHIP, on ? CHIP_ON : CHIP_OFF)} onClick={() => onChange(on ? [] : ["1"])}>
        {icon}
        {def.label}
      </button>
    );
  }
  if (def.kind === "action") {
    return (
      <Menu data-semi="FilterChip"
        align="left"
        label={def.label}
        items={(def.options ?? []).map((o) => ({ label: o.label, icon: o.icon, onSelect: () => (def.onPick ? def.onPick(o.value) : onChange([o.value])) }))}
        trigger={
          <button data-semi="FilterChip" type="button" className={cn(CHIP, CHIP_OFF)}>
            {icon}
            {def.label}
            <Icon name="chevronDown" size="sm" className="shrink-0 opacity-70" />
          </button>
        }
      />
    );
  }
  if (def.kind === "single") {
    const options = def.options ?? [];
    const current = def.selected[0] ?? def.clearValue;
    const currentLabel = options.find((o) => o.value === current)?.label;
    const disabled = options.length === 0;
    const text = currentLabel ? `${def.label}: ${currentLabel}` : def.label;
    const trigger = (
      <button data-semi="FilterChip"
        type="button"
        disabled={disabled}
        className={cn(CHIP, on ? CHIP_ON : CHIP_OFF, disabled && "opacity-40 cursor-not-allowed", inBar && BAR_CHIP_SINGLE)}
      >
        {icon}
        <span title={inBar ? text : undefined} className={cn("max-w-56 truncate semi-marks", inBar && BAR_CHIP_TEXT)}>{text}</span>
        <Icon name="chevronDown" size="sm" className="shrink-0 opacity-70" />
      </button>
    );
    if (disabled) {
      // options gone while open (a reload): it must not open by itself when they are back
      if (open) setOpen(false);
      return trigger;
    }
    if (def.searchable) {
      return (
        <Popover data-semi="FilterChip" label={def.label} width={SEARCH_WIDTH} className={SEARCH_PANEL} open={open} onOpenChange={setOpen} trigger={React.cloneElement(trigger, { ref: chipRef })}>
          <FilterSingleSearch
            def={def}
            onPick={(v) => {
              onChange(v === def.clearValue ? [] : [v]);
              setOpen(false);
              chipRef.current?.focus();
            }}
            onClose={() => {
              setOpen(false);
              chipRef.current?.focus();
            }}
          />
        </Popover>
      );
    }
    return (
      <MenuWrapContext.Provider value>
      <Menu data-semi="FilterChip"
        align="left"
        label={def.label}
        items={options.map((o) => ({
          label: o.label,
          icon: o.icon,
          radio: true,
          checked: o.value === current,
          shortcut: o.count === undefined ? undefined : String(o.count),
          onSelect: () => onChange(o.value === def.clearValue ? [] : [o.value]),
        }))}
        trigger={trigger}
      />
      </MenuWrapContext.Provider>
    );
  }
  const first = def.options?.find((o) => o.value === def.selected[0]);
  const single = on && def.selected.length === 1 && first;
  const text = !on ? def.label : single ? first.label : t.filterSelected(def.label, def.selected.length);
  return (
    <Popover data-semi="FilterChip"
      label={def.label}
      width={def.searchable ? SEARCH_WIDTH : 180}
      className={def.searchable ? SEARCH_PANEL : "p-0 max-w-[min(360px,calc(100vw-16px))]"}
      trigger={
        <button type="button" aria-label={single ? `${def.label}: ${text}` : undefined} className={cn(CHIP, on ? CHIP_ON : CHIP_OFF, inBar && BAR_CHIP)}>
          {icon}
          <span title={inBar ? text : undefined} className={cn("max-w-48 truncate semi-marks", inBar && BAR_CHIP_TEXT)}>{text}</span>
          <Icon name="chevronDown" size="sm" className="shrink-0 opacity-70" />
        </button>
      }
    >
      <FilterOptions def={def} onChange={onChange} />
      {on && (
        <div className="shrink-0 border-t border-divider p-1">
          <button
            type="button"
            onClick={() => onChange([])}
            className="w-full h-control semi-touch:min-h-(--semi-touch-target) rounded-control text-ui font-medium text-muted hover:text-strong hover:bg-tint transition-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid"
          >
            {t.clearSelection}
          </button>
        </div>
      )}
    </Popover>
  );
}

/**
 * The checkbox list of one multi filter (FilterChip's popover, FilterPanel's accordion). With `def.searchable` a search
 * field sits above it: ↑/↓ walk the field and the boxes; Escape clears the query first (the next one closes).
 */
export function FilterOptions({ def, onChange, className }: { def: FilterDef; onChange: (selected: string[]) => void; className?: string }) {
  const searchClassName = useContext(SearchPlacement);
  const toggle = (value: string, checked: boolean) =>
    onChange(checked ? [...def.selected, value] : def.selected.filter((s) => s !== value));
  const { query, setQuery, shown } = useOptionSearch(def.options);
  const searchable = def.searchable;
  // FilterPanel (the phone sheet) keeps its boxed checkboxes; popovers are menus: a check in a leading column
  const menu = searchClassName !== PANEL_SEARCH;
  const list = (
    <div ref={scrollFade} data-semi="FilterOptions" role="group" aria-label={def.label} className={cn("flex flex-col gap-0.5 max-h-72 overflow-y-auto overscroll-contain", menu ? "p-1" : "p-1.5", searchable && "flex-1 min-h-0 pt-0.5", className)}>
      {(searchable ? shown : def.options)?.map((o) => menu ? (
        <label
          key={o.value}
          className="relative shrink-0 flex items-start gap-1.5 min-h-control semi-touch:min-h-(--semi-touch-target) px-2 py-[calc((--spacing(8)-1lh)/2)] semi-touch:py-3 rounded-control text-ui text-body select-none cursor-pointer hover:bg-item-hover active:bg-item-hover hover:text-strong has-checked:text-strong has-focus-visible:bg-item-hover has-focus-visible:text-strong transition-hover"
        >
          <input
            type="checkbox"
            checked={def.selected.includes(o.value)}
            onChange={(e) => toggle(o.value, e.target.checked)}
            className="peer absolute inset-0 appearance-none rounded-control cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid"
          />
          <span aria-hidden className="h-[1lh] w-3 shrink-0 flex items-center justify-center invisible peer-checked:visible">
            <Icon name="check" size="xs" className="text-strong" />
          </span>
          {o.icon && (
            <span className="h-[1lh] shrink-0 flex items-center">
              <Icon name={o.icon} size="md" className="icon-unset-3.5 text-muted" />
            </span>
          )}
          <span className="flex-1 min-w-0 break-words">{o.label}</span>
          {o.count !== undefined && (
            <span className="h-[1lh] shrink-0 flex items-center pl-3">
              <span className="text-chrome text-muted tabular-nums">{o.count}</span>
            </span>
          )}
        </label>
      ) : (
        <div key={o.value} className="shrink-0 flex items-start gap-2 min-h-control px-2 rounded-control hover:bg-tint transition-hover">
          <Checkbox
            checked={def.selected.includes(o.value)}
            onChange={(c) => toggle(o.value, c)}
            label={
              <span className="inline-flex items-start gap-2">
                {o.icon && (
                  <span className="h-[1lh] shrink-0 flex items-center">
                    <Icon name={o.icon} size="md" className="text-muted" />
                  </span>
                )}
                <span className="min-w-0 break-words">{o.label}</span>
              </span>
            }
            className="flex-1 min-w-0 py-1.5"
          />
          {o.count !== undefined && (
            // on the label's first line: one text-ui line high, below the same padding as the label (Checkbox ROW_HIT)
            <span className="shrink-0 py-1.5 pointer-coarse:max-sm:py-3 semi-touch:py-3 text-ui">
              <span className="h-[1lh] flex items-center text-chrome text-muted tabular-nums">{o.count}</span>
            </span>
          )}
        </div>
      ))}
      {searchable && shown.length === 0 && <NoResults />}
    </div>
  );
  if (!searchable) return list;
  return (
    <div
      className="flex flex-col min-h-0"
      onKeyDown={(e) => {
        if (composing(e)) return;
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input")];
        const at = items.indexOf(e.target as HTMLElement);
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && at >= 0) {
          e.preventDefault();
          items[Math.max(0, Math.min(items.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
        } else if (e.key === "Escape" && query) {
          e.preventDefault();
          e.stopPropagation();
          setQuery("");
          items[0]?.focus();
        }
      }}
    >
      {/* the popover's field takes focus (with a physical keyboard only); in FilterPanel it never does */}
      <SearchField className={searchClassName} label={def.label} value={query} onChange={setQuery} autoFocus={searchClassName === POPOVER_SEARCH} />
      {list}
    </div>
  );
}

/**
 * The filter chips of a list page on one line. When they overflow, the row scrolls sideways and ‹ › buttons appear
 * (hidden from screen readers and the tab order: every chip is reachable by Tab, which scrolls it into view).
 * "Xoá lọc" shows while a filter is on; `leading` (the page's views as SegmentedControl) sits before the chips; `sort`,
 * `selection` (while rows are ticked, `"n đã chọn"` + bulk actions in place, at the same height) and `trailing` (`ViewSwitch`) sit
 * at the right end.
 *
 * In a `StickyContextBar`, from lg, the row needs the same width filtered, idle or selecting, so the bar never changes its
 * number of rows. Every control hugs its content (a chip and the sort up to a cap); what they could still grow by, and
 * "Xoá lọc" (an icon button there), is free space the row holds. The bulk action shows its icon alone (without an `icon`
 * it keeps its text) and the selection bar lies over the end of the row, adding no width. There `className` cannot set
 * the row's width from lg.
 *
 * On phones (below 640px) a list page hides this row (`max-sm:hidden`) behind `SearchPill config`; while rows are ticked
 * its selection bar lies over the search.
 */
export function FilterChipRow({
  controlSize,
  filters,
  onChange,
  onClear,
  leading,
  trailing,
  sort,
  selection,
  label,
  inline = false,
  className,
}: {
  filters: FilterDef[];
  onChange: (key: string, selected: string[]) => void;
  /** Clears every filter; the "Xoá lọc" button shows while one is on. */
  onClear?: () => void;
  /**
   * Before the chips: the page's views (`<SegmentedControl>`: Đang mở · Đã đóng · Tất cả), on phones `SearchPill config.views`; twin of PhoneFilterBar's
   * `typeItems`. A view is not a filter: "Xoá lọc" leaves it alone. Keep it short (2–5 views); it does not scroll.
   */
  leading?: React.ReactNode;
  /**
   * Extra tools at the end of the row (e.g. `ViewSwitch`). Replaced in place while `selection` is active; in a
   * `StickyContextBar` they stay mounted meanwhile (hidden and inert, like the sort), so their state and effects
   * live on.
   */
  trailing?: React.ReactNode;
  /** Sort menu at the right end of the filter row. */
  sort?: SortDef;
  /** Bulk actions replacing the right side at the same height while rows are ticked (zero list shift). */
  selection?: ListSelection;
  /** Accessible name of the chip group (default "Bộ lọc"; with `inline` in effect, the filter's label). */
  label?: string;
  /**
   * Show every option of the page's one filter on the row, one tap each, instead of a chip with a popover. It takes effect
   * when `filters` holds exactly one `multi` or `single` filter with at most 10 options and there is no `leading`: a
   * single filter with a `clearValue` option and up to 5 others is a SegmentedControl, else one toggle chip per option.
   * The `clearValue` option is not counted, also when it is a default view rather than "All" (up to 6 segments or 11
   * chips then). With more options, more filters, another kind or `leading` views the row is as without it; while the
   * options are still empty (loading) the row holds its height and shows none; there is no loading or error state, so
   * when a load failed or came back empty, pass `inline={false}` (the usual chip, disabled for a single filter) or leave
   * the row out, else its place stays blank. Leave it off where the labels are too
   * long for one row. While in effect, keep the row on phones (no `max-sm:hidden`, no PhoneFilterBar): it scrolls
   * sideways; below 640px `sort` and `trailing` are hidden (the sort goes to SearchPill `config`), and so is
   * "Xoá lọc" beside a SegmentedControl ("All" does it). A `selection` is then entered by ticking a row (keep the rows'
   * checkboxes shown), and its bar takes the place of the choices on the same line.
   * @default false
   */
  inline?: boolean;
  /** Control size tier of this region (data-control-size): small 28 / regular 34 / large 40; unset = the product default (compact density: small). */
  controlSize?: "small" | "regular" | "large";
  className?: string;
}) {
  const t = useSemiLocale();
  const inBar = useContext(OneRowBarContext);
  const ref = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"enter" | "exit" | null>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [wrapped, setWrapped] = useState(false);
  const selecting = isSelecting(selection);

  const hasRight = Boolean(sort || trailing || selecting || selection?.enterButton || (inBar && selection));

  const inlineDef = inline && !leading ? inlineFilter(filters) : undefined;
  // what this row last asked for: such a change never scrolls it, the user is already where they tapped
  const sent = useRef<string | null>(null);
  const change = (def: FilterDef, selected: string[]) => {
    sent.current = selectionKey(selected);
    onChange(def.key, selected);
  };

  const cue = useScrollCue(ref, [filters.length, selecting, inlineDef?.options?.length]);

  // `inline`: a chosen chip off the edge scrolls into view on mount or when the choice comes from outside (a shared link,
  // Back); only the row moves
  const chosen = inlineDef && selectionKey(inlineDef.selected);
  const shownFor = useRef<string | null>(null); // the choice the row already showed: a new count of options leaves it
  const optionCount = inlineDef?.options?.length;
  useEffect(() => {
    const own = sent.current;
    sent.current = null;
    const el = ref.current;
    if (chosen === undefined) return;
    const on = el?.querySelector('[aria-pressed="true"]');
    if (!el || !on || shownFor.current === chosen) return; // no chip yet (options still loading): try again on the next count
    shownFor.current = chosen;
    if (own === chosen) return;
    const [r, box, pad] = [on.getBoundingClientRect(), el.getBoundingClientRect(), cueInset(el)];
    if (r.left < box.left) el.scrollLeft -= box.left + pad - r.left;
    else if (r.right > box.right) el.scrollLeft += r.right - box.right + pad;
  }, [chosen, optionCount]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      // the right group on a row of its own (touch under a text size): no divider there; its width stays, so it cannot flip back
      const right = rightRef.current;
      setWrapped(Boolean(right) && right!.getBoundingClientRect().top >= el.getBoundingClientRect().bottom);
    };
    update();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(el);
    if (rightRef.current) ro?.observe(rightRef.current);
    return () => {
      ro?.disconnect();
    };
  }, [filters.length, selecting, hasRight]);

  useEffect(() => {
    if (pendingFocus.current === "exit" && selecting) {
      pendingFocus.current = null;
      exitRef.current?.focus();
    } else if (pendingFocus.current === "enter" && !selecting) {
      pendingFocus.current = null;
      enterRef.current?.focus();
    }
  }, [selecting]);

  const active = activeFilterCount(filters) > 0;
  const currentSort = sort?.options.find((o) => o.value === sort.value);
  const moreItems = selection
    ? typeof selection.moreActions === "function"
      ? selection.moreActions(selection.selected)
      : selection.moreActions
    : undefined;
  const bulk = selection?.primaryAction;
  const bulkIconOnly = inBar && Boolean(bulk?.icon);
  // in the bar ••• keeps its place while `moreActions` has nothing for the ticked rows yet
  const showMore = inBar ? selection?.moreActions !== undefined : Boolean(moreItems?.length);
  // selecting on a phone, in a list page's bar: the selection bar lies over the search (also with `max-sm:hidden`)
  const phoneBar = selecting && inBar && !inlineDef;
  // the choices give the line to the selection bar (`inline`, and the phone bar)
  const yields = selecting && Boolean(inlineDef || inBar);
  const selectionBar = selection && (
    <>
      <span className={cn("text-ui font-semibold text-strong tabular-nums whitespace-nowrap px-1", yields && "max-sm:mr-auto max-sm:shrink-0")}>
        <span role="status" aria-live="polite" aria-atomic="true">{selecting && t.nSelected(selection.selected.length)}</span>
      </span>
      {showMore && (
        <Menu
          key={String(selecting)}
          label={t.moreActions}
          items={moreItems ?? []}
          trigger={
            <Button variant="subtle" size="sm" iconOnly icon="more" className={BAR_ICON} aria-label={t.moreActions} disabled={selection.selected.length === 0 || !moreItems?.length} />
          }
        />
      )}
      {bulk && (
        <Button
          variant={bulk.variant ?? "inverse"}
          size="sm"
          icon={bulk.icon}
          title={inBar ? bulk.label : undefined}
          disabled={bulk.disabled || selection.selected.length === 0}
          onClick={() => bulk.onClick(selection.selected)}
          className={cn(yields && "max-sm:shrink max-sm:min-w-0", bulkIconOnly && "lg:!w-control-sm lg:!px-0")}
        >
          {inBar || inlineDef ? (
            <span className={cn(yields && "max-sm:truncate semi-marks", inBar && (bulkIconOnly ? "lg:sr-only" : "lg:max-w-40 lg:truncate semi-marks"))}>{bulk.label}</span>
          ) : (
            bulk.label
          )}
        </Button>
      )}
      <Button
        ref={exitRef}
        variant="ghost"
        size="sm"
        onClick={() => {
          pendingFocus.current = "enter";
          selection.onExit();
        }}
      >
        {t.selectDone}
      </Button>
    </>
  );
  // in the bar both layers stay mounted: the `key` of each menu closes one left open across a change of `selecting`
  const sortAndSelect = (
    <>
      {/* a sort from a table header that is not one of the choices: the menu stays, named "Sort" */}
      {sort && (
        <Menu
          key={String(selecting)}
          label={t.sort}
          items={sort.options.map((o) => ({
            label: o.label,
            radio: true,
            checked: o.value === sort.value,
            onSelect: () => sort.onChange(o.value),
          }))}
          trigger={
            <Button variant="ghost" size="sm" icon="sliders" aria-label={currentSort ? `${t.sort}: ${currentSort.label}` : t.sort}>
              <span title={inBar ? currentSort?.label : undefined} className="max-w-36 truncate semi-marks">{currentSort?.label ?? t.sort}</span>
              <Icon name="chevronDown" size="sm" className="text-muted shrink-0" />
            </Button>
          }
        />
      )}
      {selection?.enterButton && (
        <Button
          ref={enterRef}
          variant="ghost"
          size="sm"
          onClick={() => {
            pendingFocus.current = "exit";
            selection.onEnter();
          }}
        >
          {t.selectMode}
        </Button>
      )}
    </>
  );
  const idle = (
    <>
      {sortAndSelect}
      {trailing}
    </>
  );
  return (
    <div data-semi="FilterChipRow" data-control-size={controlSize} data-filter-row="" data-phone-selecting={phoneBar ? "" : undefined} className={cn("min-h-control flex semi-touch:flex-wrap items-center gap-2 min-w-0", Boolean(leading) && "sm:max-lg:flex-wrap", className, phoneBar && "max-sm:flex! max-sm:absolute max-sm:inset-0 max-sm:z-10 max-sm:bg-app max-sm:px-4 max-sm:flex-nowrap")}>
      {/* 640-1023px: page views take most of the row, so the chips take a line of their own rather than a sliver */}
      {leading && <div data-filter-leading="" className={cn("shrink-0 flex items-center gap-1 pr-2 border-r border-divider", phoneBar && "max-sm:hidden")}>{leading}</div>}
      {/* `inline` while selecting, on a phone: the selection bar takes the choices' place; they keep the row's height */}
      <div data-filter-chips="" className={cn("relative flex-1 min-w-0 semi-touch:min-w-40", Boolean(leading) && "sm:max-lg:min-w-60", yields && "max-sm:invisible max-sm:flex-none max-sm:w-0 max-sm:!min-w-0 max-sm:-mr-2 max-sm:overflow-hidden")}>
        {cue.prev}
        <div ref={ref} role="group" aria-label={label ?? inlineDef?.label ?? t.filters} style={cue.style} className="flex items-center gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar scroll-smooth py-0.5 px-0.5 -mx-0.5">
          {inlineDef ? (
            <InlineOptions def={inlineDef} onChange={(s) => change(inlineDef, s)} />
          ) : (
            filters.map((f) => <FilterChip key={f.key} def={f} onChange={(s) => onChange(f.key, s)} />)
          )}
          {(active || inBar) && onClear && (
            <button
              type="button"
              title={inBar ? t.clearFilters : undefined}
              onClick={() => {
                sent.current = "";
                onClear();
              }}
              // beside a segmented control its "All" already clears, so on a phone this leaves the row
              data-segmented={inlineDef && isSegmented(inlineDef) ? "" : undefined}
              // in the bar it holds its place from lg, so a first filter needs no more width
              className={cn(CLEAR, inBar && "relative lg:w-control lg:px-0 lg:inline-flex lg:items-center lg:justify-center", inBar && !active && "max-lg:hidden lg:invisible")}
            >
              {inBar ? (
                <>
                  <Icon name="close" size="sm" className="icon-unset-4 hidden lg:block" />
                  <span className="lg:sr-only">{t.clearFilters}</span>
                </>
              ) : (
                t.clearFilters
              )}
            </button>
          )}
        </div>
        {cue.next}
        {inBar && !inlineDef && (
          <div aria-hidden className="hidden lg:flex invisible h-0 overflow-hidden gap-2">
            {filters.map((f) =>
              // switch and action chips never change width: they hold their own
              f.kind === "switch" || f.kind === "action" ? (
                <span key={f.key} className={cn(CHIP, "!h-0 !min-h-0")}>
                  {f.icon && <Icon name={f.icon} size="md" className="icon-unset-3.5 shrink-0" />}
                  {f.label}
                  {f.kind === "action" && <Icon name="chevronDown" size="sm" className="shrink-0" />}
                </span>
              ) : (
                <span key={f.key} className={cn("shrink-0", f.kind === "single" ? "w-56" : "w-40")} />
              ),
            )}
            {onClear && <span className="w-control shrink-0" />}
          </div>
        )}
      </div>
      {hasRight && (
        <div
          ref={rightRef}
          data-wrapped={wrapped ? "" : undefined}
          data-selection-bar={selecting ? "" : undefined}
          role={selecting ? "region" : undefined}
          aria-label={selecting ? t.bulkActions : undefined}
          className={cn(
            "shrink-0 flex items-center gap-1.5 pl-2 border-l border-divider semi-touch:data-wrapped:border-transparent semi-touch:data-wrapped:-ml-2 semi-touch:data-wrapped:mr-2",
            inBar && "lg:relative lg:border-l-0 lg:pl-0",
            yields && "max-sm:shrink max-sm:flex-1 max-sm:min-w-0 max-sm:pl-0 max-sm:border-l-0",
            inlineDef && !selecting && "max-sm:hidden",
          )}
        >
          {inBar ? (
            <>
              <div inert={selecting} className={cn(BAR_LAYER, selecting && BAR_LAYER_OFF)}>
                {/* the sort's room is the parent's: the widest label, unseen, so the free space is left of the divider */}
                <div className="contents lg:grid lg:justify-items-end">
                  {sort && (
                    <div aria-hidden inert className="hidden lg:flex lg:col-start-1 lg:row-start-1 invisible h-0 overflow-hidden gap-1.5 pl-2 border-l">
                      <Button variant="ghost" size="sm" icon="sliders" tabIndex={-1}>
                        <span className="grid">
                          {sort.options.map((o) => (
                            <span key={o.value} className="col-start-1 row-start-1 max-w-36 truncate semi-marks">
                              {o.label}
                            </span>
                          ))}
                        </span>
                        <Icon name="chevronDown" size="sm" className="shrink-0" />
                      </Button>
                      {selection?.enterButton && (
                        <Button variant="ghost" size="sm" tabIndex={-1}>
                          {t.selectMode}
                        </Button>
                      )}
                    </div>
                  )}
                  <div className={cn("contents lg:flex lg:col-start-1 lg:row-start-1 lg:items-center lg:gap-1.5", (sort || selection?.enterButton) && "lg:pl-2 lg:border-l lg:border-divider")}>{sortAndSelect}</div>
                </div>
                {trailing}
              </div>
              {selectionBar && (
                <div inert={!selecting} className={cn(BAR_SELECTION, !selecting && BAR_LAYER_OFF)}>
                  {selectionBar}
                </div>
              )}
            </>
          ) : selecting ? (
            selectionBar
          ) : (
            idle
          )}
        </div>
      )}
    </div>
  );
}

/** Options for URL-backed sort (`?sort=key.dir`) inside `useFilterParams`. */
export interface FilterParamsSortOptions {
  /** Sort menu choices for `FilterChipRow` / `PhoneFilterBar` / `FilterPanel`; each `value` is `"key.dir"` (e.g. `"total.desc"`). */
  options?: { value: string; label: string }[];
  /** Default sort when `?sort=` is absent (never written to the URL). */
  defaultSort?: DataTableSort | null;
  /** URL param name (default `"sort"`). */
  param?: string;
  /** Optional allow-list of sortable column keys; unknown keys in the URL fall back to `defaultSort`. */
  allowedKeys?: readonly string[];
}

/**
 * Legacy URL param rewriter for `useFilterParams`:
 * - A map `{ oldParam: "target" }` rewrites `oldParam` once after hydration with `replaceState` (zero history entries).
 *   When `"target"` matches a filter spec key, values move to `<prefix><target>` (cleaned by the spec); otherwise
 *   `"target"` is written as a plain param (e.g. `{ search: "q" }`).
 * - A function `(params) => nextParams | null | undefined` handles custom migrations; returning a changed `URLSearchParams`
 *   replaces the URL once after hydration.
 */
export type LegacyParamsMap = Record<string, string> | ((params: URLSearchParams) => URLSearchParams | null | undefined);

/** Options for `useFilterParams`. */
export interface FilterParamsOptions {
  /** Prefix for filter query params (default `"f."`). */
  prefix?: string;
  /** Rewrites old URL params once after hydration via `replaceState` (no extra history entry). */
  legacy?: LegacyParamsMap;
  /** URL-backed sort (`?sort=key.dir`) shared by `FilterChipRow`, `PhoneFilterBar`, `FilterPanel` and `DataTable`. */
  sort?: FilterParamsSortOptions;
}

/** What useFilterParams returns: the filters with their state and the ways to change them (all write the URL). */
export interface FilterParamsState<K extends string = string> {
  /** The filters with `selected`, for FilterChipRow / FilterPanel. */
  filters: FilterDef[];
  /** Selected values by key, to filter the rows. */
  values: FilterValues<K>;
  /** How many filters are on (PhoneFilterBar's count). */
  activeCount: number;
  /** Set one filter (default `"push"` so Back undoes it; `"replace"` updates in place without adding a history entry). */
  onChange: (key: string, selected: string[], mode?: "push" | "replace") => void;
  /** Change several filters at once in a single history entry (default `"push"`). */
  patch: (values: Partial<FilterValues<K>>, mode?: "push" | "replace") => void;
  /** Clear every filter. */
  onClear: () => void;
  /** The current search params (the query, the sort, the view live there too). */
  params: URLSearchParams;
  /** Set or remove other params (`null` or "" removes): `setParams({ q: "tiêu" }, "replace")`. Default `push`. */
  setParams: (patch: Record<string, string | null>, mode?: "push" | "replace") => void;
  /** URL-backed sort (`?sort=key.dir`) for `<DataTable sort={f.sort} onSortChange={f.setSort} />`. */
  sort: DataTableSort | null;
  /** Update `?sort=key.dir` (`null` or `defaultSort` clears the param). Default `"push"`. */
  setSort: (next: DataTableSort | null, mode?: "push" | "replace") => void;
  /** Ready-to-pass `SortDef` for `FilterChipRow` / `PhoneFilterBar` / `FilterPanel` when `options.sort.options` is given. */
  sortDef?: SortDef;
}

/**
 * Filter and sort state in the URL, with no router hook. The server render and hydration see no params (prerender-safe:
 * no `window` in render, no `useSearchParams`, which would suspend a prerendered route); the URL is read right after.
 * Writes use `history.pushState(null, …)` / `replaceState(null, …)`, which Next's App Router turns into its own
 * navigation, so `useSearchParams` and `router.refresh()` keep the filters. It follows Back / Forward, every other
 * useFilterParams on the page, and (where the Navigation API exists, and on any re-render elsewhere) a Link or
 * `router.push` to the same route. Without the Navigation API (Firefox, Safari < 26) a hook in a layout that does
 * not re-render can miss such a navigation: there, and with a router of your own, use the pure helpers
 * (`readFilters`, `writeFilters`, `clearFilters`) on `useSearchParams`.
 */
export function useFilterParams<K extends string>(
  specs: readonly (FilterSpec & { key: K })[],
  options: FilterParamsOptions = {},
): FilterParamsState<K> {
  const { prefix = FILTER_PARAM_PREFIX, legacy, sort: sortOpt } = options;
  const search = useSyncExternalStore(subscribeUrl, currentSearch, () => "");
  // specs are usually an inline array: key the memo on their content, not their identity
  const specsKey = JSON.stringify(specs);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableSpecs = useMemo(() => specs, [specsKey]);
  const sortParam = sortOpt?.param;
  const defaultSortKey = sortOpt?.defaultSort?.key ?? "";
  const defaultSortDir = sortOpt?.defaultSort?.dir ?? "";
  const sortAllowedKey = sortOpt?.allowedKeys ? JSON.stringify(sortOpt.allowedKeys) : "";
  const sortOptionsKey = sortOpt?.options ? JSON.stringify(sortOpt.options) : "";
  const defaultSort = useMemo<DataTableSort | null>(
    () => (defaultSortKey && (defaultSortDir === "asc" || defaultSortDir === "desc") ? { key: defaultSortKey, dir: defaultSortDir } : null),
    [defaultSortKey, defaultSortDir],
  );
  // stableSpecs is keyed by the specs' JSON, which has no functions: read each `onPick` from the latest render
  const specsRef = useRef(specs);
  specsRef.current = specs;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sortAllowed = useMemo(() => sortOpt?.allowedKeys, [sortAllowedKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sortOptions = useMemo(() => sortOpt?.options, [sortOptionsKey]);

  // Rewrite legacy params once after hydration with `replaceState` (zero history entries).
  const legacyRef = useRef(legacy);
  legacyRef.current = legacy;
  const didRewriteLegacy = useRef(false);
  useEffect(() => {
    if (didRewriteLegacy.current) return;
    didRewriteLegacy.current = true;
    const map = legacyRef.current;
    if (!map) return;
    const raw = currentSearch();
    if (!raw || raw === "?") return;
    const current = new URLSearchParams(raw);
    if (typeof map === "function") {
      const next = map(new URLSearchParams(current));
      if (next && next.toString() !== current.toString()) writeSearch(next, "replace");
      return;
    }
    let next = new URLSearchParams(current);
    let changed = false;
    const filterPatch: Partial<FilterValues> = {};
    for (const [oldKey, targetKey] of Object.entries(map)) {
      if (!next.has(oldKey)) continue;
      const spec = stableSpecs.find((s) => s.key === targetKey);
      if (spec) {
        const destParam = prefix + spec.key;
        if (oldKey === destParam) continue;
        if (!next.has(destParam)) filterPatch[spec.key] = next.getAll(oldKey);
        next.delete(oldKey);
        changed = true;
      } else {
        if (oldKey === targetKey) continue;
        if (!next.has(targetKey)) {
          const vals = next.getAll(oldKey);
          for (const v of vals) if (v) next.append(targetKey, v);
        }
        next.delete(oldKey);
        changed = true;
      }
    }
    if (Object.keys(filterPatch).length > 0) {
      next = writeFilters(next, filterPatch, stableSpecs, prefix);
    }
    if (changed && next.toString() !== current.toString()) {
      writeSearch(next, "replace");
    }
  }, [stableSpecs, prefix]);

  return useMemo(() => {
    const filters = readFilters(search, stableSpecs, prefix).map((f) =>
      f.onPick ? { ...f, onPick: (value: string) => specsRef.current.find((s) => s.key === f.key)?.onPick?.(value) } : f,
    );
    const sort = readSort(search, { param: sortParam, defaultSort, allowedKeys: sortAllowed });
    const setSort = (next: DataTableSort | null, mode: "push" | "replace" = "push") =>
      writeSearch((current) => writeSort(current, next, { param: sortParam, defaultSort }), mode);
    const sortDef: SortDef | undefined = sortOptions
      ? {
          value: formatSort(sort),
          options: sortOptions,
          onChange: (v) => setSort(parseSort(v, sortAllowed), "push"),
        }
      : undefined;
    return {
      filters,
      values: Object.fromEntries(filters.map((f) => [f.key, f.selected])) as FilterValues<K>,
      activeCount: activeFilterCount(filters),
      // built on the URL after a push flushed a pending search (#128), not the one read before it
      onChange: (key, selected, mode = "push") =>
        writeSearch((current) => writeFilters(current, { [key]: selected }, stableSpecs, prefix), mode),
      patch: (values, mode = "push") =>
        writeSearch((current) => writeFilters(current, values, stableSpecs, prefix), mode),
      onClear: () => writeSearch((current) => clearFilters(current, stableSpecs, prefix), "push"),
      params: new URLSearchParams(search),
      setParams: (patch, mode = "push") => patchSearch(patch, mode),
      sort,
      setSort,
      sortDef,
    };
  }, [search, stableSpecs, prefix, sortParam, defaultSort, sortAllowed, sortOptions]);
}
