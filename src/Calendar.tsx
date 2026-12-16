"use client";

// A month grid to pick one day or a range of days. Values are local days "YYYY-MM-DD"; weeks start on Monday.
// DatePicker shows it in a popover; place it inline for schedules and report filters. The month heading opens a year
// grid, then a month grid, so a date years away (a birthday) is a few taps by pointer or touch.
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "./Icon";
import { parseMonth } from "./calendarMonth";
import { useSemiLocale } from "./locale";
import { FOCUS_RING, HIT_AREA, cn } from "../styles/utils";

const pad = (n: number) => String(n).padStart(2, "0");
/** A Date as a local "YYYY-MM-DD". */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "YYYY-MM-DD" → local Date (null when malformed). */
export const parseDay = (v?: string | null): Date | null => {
  const m = v ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
};

const noSubscribe = () => () => {};
/** Today as "YYYY-MM-DD" on the client; null on the server and during hydration, so the markup never depends on the
 * server's clock or time zone (a server in UTC and a browser in UTC+7 disagree on the day and, near the 1st, the month). */
function useToday(): string | null {
  return useSyncExternalStore(noSubscribe, () => isoDay(new Date()), () => null);
}

export interface DayRange {
  start?: string;
  end?: string;
}

interface CalendarBase {
  /** Earliest / latest selectable day ("YYYY-MM-DD"). */
  min?: string;
  max?: string;
  /** The month shown while there is no value ("YYYY-MM"), e.g. 20 years back for a birthday. Default: this month;
   * a malformed value ("2006-13") is ignored. */
  defaultMonth?: string;
  /** Move focus into the grid when it mounts (DatePicker does). */
  autoFocus?: boolean;
  className?: string;
}

export type CalendarProps = CalendarBase &
  (
    | { mode?: "single"; value: string; onChange: (value: string) => void }
    | { /** Pick a start then an end day; a click before the start starts again. */ mode: "range"; value: DayRange; onChange: (value: DayRange) => void }
  );

type View = "day" | "month" | "year";

/**
 * A grid of days (role="grid"): arrows move by day / week, Home / End to the start / end of the week, PageUp /
 * PageDown by month (Shift: by year), Enter / Space pick. Only the focused day is in the tab order.
 * The month heading is a button to a year grid (12 years, ‹ › by 12), then a month grid; picking a month returns to
 * the days of that month. In those grids arrows move, PageUp / PageDown page, Enter / Space pick, Escape goes back.
 */
export function Calendar(props: CalendarProps) {
  const { min, max, defaultMonth, autoFocus = false, className } = props;
  const t = useSemiLocale();
  const range = props.mode === "range";
  const selected = range ? parseDay(props.value.start) : parseDay(props.value);
  const selectedKey = selected ? isoDay(selected) : null;
  const today = useToday();
  // null until a value or today is known (server render without a value): the grid renders no days then
  const [focusState, setFocus] = useState<Date | null>(selected);
  // follow a value changed from outside (a preset, a reset): show its month
  const [prevSelected, setPrevSelected] = useState(selectedKey);
  if (selectedKey !== prevSelected) {
    setPrevSelected(selectedKey);
    if (selected) setFocus(selected);
  }
  const disabled = (key: string) => Boolean((min && key < min) || (max && key > max));
  /** Keep a day inside min / max, so the focused day is never a disabled button (focus would be lost). */
  const clamp = (d: Date) => {
    const key = isoDay(d);
    if (min && key < min) return parseDay(min) ?? d;
    if (max && key > max) return parseDay(max) ?? d;
    return d;
  };
  const fallback = parseMonth(defaultMonth) ?? parseDay(today) ?? null;
  const focus = focusState ?? (fallback ? clamp(fallback) : null);
  const [hover, setHover] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const moved = useRef(autoFocus);
  const [mode, setMode] = useState<View>("day");
  const view = focus ? { y: focus.getFullYear(), m: focus.getMonth() } : null;
  // a month is reachable when one of its days is inside min / max
  const monthOpen = (d: Date) => {
    const firstKey = isoDay(new Date(d.getFullYear(), d.getMonth(), 1));
    const lastKey = isoDay(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return !(max && firstKey > max) && !(min && lastKey < min);
  };
  const yearOpen = (y: number) => !(max && `${y}-01-01` > max) && !(min && `${y}-12-31` < min);

  useEffect(() => {
    if (!moved.current) return;
    gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [focus?.getTime(), mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (key: string) => {
    if (disabled(key)) return;
    if (props.mode !== "range") return props.onChange(key);
    const { start, end } = props.value;
    if (!start || end || key < start) props.onChange({ start: key, end: undefined });
    else props.onChange({ start, end: key });
  };
  const go = (d: Date) => {
    moved.current = true;
    setFocus(clamp(d));
  };
  const page = (n: number) => focus && setFocus(clamp(addMonths(focus, n)));
  const show = (next: View) => {
    moved.current = true;
    setMode(next);
  };
  /** Month and year grids: arrows by one / by a row of 3, Home / End to the row's ends, PageUp / PageDown by a page,
   * Enter / Space pick. Like the days, the cursor is clamped into min / max, so it only lands on open cells. */
  const onPickerKey = (e: React.KeyboardEvent) => {
    if (!focus) return;
    const unit = mode === "year" ? 12 : 1;
    const col = (mode === "year" ? focus.getFullYear() - Math.floor(focus.getFullYear() / 12) * 12 : focus.getMonth()) % 3;
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -3,
      ArrowDown: 3,
      PageUp: -12,
      PageDown: 12,
      Home: -col,
      End: 2 - col,
    }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      if (step) go(addMonths(focus, step * unit));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (mode === "year") pickYear(focus.getFullYear());
      else pickMonth(focus.getMonth());
    }
  };
  const pickYear = (y: number) => {
    if (!focus || !yearOpen(y)) return;
    go(addMonths(focus, (y - focus.getFullYear()) * 12));
    show("month");
  };
  const pickMonth = (m: number) => {
    if (!focus) return;
    const d = new Date(focus.getFullYear(), m, 1);
    if (!monthOpen(d)) return;
    go(addMonths(focus, m - focus.getMonth()));
    show("day");
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!focus) return;
    const dow = (focus.getDay() + 6) % 7;
    const to = {
      ArrowLeft: addDays(focus, -1),
      ArrowRight: addDays(focus, 1),
      ArrowUp: addDays(focus, -7),
      ArrowDown: addDays(focus, 7),
      Home: addDays(focus, -dow),
      End: addDays(focus, 6 - dow),
      PageUp: addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: addMonths(focus, e.shiftKey ? 12 : 1),
    }[e.key];
    if (to) {
      e.preventDefault();
      go(to);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(isoDay(focus));
    }
  };

  // 6 weeks from the Monday on or before the 1st
  const first = view ? new Date(view.y, view.m, 1) : null;
  const start = first ? addDays(first, -((first.getDay() + 6) % 7)) : null;
  const weeks = start ? Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d))) : [];
  const focusKey = focus ? isoDay(focus) : null;
  const monthLabel = view ? t.monthYear(view.m + 1, view.y) : "";
  const r = range ? props.value : null;
  const rangeEnd = r?.end ?? (r?.start && hover && hover > r.start ? hover : undefined);
  const navBtn = cn("relative w-control h-control rounded-control flex items-center motion-safe:active:scale-(--motion-press-icon) justify-center text-muted hover:text-strong hover:bg-raised transition", HIT_AREA, FOCUS_RING);

  const yearStart = view ? Math.floor(view.y / 12) * 12 : 0;
  const todayDate = parseDay(today);
  const nav =
    mode === "day"
      ? {
          prev: t.prevMonth,
          next: t.nextMonth,
          by: 1,
          prevOff: !focus || !monthOpen(addMonths(focus, -1)),
          nextOff: !focus || !monthOpen(addMonths(focus, 1)),
        }
      : mode === "month"
        ? {
            prev: t.prevYear,
            next: t.nextYear,
            by: 12,
            prevOff: !view || !yearOpen(view.y - 1),
            nextOff: !view || !yearOpen(view.y + 1),
          }
        : {
            prev: t.prevYears,
            next: t.nextYears,
            by: 144,
            prevOff: !yearOpen(yearStart - 1),
            nextOff: !yearOpen(yearStart + 12),
          };
  const cellBtn = (isSel: boolean, isNow: boolean) =>
    cn(
      "w-full h-12 semi-touch:h-(--semi-touch-target) rounded-control text-ui tabular-nums flex items-center justify-center transition disabled:opacity-30 disabled:pointer-events-none",
      FOCUS_RING,
      isSel ? "bg-inverted text-on-inverted font-medium" : isNow ? "text-strong border border-outline-line hover:bg-raised" : "text-body hover:bg-raised",
    );
  /** The month or year grid: 4 rows of 3. */
  const pickerGrid = (
    label: string,
    cells: {
      key: number;
      text: string;
      name: string;
      off: boolean;
      sel: boolean;
      now: boolean;
      onPick: () => void;
    }[],
  ) => (
    <div ref={gridRef} role="grid" aria-label={label} onKeyDown={onPickerKey} className="flex flex-col gap-2 pt-1">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} role="row" className="grid grid-cols-3 gap-2">
          {cells.slice(row * 3, row * 3 + 3).map((c) => (
            <div key={c.key} role="gridcell" aria-selected={c.sel}>
              <button type="button" tabIndex={c.key === (mode === "year" ? view?.y : view?.m) ? 0 : -1} disabled={c.off} aria-label={c.name} onClick={c.onPick} className={cellBtn(c.sel, c.now)}>
                {c.text}
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div
      data-semi="Calendar"
      data-view={mode}
      // Escape in the month / year grid goes back one view (and never closes a DatePicker or a Modal around it)
      onKeyDown={(e) => {
        if (e.key !== "Escape" || mode === "day") return;
        e.preventDefault();
        e.stopPropagation();
        show(mode === "month" ? "year" : "day");
      }}
      className={cn("w-[264px] semi-touch:w-[308px] semi-touch:max-w-full flex flex-col gap-2", className)}
    >
      <div className="flex items-center justify-between">
        <button type="button" aria-label={nav.prev} disabled={nav.prevOff} onClick={() => page(-nav.by)} className={cn(navBtn, "disabled:opacity-30 disabled:pointer-events-none")}>
          <Icon name="back" size="sm" className="icon-unset-4" />
        </button>
        {mode === "year" ? (
          <span className="text-ui font-medium text-strong tabular-nums" aria-live="polite">
            {view ? `${yearStart} – ${yearStart + 11}` : ""}
          </span>
        ) : (
          <button
            type="button"
            disabled={!view}
            aria-label={view ? (mode === "day" ? t.chooseMonthYear(monthLabel) : t.chooseYear(view.y)) : undefined}
            onClick={() => show("year")}
            className={cn("relative h-control px-2 rounded-control flex items-center motion-safe:active:scale-(--motion-press) gap-1 text-ui font-medium text-strong tabular-nums hover:bg-raised transition", HIT_AREA, FOCUS_RING)}
          >
            <span aria-live="polite">{mode === "day" ? monthLabel : view?.y}</span>
            <Icon name="chevronDown" size="sm" className="icon-unset-4 text-muted" />
          </button>
        )}
        <button type="button" aria-label={nav.next} disabled={nav.nextOff} onClick={() => page(nav.by)} className={cn(navBtn, "disabled:opacity-30 disabled:pointer-events-none")}>
          <Icon name="chevron" size="sm" className="icon-unset-4" />
        </button>
      </div>
      {mode === "year" &&
        view &&
        pickerGrid(
          `${yearStart} – ${yearStart + 11}`,
          Array.from({ length: 12 }, (_, i) => {
            const y = yearStart + i;
            return {
              key: y,
              text: String(y),
              name: String(y),
              off: !yearOpen(y),
              sel: selected?.getFullYear() === y,
              now: todayDate?.getFullYear() === y,
              onPick: () => pickYear(y),
            };
          }),
        )}
      {mode === "month" &&
        view &&
        pickerGrid(
          String(view.y),
          t.monthsShort.map((text, m) => ({
            key: m,
            text,
            name: t.monthYear(m + 1, view.y),
            off: !monthOpen(new Date(view.y, m, 1)),
            sel: selected?.getFullYear() === view.y && selected.getMonth() === m,
            now: todayDate?.getFullYear() === view.y && todayDate.getMonth() === m,
            onPick: () => pickMonth(m),
          })),
        )}
      {mode === "day" && (
        <div ref={gridRef} role="grid" aria-label={monthLabel || undefined} onKeyDown={onKey} onPointerLeave={() => setHover(null)}>
          <div role="row" className="grid grid-cols-7 text-center text-chrome text-muted">
            {t.weekdaysShort.map((w) => (
              <span key={w} role="columnheader" className="h-7 flex items-center justify-center">
                {w}
              </span>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} role="row" className="grid grid-cols-7 gap-y-0.5">
              {week.map((d) => {
                const key = isoDay(d);
                const outside = d.getMonth() !== view?.m;
                const off = disabled(key);
                const isStart = range ? key === r?.start : key === (props.value as string);
                const isEnd = range && key === rangeEnd;
                const inRange = range && r?.start && rangeEnd ? key > r.start && key < rangeEnd : false;
                const isSel = isStart || isEnd;
                return (
                  <div
                    key={key}
                    role="gridcell"
                    aria-selected={isSel || inRange}
                    className={cn(inRange && "bg-item-selected", isStart && rangeEnd && "rounded-l-control bg-item-selected", isEnd && "rounded-r-control bg-item-selected")}
                  >
                    <button
                      type="button"
                      tabIndex={key === focusKey ? 0 : -1}
                      disabled={off}
                      aria-label={`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`}
                      aria-current={key === today ? "date" : undefined}
                      onClick={() => {
                        go(d);
                        pick(key);
                      }}
                      onPointerEnter={() => setHover(key)}
                      className={cn(
                        "w-full h-control semi-touch:h-(--semi-touch-target) rounded-control text-ui tabular-nums active:bg-item-hover flex items-center justify-center transition disabled:opacity-30 disabled:pointer-events-none",
                        FOCUS_RING,
                        isSel
                          ? "bg-inverted text-on-inverted font-medium"
                          : key === today
                            ? "text-strong border border-outline-line hover:bg-raised"
                            : outside
                              ? "text-muted hover:bg-raised"
                              : "text-body hover:bg-raised",
                      )}
                    >
                      {d.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {!range && (
        <div className="flex justify-between pt-1">
          <button
            type="button"
            disabled={!today || disabled(today)}
            onClick={() => {
              if (!today) return;
              go(new Date());
              setMode("day");
              pick(today);
            }}
            className={cn("relative text-ui font-medium text-strong hover:text-strong disabled:opacity-30 motion-safe:active:scale-(--motion-press) disabled:pointer-events-none transition rounded-chip", HIT_AREA, FOCUS_RING)}
          >
            {t.today}
          </button>
        </div>
      )}
    </div>
  );
}
