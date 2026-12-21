"use client";

// Internal: the body of an option sheet, iOS inset grouped style: a search field (above `searchAbove` options), "Gợi ý",
// then the options in rounded groups (one per `group` heading), check rows with inset separators. Shared by OptionSheet
// and the pushed page of FilterSheet. Mount it once per opening: the search and the tab stop start empty.
import React, { useEffect, useRef, useState } from "react";
import { CheckRow } from "./CheckRow";
import { composing, NoResults, SearchField, useOptionSearch } from "./FilterSearch";
import type { FilterOption } from "./filterParams";
import { useSemiLocale } from "./locale";
import { SHEET_GROUP, SHEET_GROUP_HEAD, groupIcons } from "./sheetGroup";
import type { DrawerDetent } from "./sheetDetents";

export interface SheetOption extends FilterOption {
  /** Heading the option is listed under (consecutive options share one group); not shown while searching. */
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

/** How a list of `count` options shows: a search, a long list, and the detent it opens at. */
export function optionListSize(count: number, searchAbove: number): { searching: boolean; long: boolean; first: DrawerDetent } {
  const searching = count > searchAbove;
  const long = count > LONG;
  // a list with a search opens at large, a long one at medium (it grows to large when scrolled), a short one at medium
  return { searching, long, first: searching && !long ? "large" : "medium" };
}

type Section = { head?: string; rows: { o: SheetOption; key: string }[] };

export function OptionList({
  title,
  options,
  selected,
  onPick,
  single,
  clearValue,
  searchAbove,
  listRef: listRefProp,
}: {
  title: string;
  options: SheetOption[];
  selected: string[];
  /** A row was pressed (its value). */
  onPick: (value: string) => void;
  single: boolean;
  clearValue?: string;
  searchAbove: number;
  /** The element of the rows (its tab stop is `[data-row][tabindex='0']`). */
  listRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const t = useSemiLocale();
  const { searching } = optionListSize(options.length, searchAbove);
  const { query, setQuery, shown } = useOptionSearch(options);
  const ownRef = useRef<HTMLDivElement>(null);
  const listRef = listRefProp ?? ownRef;
  const [roving, setRoving] = useState<string | null>(null); // the row that is the list's tab stop
  // options that arrive or change while the sheet is open keep the query, unless the field itself goes away (#399)
  useEffect(() => {
    if (!searching) setQuery("");
  }, [searching, setQuery]);
  const current = single ? [selected[0] ?? clearValue].filter((v): v is string => v !== undefined) : selected;
  const mode = single ? "single" : "multi";
  const q = query.trim();

  const suggestions = searching && !q ? options.filter((o) => o.suggested) : [];
  const sections: Section[] = [];
  if (suggestions.length > 0) sections.push({ head: t.suggested, rows: suggestions.map((o) => ({ o, key: `s:${o.value}` })) });
  shown.forEach((x, i) => {
    const o = x as SheetOption;
    // consecutive options of one heading share a group; below "Gợi ý" the rest is "Tất cả"
    const head = q ? undefined : (o.group ?? (suggestions.length > 0 ? t.allValues : undefined));
    if (i === 0 || head !== sections[sections.length - 1].head) sections.push({ head, rows: [] });
    sections[sections.length - 1].rows.push({ o, key: o.value });
  });

  // roving tabindex: one tab stop in the list (the row last focused, else the first chosen one, else the first)
  const enabled = sections.flatMap((s) => s.rows).filter(({ o }) => !o.disabled);
  const stop = roving !== null && enabled.some((r) => r.key === roving) ? roving : (enabled.find(({ o }) => current.includes(o.value)) ?? enabled[0])?.key;
  const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]:not(:disabled)")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : null;
    if (to === null || at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    rows[Math.max(0, Math.min(rows.length - 1, to))]?.focus();
  };

  return (
    <div data-semi="OptionList">
      {searching && (
        // sticky inside the body's 20px padding (the content box), so -top-5: at top-0 it sat 20px low over the first row
        <div className="sticky -top-5 z-10 bg-canvas -mx-5 px-5 -mt-5 pt-4 pb-3">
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
      <div ref={listRef} role={single ? "radiogroup" : "group"} aria-label={title} className="space-y-5" onKeyDown={arrows} onFocus={(e) => setRoving((e.target as HTMLElement).dataset.row ?? null)}>
        {sections.map((s, i) => {
          // a group's rows all carry an icon or none does
          const icons = groupIcons(s.rows, ({ o }) => o.icon || o.leading);
          return (
            <div key={`${i}:${s.head ?? ""}`}>
              {s.head && <div className={SHEET_GROUP_HEAD}>{s.head}</div>}
              <div className={SHEET_GROUP}>
                {s.rows.map(({ o, key }) => (
                  <CheckRow
                    key={key}
                    rowKey={key}
                    tabIndex={key === stop ? 0 : -1}
                    label={o.label}
                    checked={current.includes(o.value)}
                    onChange={() => onPick(o.value)}
                    mode={mode}
                    count={o.count}
                    icon={icons ? o.icon : undefined}
                    leading={icons ? o.leading : undefined}
                    title={o.title}
                    query={query}
                    disabled={o.disabled}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {shown.length === 0 && (
        <div className="px-4 pb-3">
          <NoResults />
        </div>
      )}
      {/* the count after a search, spoken (the empty list speaks through NoResults) */}
      {searching && (
        <div role="status" className="sr-only">
          {q && shown.length > 0 ? t.resultsFound(shown.length) : ""}
        </div>
      )}
    </div>
  );
}
