"use client";

// A bottom sheet to choose among options (iOS style): check rows, a search field and "Gợi ý" only above a few options,
// footer [Bỏ chọn] [Xong]. Used by FilterSheet (one sheet per filter group), by CustomSelect on phones and available to
// any form that needs a choice among many. Single choice closes on a pick; multiple stays open.
import React, { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { CheckRow } from "./CheckRow";
import { Drawer, type DrawerDetent } from "./Drawer";
import { composing, NoResults, SearchField, useOptionSearch } from "./FilterSearch";
import type { FilterOption } from "./filterParams";
import { useSemiLocale } from "./locale";

export interface SheetOption extends FilterOption {
  /** Heading the option is listed under (consecutive options share one); not shown while searching. */
  group?: string;
  disabled?: boolean;
  /** Tooltip of the row. */
  title?: string;
  /** Anything shown before the label (an icon node). */
  leading?: React.ReactNode;
}

/** More options than this get the search field and "Gợi ý". */
export const SHEET_SEARCH_ABOVE = 5;
/** More options than this are a long list: it opens at medium and grows to large when scrolled. */
const LONG = 12;

const HEAD = "px-5 pt-3 pb-1 text-chrome font-medium text-muted truncate";

export function OptionSheet({
  open,
  onClose,
  title,
  options,
  selected,
  onChange,
  single = false,
  clearValue,
  clearable = true,
  searchAbove = SHEET_SEARCH_ABOVE,
  history = true,
}: {
  open: boolean;
  onClose: () => void;
  /** Names the sheet (its heading). */
  title: string;
  options: SheetOption[];
  /** The chosen values (none while `clearValue` is in effect). */
  selected: string[];
  onChange: (selected: string[]) => void;
  /** One choice: a pick replaces the selection and closes the sheet. */
  single?: boolean;
  /** `single`: the option shown while nothing is chosen ("All"); picking it gives `[]`. */
  clearValue?: string;
  /** Show "Bỏ chọn" in the footer. @default true */
  clearable?: boolean;
  /** Options above which the search field and suggestions show. @default 5 */
  searchAbove?: number;
  /** The back swipe closes the sheet (Drawer `history`). @default true */
  history?: boolean;
}) {
  const t = useSemiLocale();
  const searching = options.length > searchAbove;
  const long = options.length > LONG;
  const { query, setQuery, shown } = useOptionSearch(options);
  // a sheet with a search opens at large, a long list at medium (it grows to large when scrolled), a short one stays at medium
  const first: DrawerDetent = searching && !long ? "large" : "medium";
  const [detent, setDetent] = useState<DrawerDetent>(first);
  const listRef = useRef<HTMLDivElement>(null);
  const [roving, setRoving] = useState<string | null>(null); // the row that is the list's tab stop
  // the detent the sheet opens at: options that change later leave it where the person has it
  const firstRef = useRef(first);
  firstRef.current = first;
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDetent(firstRef.current);
    setRoving(null);
  }, [open, setQuery]);
  // options that arrive or change while the sheet is open keep the query, unless the field itself goes away (#399)
  useEffect(() => {
    if (!searching) setQuery("");
  }, [searching, setQuery]);
  const current = single ? [selected[0] ?? clearValue].filter((v): v is string => v !== undefined) : selected;
  const mode = single ? "single" : "multi";

  const pick = (v: string) => {
    if (single) {
      onChange(v === clearValue ? [] : [v]);
      onClose();
    } else onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };
  const suggestions = searching && !query.trim() ? options.filter((o) => o.suggested) : [];
  // roving tabindex: one tab stop in the list (the row last focused, else the first chosen one, else the first)
  const enabled = new Map<string, SheetOption>([...suggestions.map((o) => [`s:${o.value}`, o] as const), ...shown.map((o) => [o.value, o as SheetOption] as const)].filter(([, o]) => !o.disabled));
  const stop = roving !== null && enabled.has(roving) ? roving : ([...enabled].find(([, o]) => current.includes(o.value)) ?? [...enabled][0])?.[0];
  const row = (o: SheetOption, key = o.value) => (
    <CheckRow key={key} rowKey={key} tabIndex={key === stop ? 0 : -1} label={o.label} checked={current.includes(o.value)} onChange={() => pick(o.value)} mode={mode} count={o.count} icon={o.icon} leading={o.leading} title={o.title} query={query} disabled={o.disabled} />
  );
  const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]:not(:disabled)")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : null;
    if (to === null || at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    rows[Math.max(0, Math.min(rows.length - 1, to))]?.focus();
  };

  return (
    <Drawer
      controlSize="regular"
      open={open}
      onClose={onClose}
      title={title}
      side="bottom"
      detents={searching || long ? ["medium", "large"] : ["medium"]}
      detent={searching || long ? detent : "medium"}
      onDetentChange={setDetent}
      closeButton={false}
      history={history}
      onBodyScroll={(top) => {
        if (long && detent === "medium" && top > 8) setDetent("large");
      }}
      footer={
        <>
          {clearable && (
            <Button variant="subtle" size="modal" onClick={() => onChange([])} disabled={selected.length === 0}>
              {t.clearSelection}
            </Button>
          )}
          <Button variant="primary" size="modal" onClick={onClose}>
            {t.selectDone}
          </Button>
        </>
      }
    >
      <div
        data-semi="OptionSheet"
        className="-mx-5 -my-5"
      >
        {searching && (
          // sticky inside the body's 20px padding (the content box), so -top-5: at top-0 it sat 20px low over the first row
          <div className="sticky -top-5 z-10 bg-panel px-5 pt-4 pb-2">
            <SearchField
              label={title}
              value={query}
              onChange={setQuery}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && !composing(e)) {
                  e.preventDefault(); // on to the list
                  listRef.current?.querySelector<HTMLElement>("[data-row][tabindex='0']")?.focus();
                  return;
                }
                if (e.key !== "Escape" || !query || composing(e)) return;
                e.preventDefault(); // clears the search, the sheet stays
                setQuery("");
              }}
            />
          </div>
        )}
        <div ref={listRef} role={single ? "radiogroup" : "group"} aria-label={title} className={searching ? "" : "pt-2"} onKeyDown={arrows} onFocus={(e) => setRoving((e.target as HTMLElement).dataset.row ?? null)}>
          {suggestions.length > 0 && (
            <>
              <div className={HEAD}>{t.suggested}</div>
              {suggestions.map((o) => row(o, `s:${o.value}`))}
              <div className={HEAD}>{t.allValues}</div>
            </>
          )}
          {shown.map((o, i) => {
            const g = (o as SheetOption).group;
            const head = !query.trim() && g && g !== (shown[i - 1] as SheetOption | undefined)?.group;
            return (
              <React.Fragment key={o.value}>
                {head && <div className={HEAD}>{g}</div>}
                {row(o)}
              </React.Fragment>
            );
          })}
        </div>
        {shown.length === 0 && (
          <div className="px-5 pb-3">
            <NoResults />
          </div>
        )}
        {/* the count after a search, spoken (the empty list speaks through NoResults) */}
        {searching && (
          <div role="status" className="sr-only">
            {query.trim() && shown.length > 0 ? t.resultsFound(shown.length) : ""}
          </div>
        )}
      </div>
    </Drawer>
  );
}
