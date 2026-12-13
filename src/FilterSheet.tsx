"use client";

// The phone config panel of a list page (opened by the SearchPill's config button): a bottom sheet with one iOS row per
// filter group and the sort (the current value + a chevron); a row opens that group's OptionSheet on top. Switches are
// toggles in the row. Same props as FilterPanel, so a page swaps one for the other.
import React, { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Switch } from "./Choice";
import { Drawer } from "./Drawer";
import { Icon } from "./Icon";
import { OptionSheet } from "./OptionSheet";
import type { FilterDef } from "./filterParams";
import { useSemiLocale } from "./locale";
import type { SortDef, ViewDef } from "./SearchPill";
import { cn } from "../styles/utils";

const ROW =
  "w-full min-h-12 semi-touch:min-h-(--semi-touch-target) px-5 py-2 flex items-center gap-3 text-left text-ui cursor-pointer outline-none transition-hover hover:bg-item-hover active:bg-item-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid";

/** The value a row shows: "Tất cả" for none, the labels for one or two, "a, b +n" beyond. */
function summarize(def: FilterDef, all: string): string {
  const pick = def.kind === "single" ? [def.selected[0] ?? def.clearValue].filter((v): v is string => v !== undefined) : def.selected;
  const names = pick.map((v) => def.options?.find((o) => o.value === v)?.label ?? v);
  if (def.kind === "single") return names[0] ?? all;
  if (names.length === 0) return all;
  return names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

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
  onClear: () => void;
  /** Sort choices: a row that opens a single-choice sheet. */
  sort?: SortDef;
  /** The page's views (not a filter: "Xoá lọc" leaves them): the first row; the first option is the default. */
  views?: ViewDef;
  /** Rows matching now, on the bottom button ("Xem 12 kết quả"); without it the button says "Xong". */
  resultCount?: number;
  /** Heading (default "Bộ lọc"). */
  title?: string;
  /** More settings under the filters (a ViewSwitch, a date range). */
  children?: React.ReactNode;
}) {
  const t = useSemiLocale();
  const [detail, setDetail] = useState<string | null>(null);
  useEffect(() => {
    if (!open) setDetail(null); // a parent closed (Back, the scrim, "Xong") takes its open child with it
  }, [open]);
  const label = title ?? t.filters;
  const groups = filters.filter((f) => f.kind !== "switch" && f.kind !== "action");
  // the sheet that was open stays rendered while it slides out
  const last = useRef(detail);
  if (detail !== null) last.current = detail;
  const shownKey = detail ?? last.current;
  const open1 = groups.find((f) => f.key === shownKey);
  const sortOpen = shownKey === "\u0000sort" && sort;
  const viewsOpen = shownKey === "\u0000view" && views;
  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={label}
        side="bottom"
        detents={["medium", "large"]}
        closeButton={false}
        history
        footer={
          <>
            <Button variant="subtle" size="modal" onClick={onClear}>
              {t.clearFilters}
            </Button>
            <Button variant="primary" size="modal" onClick={onClose}>
              {resultCount === undefined ? t.selectDone : t.showResults(resultCount)}
            </Button>
          </>
        }
      >
        <div data-semi="FilterSheet" className="-mx-5 -my-5 divide-y divide-divider">
          {views && (
            <button type="button" aria-haspopup="dialog" onClick={() => setDetail("\u0000view")} className={ROW}>
              <span className="flex-1 min-w-0 text-strong font-medium">{views.label}</span>
              <span className="max-w-40 truncate semi-marks text-muted">{views.options.find((o) => o.value === views.value)?.label}</span>
              <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />
            </button>
          )}
          {sort && (
            <button type="button" aria-haspopup="dialog" onClick={() => setDetail("\u0000sort")} className={ROW}>
              <span className="flex-1 min-w-0 text-strong font-medium">{t.sort}</span>
              <span className="max-w-40 truncate semi-marks text-muted">{sort.options.find((o) => o.value === sort.value)?.label}</span>
              <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />
            </button>
          )}
          {filters
            .filter((f) => f.kind === "switch")
            .map((f) => (
              <div key={f.key} className={cn(ROW, "cursor-default hover:bg-transparent active:bg-transparent")}>
                <Switch checked={f.selected.length > 0} onChange={(c) => onChange(f.key, c ? ["1"] : [], "replace")} label={f.label} className="w-full" />
              </div>
            ))}
          {groups.map((f) => (
            <button key={f.key} type="button" aria-haspopup="dialog" onClick={() => setDetail(f.key)} className={ROW}>
              {f.icon && <Icon name={f.icon} size="md" className="icon-unset-5 text-muted shrink-0" />}
              <span className="flex-1 min-w-0 break-words text-strong font-medium">{f.label}</span>
              <span className={cn("max-w-40 truncate semi-marks", f.selected.length > 0 ? "text-strong" : "text-muted")}>{summarize(f, t.allValues)}</span>
              <Icon name="chevron" size="sm" className="icon-unset-4 text-muted shrink-0" />
            </button>
          ))}
          {children && <div className="px-5 py-3">{children}</div>}
        </div>
      </Drawer>
      {open1 && (
        <OptionSheet
          open={detail === open1.key}
          onClose={() => setDetail(null)}
          title={open1.label}
          options={open1.options ?? []}
          selected={open1.selected}
          single={open1.kind === "single"}
          clearValue={open1.clearValue}
          searchAbove={open1.searchable === false ? Infinity : undefined}
          onChange={(s) => onChange(open1.key, s, "replace")}
        />
      )}
      {viewsOpen && (
        <OptionSheet open={detail === "\u0000view"} onClose={() => setDetail(null)} title={views.label} options={views.options} selected={[views.value]} single clearable={false} onChange={(s) => s[0] && views.onChange(s[0])} />
      )}
      {sortOpen && (
        <OptionSheet open={detail === "\u0000sort"} onClose={() => setDetail(null)} title={t.sort} options={sort.options} selected={[sort.value]} single clearable={false} onChange={(s) => s[0] && sort.onChange(s[0])} />
      )}
    </>
  );
}
