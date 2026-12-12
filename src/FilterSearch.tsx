"use client";

// Internal (#332): search inside a long filter option list. The field and matching are shared by the multi popover,
// FilterPanel and the single-choice combobox + listbox. What is typed is local state, never the URL.
import React, { createContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";
import { hasPhysicalKeyboard } from "./keyboard";
import { normalizeSearch } from "./listQuery";
import { useSemiLocale } from "./locale";
import type { FilterDef, FilterOption } from "./filterParams";
import { FIELD_INPUT } from "../styles/surfaces";
import { cn } from "../styles/utils";
import { scrollFade } from "./scrollFade";

export function useOptionSearch(options: FilterOption[] | undefined) {
  const [query, setQuery] = useState("");
  // normalised once per list, not per key stroke
  const index = useMemo(() => (options ?? []).map((o) => ({ o, hay: `${normalizeSearch(o.label)}\n${normalizeSearch(o.value)}` })), [options]);
  const needle = normalizeSearch(query.trim());
  const shown = useMemo(() => (needle ? index.filter((x) => x.hay.includes(needle)) : index).map((x) => x.o), [index, needle]);
  return { query, setQuery, shown };
}

export const composing = (e: React.KeyboardEvent) => e.nativeEvent.isComposing || e.keyCode === 229;

/**
 * The search field over a filter's options; `className` styles its wrapper (padding, sticky). `autoFocus`: the field
 * takes focus when its popover opens, on a device with a physical keyboard only; on touch (phones, iPads) the wrapper
 * takes it, so no on-screen keyboard opens until the field is tapped (owner, 2026-12-09).
 */
export function SearchField({ label, className, onKeyDown, onChange, autoFocus = false, ...rest }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "autoFocus"> & { label: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const t = useSemiLocale();
  const word = t.search.replace(/…$/, "");
  // read when the popover's content mounts (client only, after opening)
  const [keyboard] = useState(hasPhysicalKeyboard);
  return (
    <div className={cn("shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid", className)} {...(autoFocus && !keyboard ? { "data-autofocus": "", tabIndex: -1 } : {})}>
      <div className="relative">
      <Icon name="search" size="sm" className="text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        aria-label={`${word} ${label.toLocaleLowerCase("vi")}`}
        placeholder={t.search}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // keys of an input method (Vietnamese Telex / VNI) belong to it: its Escape does not close the popover
          if (composing(e)) return e.stopPropagation();
          onKeyDown?.(e);
        }}
        className={cn(FIELD_INPUT, "pl-[calc(--spacing(4.5)+var(--semi-icon-sm,--spacing(3.5)))]")}
        {...(autoFocus && keyboard ? { "data-autofocus": "" } : {})}
        {...rest}
      />
      </div>
    </div>
  );
}

/** Padding of the field at the top of a popover. */
export const POPOVER_SEARCH = "p-1 max-sm:p-1.5 pb-1 max-sm:pb-1";
/** In FilterPanel: pinned to the top of the panel's scroller while its facet is in view. */
export const PANEL_SEARCH = "sticky top-0 z-10 bg-panel px-4 py-2";

export function NoResults() {
  const t = useSemiLocale();
  return (
    <div role="status" className="px-2 max-sm:px-2.5 py-2 text-ui text-muted">
      {t.noResults}
    </div>
  );
}

const Option = React.memo(function Option({ id, index, option, checked, active, onPick, onActive }: { id: string; index: number; option: FilterOption; checked: boolean; active: boolean; onPick: (v: string) => void; onActive: (i: number) => void }) {
  return (
    <div
      id={id}
      data-idx={index}
      role="option"
      aria-selected={checked}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPick(option.value)}
      onPointerMove={() => !active && onActive(index)}
      className={cn(
        "w-full shrink-0 min-h-control semi-touch:min-h-(--semi-touch-target) px-2 max-sm:px-2.5 py-[calc((--spacing(8)-1lh)/2)] max-sm:py-1.5 rounded-control text-ui flex items-center gap-1.5 max-sm:gap-2 select-none cursor-pointer [content-visibility:auto] [contain-intrinsic-size:auto_--spacing(8)]",
        active ? "bg-item-hover text-strong" : checked ? "text-strong" : "text-body",
      )}
    >
      <span aria-hidden className="w-3 shrink-0 flex items-center justify-center">
        {checked && <Icon name="check" size="xs" />}
      </span>
      {option.icon && <Icon name={option.icon} size="md" className="icon-unset-3.5 text-muted shrink-0" />}
      <span className="flex-1 min-w-0 break-words semi-marks">{option.label}</span>
      {option.count !== undefined && <span className="text-chrome text-muted tabular-nums">{option.count}</span>}
    </div>
  );
});

/** The single-choice popover: a combobox over a listbox (↑/↓, Home/End, Enter picks, Escape clears then closes). */
export function FilterSingleSearch({ def, onPick, onClose }: { def: FilterDef; onPick: (value: string) => void; onClose: () => void }) {
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => scrollFade(listRef.current));
  const current = def.selected[0] ?? def.clearValue;
  const { query, setQuery, shown } = useOptionSearch(def.options);
  // with an empty query the chosen option is the active one (-1 when it is not in the list)
  const chosen = (def.options ?? []).findIndex((o) => o.value === current);
  const [active, setActive] = useState(chosen);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const pick = React.useCallback((v: string) => pickRef.current(v), []);
  const optionId = (i: number) => `${listId}-${i}`;

  // opens on the chosen option; later only keyboard moves scroll
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, []);
  const move = (i: number) => {
    setActive(i);
    listRef.current?.querySelector(`[data-idx="${i}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <SearchField
        className={POPOVER_SEARCH}
        label={def.label}
        autoFocus
        role="combobox"
        aria-expanded
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={active >= 0 && shown[active] ? optionId(active) : undefined}
        value={query}
        onChange={(v) => {
          setQuery(v);
          setActive(v.trim() ? 0 : chosen);
          listRef.current?.scrollTo({ top: 0 });
        }}
        onKeyDown={(e) => {
          const n = shown.length;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (n) move(e.key === "ArrowDown" ? (active + 1) % n : (active <= 0 ? n : active) - 1);
          } else if ((e.key === "Home" || e.key === "End") && !query && n) {
            e.preventDefault();
            move(e.key === "Home" ? 0 : n - 1);
          } else if (e.key === "Enter") {
            // picks the active option only: with nothing active and no query it closes and leaves the value as it is
            e.preventDefault();
            const o = active >= 0 ? shown[active] : undefined;
            if (o) pick(o.value);
            else if (!query) onClose();
          } else if (e.key === "Escape" && query) {
            e.preventDefault();
            e.stopPropagation();
            setQuery("");
            setActive(chosen);
          }
        }}
      />
      <div ref={listRef} id={listId} role="listbox" aria-label={def.label} className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-0.5 p-1 max-sm:p-1.5 pt-0.5 max-sm:pt-0.5">
        {shown.map((o, i) => (
          <Option key={o.value} id={optionId(i)} index={i} option={o} checked={o.value === current} active={i === active} onPick={pick} onActive={setActive} />
        ))}
      </div>
      {shown.length === 0 && <NoResults />}
    </>
  );
}

/** Where FilterOptions puts its search field: the popover's padding, or pinned in FilterPanel (which provides it). */
export const SearchPlacement = createContext(POPOVER_SEARCH);
