"use client";

// The phone config panel of a list page (opened by the SearchPill's config button), iOS style: one bottom sheet with
// "Đặt lại" · the title · "Xong" in its head and an inset grouped list (the page's views and the sort in one group, the
// filters in the next; a switch is a toggle in its row); the number of results is a footnote under the last group. A
// row pushes that group's options inside the same sheet, with a back button; Back (the back swipe) returns to the list,
// a pick in a single-choice group too. Same props as FilterPanel, so a page swaps one for the other.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Switch } from "./Choice";
import { Drawer, type DrawerDetent } from "./Drawer";
import { useHistoryLayer } from "./historyLayer";
import { Icon } from "./Icon";
import { OptionList, optionListSize, SHEET_SEARCH_ABOVE, type SheetOption } from "./optionList";
import { activeFilterCount, type FilterDef } from "./filterParams";
import { useSemiLocale } from "./locale";
import type { SortDef, ViewDef } from "./SearchPill";
import { SHEET_FOOTNOTE, SHEET_GROUP, SHEET_ROW_PRESS, SheetDone, SheetLead, groupIcons, sheetRow } from "./sheetGroup";
import { cn } from "../styles/utils";

const VIEW = "\u0000view";
const SORT = "\u0000sort";

/** The value a row shows: "Tất cả" for none, the labels for one or two, "a, b +n" beyond. */
function summarize(def: FilterDef, all: string): string {
  const pick = def.kind === "single" ? [def.selected[0] ?? def.clearValue].filter((v): v is string => v !== undefined) : def.selected;
  const names = pick.map((v) => def.options?.find((o) => o.value === v)?.label ?? v);
  if (def.kind === "single") return names[0] ?? all;
  if (names.length === 0) return all;
  return names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

/** The options page a row pushes. */
type Detail = { title: string; options: SheetOption[]; selected: string[]; single: boolean; clearValue?: string; clearable: boolean; searchAbove: number; onChange: (s: string[]) => void };

export function FilterSheet({
  open,
  onClose,
  filters,
  onChange,
  onClear,
  sort,
  views,
  resultCount,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  filters: FilterDef[];
  onChange: (key: string, selected: string[], mode?: "push" | "replace") => void;
  /** "Đặt lại" at the leading side of the head (disabled while no filter is set). */
  onClear: () => void;
  /** Sort choices: a row that pushes its single-choice options. */
  sort?: SortDef;
  /** The page's views (not a filter: "Đặt lại" leaves them): the first row; the first option is the default. */
  views?: ViewDef;
  /** Rows matching now: a footnote under the last group ("12 kết quả"). */
  resultCount?: number;
  /** Heading of the list (default "Bộ lọc"). */
  title?: string;
  /** More settings under the filters (a ViewSwitch, a date range). */
  children?: React.ReactNode;
}) {
  const t = useSemiLocale();
  const [detail, setDetail] = useState<string | null>(null);
  const [detent, setDetent] = useState<DrawerDetent>("medium");
  const [slide, setSlide] = useState<"push" | "pop" | null>(null); // how the page now shown came in
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDetent("medium"); // a new opening starts at the list, at medium
      setSlide(null);
    } else setDetail(null); // closed (Back, the scrim, "Xong") with a page pushed: it opens at the list next time
  }
  const back = () => {
    setDetail(null);
    setSlide("pop");
  };
  // a pushed page owns one history entry above the sheet's: the back swipe returns to the list, the next one closes
  useHistoryLayer(open && detail !== null, back);

  const label = title ?? t.filters;
  const groups = filters.filter((f) => f.kind !== "action");
  const group = groups.find((f) => f.key === detail && f.kind !== "switch");
  const page: Detail | null =
    detail === VIEW && views
      ? { title: views.label, options: views.options, selected: [views.value], single: true, clearable: false, searchAbove: SHEET_SEARCH_ABOVE, onChange: (s) => s[0] && views.onChange(s[0]) }
      : detail === SORT && sort
        ? { title: t.sort, options: sort.options, selected: [sort.value], single: true, clearable: false, searchAbove: SHEET_SEARCH_ABOVE, onChange: (s) => s[0] && sort.onChange(s[0]) }
        : group
          ? {
              title: group.label,
              options: group.options ?? [],
              selected: group.selected,
              single: group.kind === "single",
              clearValue: group.clearValue,
              clearable: group.kind !== "single" || group.clearValue === undefined,
              searchAbove: group.searchable === false ? Infinity : SHEET_SEARCH_ABOVE,
              onChange: (s) => onChange(group.key, s, "replace"),
            }
          : null;
  const size = page ? optionListSize(page.options.length, page.searchAbove) : null;

  const push = (key: string) => {
    const g = groups.find((f) => f.key === key);
    const n = key === VIEW ? views?.options.length : key === SORT ? sort?.options.length : g?.options?.length;
    const s = optionListSize(n ?? 0, g?.searchable === false ? Infinity : SHEET_SEARCH_ABOVE);
    if (s.first === "large") setDetent("large");
    setDetail(key);
    setSlide("push");
  };
  const pick = (v: string) => {
    if (!page) return;
    if (page.single) {
      page.onChange(v === page.clearValue ? [] : [v]);
      back(); // a single choice returns to the list
    } else page.onChange(page.selected.includes(v) ? page.selected.filter((x) => x !== v) : [...page.selected, v]);
  };
  // Escape on a pushed page goes back to the list (a search clears first: it handles the key before this)
  const escBack = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
    e.preventDefault();
    back();
  };

  // push: the page starts at its top with focus on its tab stop; back: focus returns to the row that pushed it
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const prev = useRef<string | null>(null);
  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = detail;
    if (!open || from === detail) return;
    wrapRef.current?.closest<HTMLElement>("[data-sheet-body]")?.scrollTo({ top: 0 });
    const to = detail !== null ? listRef.current?.querySelector<HTMLElement>("[data-row][tabindex='0']") : wrapRef.current?.querySelector<HTMLElement>(`[data-detail="${CSS.escape(from ?? "")}"]`);
    to?.focus();
  }, [detail, open]);
  useEffect(() => {
    if (!open) prev.current = null;
  }, [open]);

  const rowIcons = groupIcons(groups, (f) => f.icon);
  const link = (key: string, name: string, value: string, set: boolean, icon?: FilterDef["icon"], icons = false) => (
    <button key={key} type="button" data-detail={key} onClick={() => push(key)} className={cn(sheetRow(icons), SHEET_ROW_PRESS)}>
      {icons && icon && <Icon name={icon} size="md" className="icon-unset-5 text-muted shrink-0" />}
      <span className="flex-1 min-w-0 break-words text-strong">{name}</span>
      <span className={cn("max-w-40 truncate semi-marks", set ? "text-strong" : "text-muted")}>{value}</span>
      <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />
    </button>
  );

  const list = (
    <>
      {(views || sort) && (
        <div className={SHEET_GROUP}>
          {views && link(VIEW, views.label, views.options.find((o) => o.value === views.value)?.label ?? "", false)}
          {sort && link(SORT, t.sort, sort.options.find((o) => o.value === sort.value)?.label ?? "", false)}
        </div>
      )}
      {groups.length > 0 && (
        <div className={SHEET_GROUP}>
          {groups.map((f) =>
            f.kind === "switch" ? (
              <div key={f.key} className={sheetRow(rowIcons)}>
                <Switch
                  checked={f.selected.length > 0}
                  onChange={(c) => onChange(f.key, c ? ["1"] : [], "replace")}
                  label={
                    rowIcons && f.icon ? (
                      <span className="flex items-center gap-3">
                        <Icon name={f.icon} size="md" className="icon-unset-5 text-muted shrink-0" />
                        {f.label}
                      </span>
                    ) : (
                      f.label
                    )
                  }
                  className="w-full"
                />
              </div>
            ) : (
              link(f.key, f.label, summarize(f, t.allValues), f.selected.length > 0, f.icon, rowIcons)
            ),
          )}
        </div>
      )}
      {children && <div>{children}</div>}
      {resultCount !== undefined && (
        <p role="status" className={cn(SHEET_FOOTNOTE, "-mt-3")}>
          {t.resultsFound(resultCount)}
        </p>
      )}
    </>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={page ? page.title : label}
      side="bottom"
      grouped
      detents={["medium", "large"]}
      detent={detent}
      onDetentChange={setDetent}
      history
      onBodyScroll={(top) => {
        if (size?.long && detent === "medium" && top > 8) setDetent("large");
      }}
      headStart={
        page ? (
          <Button variant="subtle" shape="round" iconOnly icon="back" aria-label={t.back} onClick={back} onKeyDown={escBack} />
        ) : (
          <SheetLead onClick={onClear} disabled={activeFilterCount(filters) === 0}>
            {t.resetFilters}
          </SheetLead>
        )
      }
      headEnd={<SheetDone onClick={onClose} onKeyDown={page ? escBack : undefined} />}
    >
      <div ref={wrapRef} data-semi="FilterSheet" data-page={page ? "options" : "list"} onKeyDown={page ? escBack : undefined} className={cn("space-y-5", slide === "push" && "semi-sheet-push", slide === "pop" && "semi-sheet-pop")} key={detail ?? ""}>
        {page ? (
          <>
            <OptionList listRef={listRef} title={page.title} options={page.options} selected={page.selected} onPick={pick} single={page.single} clearValue={page.clearValue} searchAbove={page.searchAbove} />
            {page.clearable && (
              <div className={SHEET_GROUP}>
                <button type="button" onClick={() => page.onChange([])} disabled={page.selected.length === 0} className={cn(sheetRow(false), SHEET_ROW_PRESS, "text-strong font-medium")}>
                  {t.clearSelection}
                </button>
              </div>
            )}
          </>
        ) : (
          list
        )}
      </div>
    </Drawer>
  );
}
