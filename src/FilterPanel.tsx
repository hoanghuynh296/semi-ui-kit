"use client";

// Search and filters (#99, C-032 L4; closes #57): the phone filter bar (type · Bộ lọc · settings as one segmented
// pill) and the filter panel it opens: full screen on phones, a side sheet from `sm`, with the sort first, booleans as
// switches, one accordion per multi filter (a radio group for a single one), and "Xem N kết quả" at the bottom.
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { BAR_ICON } from "./barIcon";
import { Icon } from "./Icon";
import { Menu, type MenuItem } from "./Overlay";
import { RadioGroup, Switch } from "./Choice";
import { FilterOptions, isSelecting, type ListSelection } from "./FilterChipRow";
import { composing, NoResults, PANEL_SEARCH, SearchField, SearchPlacement, useOptionSearch } from "./FilterSearch";
import { useDialog } from "./a11y";
import { useHistoryLayer } from "./historyLayer";
import { useSemiLocale } from "./locale";
import type { FilterDef } from "./filterParams";
import type { SortDef } from "./SearchPill";
import { cn } from "../styles/utils";
import { WRAP_TOUCH } from "./wrapTouch";
import { scrollFade } from "./scrollFade";

const ROW = "h-11 semi-touch:h-auto semi-touch:min-h-(--semi-touch-target) flex items-stretch rounded-full bg-tint overflow-hidden divide-x divide-divider";
const SEG =
  "h-11 semi-touch:h-auto semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) semi-touch:py-1 flex items-center justify-center gap-1.5 text-control font-medium text-strong hover:bg-tint-hover outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid cursor-pointer";

/**
 * Phone filter controls in one row, for a page without a `SearchPill` (with one, `SearchPill config` holds them): an optional type menu (the page's views), "Bộ lọc" with the
 * active count (opens FilterPanel), optional `sort` menu, optional `selection` (while rows are ticked, `"n đã chọn"`,
 * •••, one bulk button and `"Xong"` replace the row at the same height, `h-11` or the taller row a two-line label makes
 * on touch under a text size), and optional settings. Show below `md` in place
 * of `FilterChipRow` (`md:hidden` / `max-md:hidden`).
 */
export function PhoneFilterBar({
  typeLabel,
  typeItems,
  activeCount,
  onOpenFilters,
  filtersOpen,
  sort,
  selection,
  onOpenSettings,
  className,
}: {
  /** The current view's name ("Tất cả"); shown with `typeItems`. */
  typeLabel?: string;
  /** The views to switch between (a Menu). */
  typeItems?: MenuItem[];
  /** How many filters are on (activeFilterCount); shown on the button. */
  activeCount: number;
  onOpenFilters: () => void;
  /** Whether the panel is open (aria-expanded on the button). */
  filtersOpen?: boolean;
  /** Sort menu right on the phone filter row (radio items). */
  sort?: SortDef;
  /** Bulk actions replacing the row at the same height while rows are ticked (zero list shift). */
  selection?: ListSelection;
  /** Opens the sort and view settings; the button shows when given. */
  onOpenSettings?: () => void;
  className?: string;
}) {
  const t = useSemiLocale();
  const enterRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"enter" | "exit" | null>(null);
  const selecting = isSelecting(selection);

  useEffect(() => {
    if (pendingFocus.current === "exit" && selecting) {
      pendingFocus.current = null;
      exitRef.current?.focus();
    } else if (pendingFocus.current === "enter" && !selecting) {
      pendingFocus.current = null;
      enterRef.current?.focus();
    }
  }, [selecting]);

  const currentSort = sort?.options.find((o) => o.value === sort.value);
  // beside a type the sort is its icon alone, in a segment as wide as before
  const iconSort = Boolean(typeItems && typeLabel);
  // the views · Bộ lọc · sort · Chọn row; while selecting it stays, invisible and inert, in the cell under the selection
  // bar: the cell takes the taller of the two, so swapping them never moves the list (#149). Under a text size on touch
  // a label of the row may take two lines (#249) and make it taller than the bar (#296).
  const idleRow = (hidden: boolean) => (
    <div
      data-semi={hidden ? undefined : "PhoneFilterBar"}
      data-filter-row={hidden ? undefined : ""}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      className={cn(ROW, hidden ? "invisible [grid-area:1/1]" : className)}
    >
      {typeItems && typeLabel && (
        <div className="flex-1 min-w-0 flex">
          <Menu
            align="left"
            label={typeLabel}
            items={typeItems}
            trigger={
              <button type="button" className={cn(SEG, "flex-1 min-w-0 px-3 semi-touch:pl-3 semi-touch:pr-2")}>
                <span className="truncate semi-marks semi-touch:whitespace-normal semi-touch:line-clamp-2 semi-touch:text-left">{typeLabel}</span>
                <Icon name="chevronDown" size="sm" className="shrink-0 text-muted" />
              </button>
            }
          />
        </div>
      )}
      <button
        type="button"
        onClick={onOpenFilters}
        aria-haspopup="dialog"
        aria-expanded={filtersOpen}
        className={cn(SEG, "flex-1 min-w-0 px-3 semi-touch:px-2")}
      >
        <Icon name="filter" size="md" className="shrink-0" />
        <span className="truncate semi-marks semi-touch:whitespace-normal semi-touch:line-clamp-2 semi-touch:text-left">{t.filters}</span>
        {activeCount > 0 && (
          <span className="h-5 min-w-5 px-1 rounded-full bg-inverted text-on-inverted text-chrome tabular-nums leading-5 text-center shrink-0">
            {activeCount}
          </span>
        )}
      </button>
      {sort && (
        <div className="shrink-0 flex">
          <Menu
            label={t.sort}
            items={sort.options.map((o) => ({
              label: o.label,
              radio: true,
              checked: o.value === sort.value,
              onSelect: () => sort.onChange(o.value),
            }))}
            trigger={
              <button type="button" aria-label={currentSort ? `${t.sort}: ${currentSort.label}` : t.sort} title={currentSort?.label ?? t.sort} className={cn(SEG, "px-3", iconSort && "semi-touch:px-[calc(--spacing(3)-(var(--semi-icon-lg)-var(--semi-icon-md))/2)]")}>
                <Icon name="sliders" size={iconSort ? "lg" : "md"} className="icon-unset-4 shrink-0" />
                {!iconSort && <span className="max-w-24 semi-touch:max-w-[7rem] truncate semi-marks">{currentSort?.label ?? t.sort}</span>}
              </button>
            }
          />
        </div>
      )}
      {selection?.enterButton && (
        <button
          ref={enterRef}
          type="button"
          onClick={() => {
            pendingFocus.current = "exit";
            selection.onEnter();
          }}
          className={cn(SEG, "px-3.5 semi-touch:px-2 shrink-0")}
        >
          {t.selectMode}
        </button>
      )}
      {onOpenSettings && (
        <button type="button" onClick={onOpenSettings} aria-label={t.viewOptions} title={t.viewOptions} className={cn(SEG, "w-12 shrink-0")}>
          <Icon name="sliders" size="lg" className="icon-unset-4" />
        </button>
      )}
    </div>
  );

  if (selecting && selection) {
    const moreItems = typeof selection.moreActions === "function" ? selection.moreActions(selection.selected) : selection.moreActions;
    return (
      <div data-semi="PhoneFilterBar" data-filter-row="" data-selection-bar="" role="region" aria-label={t.bulkActions} className={cn("grid min-w-0 max-sm:[[data-phone-selecting]~&]:hidden", className)}>
        {idleRow(true)}
        <div className="[grid-area:1/1] min-h-11 semi-touch:min-h-(--semi-touch-target) flex items-center gap-1.5 px-2.5 semi-touch:gap-1 semi-touch:pr-1 rounded-full bg-tint min-w-0">
          <span role="status" aria-live="polite" aria-atomic="true" className={cn("text-ui font-semibold text-strong tabular-nums truncate semi-marks pl-1 mr-auto", WRAP_TOUCH)}>
            {t.nSelected(selection.selected.length)}
          </span>
          {moreItems && moreItems.length > 0 && (
            <Menu
              label={t.moreActions}
              items={moreItems}
              trigger={
                <Button variant="subtle" size="sm" iconOnly icon="more" className={BAR_ICON} aria-label={t.moreActions} disabled={selection.selected.length === 0} />
              }
            />
          )}
          {selection.primaryAction && (
            <Button
              variant={selection.primaryAction.variant ?? "inverse"}
              size="sm"
              icon={selection.primaryAction.icon}
              disabled={selection.primaryAction.disabled || selection.selected.length === 0}
              onClick={() => selection.primaryAction!.onClick(selection.selected)}
            >
              {selection.primaryAction.label}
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
        </div>
      </div>
    );
  }

  return idleRow(false);
}

function PanelRadios({ name, def, value, onChange }: { name: string; def: FilterDef; value: string; onChange: (value: string) => void }) {
  const { query, setQuery, shown } = useOptionSearch(def.options);
  return (
    <>
      {def.searchable && (
        <SearchField
          className={PANEL_SEARCH}
          label={def.label}
          value={query}
          onChange={setQuery}
          onKeyDown={(e) => {
            if (e.key !== "Escape" || !query || composing(e)) return;
            e.preventDefault(); // clears the search, the panel stays
            setQuery("");
          }}
        />
      )}
      <RadioGroup
        name={name}
        aria-label={def.label}
        value={value}
        onChange={onChange}
        options={(def.searchable ? shown : (def.options ?? [])).map((o) => ({ value: o.value, label: o.label }))}
        className="px-4 pb-4 pt-1 [&>div]:gap-4"
      />
      {def.searchable && shown.length === 0 && (
        <div className="px-1.5 pb-3">
          <NoResults />
        </div>
      )}
    </>
  );
}

/**
 * The full filter set in a modal panel: full screen on phones, a right side sheet from `sm` (also the "Bộ lọc" panel
 * of a desktop page with more filters than its chip row shows). Changes apply at once (the list behind updates);
 * "Xem N kết quả" closes. Focus moves in, is trapped, and returns to the opener; Escape closes.
 */
export function FilterPanel({
  open,
  onClose,
  filters,
  onChange,
  onClear,
  sort,
  resultCount,
  title,
  search,
  history = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  filters: FilterDef[];
  onChange: (key: string, selected: string[], mode?: "push" | "replace") => void;
  onClear: () => void;
  /** Sort choices, shown first as a row of chips. */
  sort?: SortDef;
  /** Rows matching now, on the bottom button ("Xem 12 kết quả"); without it the button says "Đóng". */
  resultCount?: number;
  /** Heading (default "Bộ lọc"). */
  title?: string;
  /** Pinned under the heading, above the filters (the page's search field; 1.13.0+). Its own Escape handling stays with it. */
  search?: React.ReactNode;
  /** The panel owns one history entry while open: the back swipe closes it, filters changed meanwhile stay in the URL (Drawer `history`). @default false */
  history?: boolean;
  /** More settings under the filters (a ViewSwitch, a date range). */
  children?: React.ReactNode;
}) {
  const t = useSemiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { titleId } = useDialog(ref, open && mounted, onClose);
  useHistoryLayer(history && open && mounted, onClose);
  // the accordions of filters that are on start open (at most two), every time the panel opens
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  useEffect(() => {
    if (open) setOpenKeys(filters.filter((f) => f.kind !== "switch" && f.selected.length > 0).map((f) => f.key).slice(0, 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open || !mounted) return null;
  const section = "border-b border-divider";
  const label = title ?? t.filters;
  return createPortal(
    <div data-semi="FilterPanel" data-control-size="regular" className="fixed inset-0 z-modal">
      <div className="max-sm:hidden absolute inset-0 bg-overlay backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-0 sm:left-auto sm:w-full sm:max-w-md bg-panel sm:border-l sm:border-line sm:shadow-overlay flex flex-col slide-panel-in"
      >
        <div className="flex items-center h-14 px-2 shrink-0 border-b border-divider box-content pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-11 h-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control flex items-center justify-center text-strong hover:bg-tint outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid cursor-pointer"
          >
            <Icon name="close" size="sm" className="icon-unset-5" />
          </button>
          <h2 id={titleId} className="flex-1 text-center text-lead font-semibold text-strong truncate semi-marks">
            {label}
          </h2>
          <button
            type="button"
            onClick={onClear}
            className="h-11 semi-touch:min-h-(--semi-touch-target) px-3 rounded-control text-ui font-medium text-muted hover:text-strong outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid cursor-pointer"
          >
            {t.clearFilters}
          </button>
        </div>
        {search && <div className="shrink-0 px-4 py-2 border-b border-divider">{search}</div>}
        <div ref={scrollFade} className="flex-1 overflow-y-auto overscroll-contain">
          {sort && (
            <div className={cn(section, "px-4 py-3")} role="group" aria-labelledby={`${titleId}-sort`}>
              <h3 id={`${titleId}-sort`} className="text-ui font-medium text-muted pb-2">
                {t.sort}
              </h3>
              <div className="flex flex-wrap gap-2">
                {sort.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={o.value === sort.value}
                    onClick={() => sort.onChange(o.value)}
                    className={cn(
                      "h-control semi-touch:min-h-(--semi-touch-target) px-3 rounded-full text-ui font-medium outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid cursor-pointer",
                      o.value === sort.value ? "bg-inverted text-on-inverted" : "bg-tint text-body hover:bg-tint-hover hover:text-strong",
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {filters
            .filter((f) => f.kind === "switch")
            .map((f) => (
              <div key={f.key} className={cn(section, "px-4 py-3 min-h-14 flex items-center")}>
                <Switch checked={f.selected.length > 0} onChange={(c) => onChange(f.key, c ? ["1"] : [])} label={f.label} className="w-full" />
              </div>
            ))}
          {filters
            .filter((f) => f.kind !== "switch" && f.kind !== "action")
            .map((f) => {
              const isOpen = openKeys.includes(f.key);
              const bodyId = `${titleId}-${f.key}`;
              const single = f.kind === "single";
              const current = single ? (f.selected[0] ?? f.clearValue) : undefined;
              const summary = single ? f.options?.find((o) => o.value === current)?.label : f.selected.length > 0 ? f.selected.length : undefined;
              return (
                <div key={f.key} className={section}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={bodyId}
                      onClick={() => setOpenKeys(isOpen ? openKeys.filter((k) => k !== f.key) : [...openKeys, f.key])}
                      className="w-full flex items-center gap-3 min-h-14 px-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid cursor-pointer hover:bg-tint"
                    >
                      {f.icon && <Icon name={f.icon} size="md" className="icon-unset-5 text-muted shrink-0" />}
                      <span className="flex-1 min-w-0 break-words text-ui font-medium text-strong">{f.label}</span>
                      {summary !== undefined && <span className="max-w-40 truncate semi-marks text-ui text-muted tabular-nums">{summary}</span>}
                      <Icon name={isOpen ? "chevronUp" : "chevronDown"} size="sm" className="icon-unset-4 text-muted shrink-0" />
                    </button>
                  </h3>
                  {isOpen && (
                    <div id={bodyId}>
                      {single ? (
                        <PanelRadios name={bodyId} def={f} value={current ?? ""} onChange={(v) => onChange(f.key, v === f.clearValue ? [] : [v], "replace")} />
                      ) : (
                        <SearchPlacement.Provider value={PANEL_SEARCH}>
                          <FilterOptions def={f} onChange={(s) => onChange(f.key, s)} className="max-h-none px-2.5 pb-3 pt-0" />
                        </SearchPlacement.Provider>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          {children && <div className="px-4 py-3">{children}</div>}
        </div>
        <div className="shrink-0 p-3 border-t border-divider pb-[max(12px,env(safe-area-inset-bottom))]">
          <Button variant="primary" size="modal" fullWidth onClick={onClose} className="!h-12">
            {resultCount === undefined ? t.close : t.showResults(resultCount)}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
