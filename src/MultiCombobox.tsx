"use client";

// Searchable multi-select: chosen values show as removable chips, an add button ("Thêm" / "Add") opens a portaled
// popover with a quiet search field and a checkbox listbox. ↑/↓ move, Enter/Space toggle, Escape closes and returns
// focus; search is IME-safe (Vietnamese Telex) and diacritic-aware; supports `group` headings like CustomSelect.
// `single` turns it into a strict searchable single pick: a field-styled button (chosen label + chevron) opens the same
// popover with a single-select listbox; picking replaces the value, closes and returns focus to the button.
// `freeEntry` takes values that are not in the list (mail To / Cc, tags): chips sit in a field with an inline input;
// Enter, a comma / semicolon or leaving the field adds the typed text, a paste of several adds each, `validate` marks
// the invalid ones; `options` become suggestions under the field.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { useField } from "./Field";
import { Icon } from "./Icon";
import { ensureFocusModality, FLOATING_LAYER } from "./a11y";
import { useAnchoredPosition } from "./floating";
import { usePhonePosition } from "./phonePosition";
import { normalizeSearch } from "./listQuery";
import { useSemiLocale } from "./locale";
import { FIELD_INPUT } from "../styles/surfaces";
import { cn, HIT_AREA } from "../styles/utils";
import { scrollFade } from "./scrollFade";

export interface MultiComboboxOption {
  value: string;
  label: string;
  /** Group heading the option is listed under (options of a group must be consecutive). */
  group?: string;
  disabled?: boolean;
  /** Optional muted secondary line under the label. */
  hint?: string;
  /** The option's mark (a channel or bank logo): in the list, on the chosen chip and on the `single` button. */
  icon?: React.ReactNode;
}

/** Alias of `MultiComboboxOption`. */
export type MultiOption = MultiComboboxOption;

const EMPTY_VALUE = "\u0000semi-empty";

// Same quiet field look as CustomSelect's `field` trigger.
const SINGLE_TRIGGER =
  "w-full h-field pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) active:bg-item-hover px-3 bg-field border border-field-line rounded-control text-ui text-strong flex items-center justify-between gap-2 text-left outline-none cursor-pointer transition-hover select-none focus:border-field-line-focus focus:bg-field-focus focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-invalid:border-danger-fg disabled:opacity-40 disabled:cursor-not-allowed";

/**
 * Searchable multi-select with removable chips and a portaled search + checkbox popover.
 * Supports option groups (`group`), diacritic-aware search and Vietnamese Telex IME composition.
 * With `single` it is a strict searchable single pick (values only from the list, never free text).
 * With `freeEntry` any typed value is taken (mail recipients, tags), the list only suggests.
 */
export function MultiCombobox({
  value,
  onChange,
  options,
  label,
  addLabel,
  single = false,
  placeholder,
  clearable = false,
  emptyOption,
  freeEntry = false,
  validate,
  searchPlaceholder,
  empty,
  disabled = false,
  id,
  className,
}: {
  /** Selected option values (controlled). */
  value: string[];
  onChange: (next: string[]) => void;
  options: MultiComboboxOption[];
  /** Accessible name of the field ("Mặt hàng cung ứng") when not inside a `Field`. */
  label?: string;
  /** Label on the button that opens the picker (defaults to "Thêm" / "Add"). */
  addLabel?: string;
  /**
   * Strict searchable single pick: a field-styled button shows the chosen label and a chevron; picking replaces the
   * value, closes the popover and returns focus. `value` / `onChange` keep the `string[]` shape with at most one value.
   * Ignores `addLabel`.
   */
  single?: boolean;
  /** `single` only: shown on the button while nothing is chosen (defaults to "Chọn..." / "Select…"). */
  placeholder?: string;
  /** `single` only: show a clear control that calls `onChange([])`. Omit for required fields so they never go empty. */
  clearable?: boolean;
  /** `single` only: label of a first option that means "no value" ("Mọi quốc gia"); picking it calls `onChange([])`. */
  emptyOption?: string;
  /**
   * Free entry: chips sit inside a field with an inline text input and any typed value is taken (a mail's To / Cc,
   * tags). Enter, a comma or semicolon, or leaving the field adds the typed text; a paste adds each part split at
   * commas, semicolons and line breaks (and at spaces when every part passes `validate`); Backspace in the empty input
   * removes the last chip. `options` become suggestions under the field while typing (↑/↓, Enter picks one).
   * `placeholder` shows while the field is empty. IME-safe (Vietnamese Telex). Not with `single`.
   */
  freeEntry?: boolean;
  /**
   * `freeEntry` only: whether a value is valid (an e-mail address). Invalid values stay as chips, drawn in the danger
   * colour with an alert icon and named "<value>, không hợp lệ", and the input gets `aria-invalid`; block sending
   * while any is invalid and say so in the `Field` error.
   */
  validate?: (value: string) => boolean;
  /** Placeholder inside the popover's search input. */
  searchPlaceholder?: string;
  /** Shown when nothing matches the search query. */
  empty?: React.ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  ensureFocusModality();
  const t = useSemiLocale();
  const field = useField();
  const auto = useId();
  const popId = `${auto}-pop`;
  const listId = `${auto}-list`;
  const btnId = `${auto}-btn`;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const anchored = useAnchoredPosition(triggerRef, open, { minWidth: 300, gap: 6 });
  // a phone: beside the whole field (chips included), inside what the keyboard leaves visible
  const phone = usePhonePosition(rootRef, open, { minWidth: 300, gap: 6, reveal: true });
  const pos = phone ?? anchored;

  const all = useMemo(
    () => (single && emptyOption ? [{ value: EMPTY_VALUE, label: emptyOption }, ...options] : options),
    [single, emptyOption, options],
  );
  const current = single ? (value[0] ?? (emptyOption ? EMPTY_VALUE : undefined)) : undefined;

  const chosen = useMemo(() => {
    const map = new Map(options.map((o) => [o.value, o]));
    return value.map((v) => map.get(v) ?? { value: v, label: v });
  }, [options, value]);

  const needle = normalizeSearch(q.trim());
  const shown = useMemo(
    () =>
      !needle
        ? all
        : all.filter(
            (o) =>
              normalizeSearch(o.label).includes(needle) ||
              normalizeSearch(o.value).includes(needle) ||
              (o.hint ? normalizeSearch(o.hint).includes(needle) : false),
          ),
    [all, needle],
  );
  const enabledIndices = useMemo(
    () => shown.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0),
    [shown],
  );
  const groups = useMemo(() => {
    const out: { name: string; items: { opt: MultiComboboxOption; index: number }[] }[] = [];
    shown.forEach((opt, index) => {
      const name = opt.group ?? "";
      const prev = out[out.length - 1];
      if (prev && prev.name === name) prev.items.push({ opt, index });
      else out.push({ name, items: [{ opt, index }] });
    });
    return out;
  }, [shown]);

  const close = (restoreFocus = false) => {
    setOpen(false);
    setQ("");
    setActive(-1);
    if (restoreFocus) triggerRef.current?.focus();
  };

  // focus moves in once per opening: a new position (a scroll, a resize) must not pull it back from the button that a pick
  // or Escape just focused (as in Popover, #332)
  const focusedIn = useRef(false);
  useEffect(() => {
    if (!open) {
      focusedIn.current = false;
      return;
    }
    if (!pos || focusedIn.current) return;
    focusedIn.current = true;
    searchRef.current?.focus({ preventScroll: true });
  }, [open, pos]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as Node;
      if (!popRef.current?.contains(el) && !triggerRef.current?.contains(el)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) popRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const toggle = (v: string) => {
    if (disabled) return;
    if (single) {
      onChange(v === EMPTY_VALUE ? [] : [v]);
      close(true);
      return;
    }
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;
  const addText = addLabel ?? t.addShort;
  const openPicker = () => {
    setActive(single && current !== undefined ? all.findIndex((o) => o.value === current) : -1);
    setOpen(true);
  };
  const fieldName = label ?? t.select;
  const searchLabel = label ? `${t.search.replace(/…$/, "")} ${label.toLocaleLowerCase("vi")}` : t.search.replace(/…$/, "");

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Ignore keys while an IME (Vietnamese Telex / VNI) is composing, including Safari's trailing keyCode 229 Enter.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!enabledIndices.length) return;
      const posIdx = enabledIndices.indexOf(active);
      if (posIdx < 0) setActive(e.key === "ArrowDown" ? enabledIndices[0] : enabledIndices[enabledIndices.length - 1]);
      else setActive(enabledIndices[(posIdx + (e.key === "ArrowDown" ? 1 : -1) + enabledIndices.length) % enabledIndices.length]);
    } else if ((e.key === "Home" || e.key === "End") && q === "") {
      if (!enabledIndices.length) return;
      e.preventDefault();
      setActive(e.key === "Home" ? enabledIndices[0] : enabledIndices[enabledIndices.length - 1]);
    } else if (e.key === "Enter") {
      if (active >= 0 && shown[active] && !shown[active].disabled) {
        e.preventDefault();
        toggle(shown[active].value);
      } else if (enabledIndices.length > 0) {
        e.preventDefault();
        toggle(shown[enabledIndices[0]].value);
      }
    } else if (!single && e.key === " " && active >= 0 && shown[active] && !shown[active].disabled) {
      e.preventDefault();
      toggle(shown[active].value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };

  const renderOption = (opt: MultiComboboxOption, i: number) => {
    const checked = single ? opt.value === current : value.includes(opt.value);
    const isActive = i === active;
    return (
      <div
        key={`${opt.group ?? ""}\u0000${opt.value}`}
        id={optionId(i)}
        data-idx={i}
        role="option"
        aria-selected={checked}
        aria-disabled={opt.disabled || undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !opt.disabled && toggle(opt.value)}
        onPointerEnter={() => !opt.disabled && setActive(i)}
        className={cn(
          "w-full shrink-0 min-h-control semi-touch:min-h-(--semi-touch-target) px-2 max-sm:px-2.5 py-[calc((--spacing(8)-1lh)/2)] max-sm:py-1.5 rounded-control text-ui transition-hover flex items-center gap-2.5 select-none",
          opt.disabled
            ? "opacity-40 cursor-not-allowed text-muted"
            : isActive
              ? "bg-item-hover text-strong cursor-pointer"
              : checked
                ? "text-strong hover:bg-item-hover active:bg-item-hover cursor-pointer"
                : "text-body hover:bg-item-hover active:bg-item-hover hover:text-strong cursor-pointer",
        )}
      >
        {!single && (
          <span
            aria-hidden
            className={cn(
              "w-4 h-4 self-start mt-[calc((1lh-(--spacing(4)))/2)] rounded-chip border flex items-center justify-center shrink-0 transition-hover",
              checked ? "bg-inverted border-transparent text-on-inverted" : "bg-field border-control-line",
            )}
          >
            {checked && <Icon name="check" size="xs" />}
          </span>
        )}
        {opt.icon}
        <span className="flex-1 min-w-0">
          <span className="block break-words">{opt.label}</span>
          {opt.hint && <span className="block text-chrome text-muted break-words">{opt.hint}</span>}
        </span>
        {single && <span aria-hidden className="w-4 h-4 self-start mt-[calc((1lh-(--spacing(4)))/2)] flex items-center justify-center shrink-0">{checked && <Icon name="check" size="sm" />}</span>}
      </div>
    );
  };

  if (freeEntry && !single)
    return (
      <FreeEntryField
        value={value}
        onChange={onChange}
        options={options}
        label={label}
        placeholder={placeholder}
        validate={validate}
        empty={empty}
        disabled={disabled}
        id={id}
        className={className}
      />
    );

  const selectedOpt = single && current !== undefined ? all.find((o) => o.value === current) ?? { value: current, label: current } : undefined;
  const hasValue = single && value.length > 0;
  const singleText = selectedOpt?.label ?? placeholder ?? t.select;

  return (
    <div data-semi="MultiCombobox"
      ref={rootRef}
      role="group"
      aria-label={field ? undefined : label}
      aria-labelledby={field ? field.labelId : undefined}
      className={cn(single ? "relative block w-full min-w-0" : "flex flex-wrap items-center gap-2 min-w-0", className)}
    >
      {single && (
        <>
          <button
            ref={triggerRef}
            id={id ?? field?.id ?? btnId}
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popId : undefined}
            aria-label={!field && label ? `${label}: ${singleText}` : undefined}
            aria-describedby={field?.describedBy}
            aria-invalid={field?.invalid || undefined}
            onClick={() => (open ? close(false) : openPicker())}
            onKeyDown={(e) => {
              if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                e.preventDefault();
                openPicker();
              }
            }}
            className={cn(SINGLE_TRIGGER, clearable && hasValue && "pr-16")}
          >
            {selectedOpt?.icon}
            <span className={cn("flex-1 min-w-0 truncate semi-marks", !selectedOpt && "text-muted")}>{singleText}</span>
            <Icon name="chevronDown" size="sm" className={cn("text-muted shrink-0 [transition:transform_var(--motion-hover)] motion-reduce:transition-none", open && "rotate-180")} />
          </button>
          {clearable && hasValue && !disabled && (
            <span className="absolute right-9 top-1/2 -translate-y-1/2 flex">
              <button
                type="button"
                onClick={() => {
                  onChange([]);
                  triggerRef.current?.focus();
                }}
                aria-label={label ? `${t.clearSelection} ${label.toLocaleLowerCase("vi")}` : t.clearSelection}
                title={t.clearSelection}
                className={cn("relative w-6 h-6 rounded-full inline-flex items-center justify-center text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover motion-safe:active:scale-(--motion-press-icon) outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus shrink-0 cursor-pointer", HIT_AREA)}
              >
                <Icon name="close" size="xs" />
              </button>
            </span>
          )}
        </>
      )}
      {!single && chosen.map((o) => (
        <span
          key={o.value}
          className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-raised border border-field-line text-ui text-strong max-w-full"
        >
          {o.icon}
          <span className="truncate semi-marks">{o.label}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => toggle(o.value)}
            aria-label={t.removeChoice(o.label)}
            title={t.removeChoice(o.label)}
            className={cn("relative w-6 h-6 rounded-full inline-flex items-center justify-center text-muted hover:text-strong hover:bg-item-hover active:bg-item-hover transition-hover motion-safe:active:scale-(--motion-press-icon) outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed", HIT_AREA)}
          >
            <Icon name="close" size="xs" />
          </button>
        </span>
      ))}
      {!single && <Button
        ref={triggerRef}
        id={id ?? field?.id ?? btnId}
        size="sm"
        variant="subtle"
        icon="plus"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-label={!field && label ? `${addText} ${label.toLocaleLowerCase("vi")}` : undefined}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        onClick={() => (open ? close(false) : openPicker())}
      >
        {addText}
      </Button>}

      {open &&
        pos &&
        createPortal(
          <div
            {...FLOATING_LAYER} data-control-size="regular"
            ref={popRef}
            id={popId}
            role="dialog"
            aria-label={fieldName}
            onBlur={(e) => {
              const next = e.relatedTarget as Node | null;
              if (next && !popRef.current?.contains(next) && !triggerRef.current?.contains(next)) close(false);
            }}
            style={{
              left: pos.left,
              top: pos.top,
              bottom: pos.bottom,
              translate: phone?.translate,
              width: pos.minWidth,
              // a phone's list keeps to its room: taller would cover the field
              maxHeight: phone ? pos.maxHeight : Math.max(pos.maxHeight, 220),
            }}
            className="fixed z-popover bg-panel border border-line rounded-card shadow-overlay p-1 max-sm:p-2 flex flex-col gap-1 max-sm:gap-2"
          >
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-expanded={true}
              aria-autocomplete="list"
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? optionId(active) : undefined}
              aria-label={searchLabel}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(-1);
              }}
              onKeyDown={onSearchKeyDown}
              placeholder={searchPlaceholder ?? t.search}
              className={FIELD_INPUT}
            />
            <div
              ref={scrollFade}
              id={listId}
              role="listbox"
              aria-multiselectable={single ? undefined : true}
              aria-label={fieldName}
              className="max-h-60 overflow-y-auto overscroll-contain flex flex-col gap-0.5"
            >
              {shown.length === 0 ? (
                <div role="status" className="px-2.5 py-2 text-ui text-muted">
                  {empty ?? t.noResults}
                </div>
              ) : (
                groups.map((g, gi) =>
                  g.name ? (
                    <div key={`${g.name}-${gi}`} role="group" aria-labelledby={`${listId}-g-${gi}`} className="flex flex-col gap-0.5">
                      <div id={`${listId}-g-${gi}`} role="presentation" className="px-2.5 pt-2 pb-1 text-chrome font-medium text-muted truncate">
                        {g.name}
                      </div>
                      {g.items.map(({ opt, index }) => renderOption(opt, index))}
                    </div>
                  ) : (
                    <React.Fragment key={`ungrouped-${gi}`}>{g.items.map(({ opt, index }) => renderOption(opt, index))}</React.Fragment>
                  ),
                )
              )}
            </div>
            {!single && <div className="text-chrome text-muted px-2 pt-1.5 border-t border-divider tabular-nums">{t.selectedCount(value.length)}</div>}
          </div>,
          document.body,
        )}
    </div>
  );
}

const SPLIT = /[,;\n\r\t]+/;

// `freeEntry`: chips + inline input inside one field box; suggestions from `options` in a portaled listbox.
function FreeEntryField({
  value,
  onChange,
  options,
  label,
  placeholder,
  validate,
  disabled,
  id,
  className,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  options: MultiComboboxOption[];
  label?: string;
  placeholder?: string;
  validate?: (value: string) => boolean;
  empty?: React.ReactNode;
  disabled: boolean;
  id?: string;
  className?: string;
}) {
  const t = useSemiLocale();
  const field = useField();
  const auto = useId();
  const listId = `${auto}-list`;
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  // the latest value, so several adds in one event (a paste, then blur) never drop each other
  const valueRef = useRef(value);
  valueRef.current = value;

  const labels = useMemo(() => new Map(options.map((o) => [o.value, o.label])), [options]);
  const needle = normalizeSearch(q.trim());
  const taken = useMemo(() => new Set(value.map((v) => v.toLocaleLowerCase())), [value]);
  const shown = useMemo(
    () =>
      !needle
        ? []
        : options
            .filter((o) => !o.disabled && !taken.has(o.value.toLocaleLowerCase()))
            .filter(
              (o) =>
                normalizeSearch(o.label).includes(needle) ||
                normalizeSearch(o.value).includes(needle) ||
                (o.hint ? normalizeSearch(o.hint).includes(needle) : false),
            )
            .slice(0, 50),
    [options, needle, taken],
  );
  const open = focused && shown.length > 0;
  const anchored = useAnchoredPosition(boxRef, open, { minWidth: 0, gap: 6 });
  const phone = usePhonePosition(boxRef, open, { minWidth: 0, gap: 6, reveal: true });
  const pos = phone ?? anchored;

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const add = (parts: string[]) => {
    const next = [...valueRef.current];
    const seen = new Set(next.map((v) => v.toLocaleLowerCase()));
    for (const raw of parts) {
      const v = raw.trim();
      if (!v || seen.has(v.toLocaleLowerCase())) continue;
      seen.add(v.toLocaleLowerCase());
      next.push(v);
    }
    if (next.length !== valueRef.current.length) {
      valueRef.current = next;
      onChange(next);
    }
  };
  const commit = () => {
    if (q.trim()) add([q]);
    setQ("");
    setActive(-1);
  };
  const remove = (v: string) => {
    const next = valueRef.current.filter((x) => x !== v);
    valueRef.current = next;
    onChange(next);
  };
  const invalid = (v: string) => (validate ? !validate(v) : false);
  const anyInvalid = value.some(invalid);
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Ignore keys while an IME (Vietnamese Telex / VNI) is composing, including Safari's trailing keyCode 229 Enter.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const n = shown.length;
      setActive(active < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (active + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
    } else if (e.key === "Enter") {
      if (open && active >= 0 && shown[active]) {
        e.preventDefault();
        add([shown[active].value]);
        setQ("");
        setActive(-1);
      } else if (q.trim()) {
        e.preventDefault();
        commit();
      }
    } else if ((e.key === "," || e.key === ";") && q.trim()) {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && q === "" && valueRef.current.length > 0) {
      e.preventDefault();
      remove(valueRef.current[valueRef.current.length - 1]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setActive(-1);
      setFocused(false);
    }
  };

  return (
    <div
      data-semi="MultiCombobox"
      ref={boxRef}
      role="group"
      aria-label={field ? undefined : label}
      aria-labelledby={field ? field.labelId : undefined}
      onMouseDown={(e) => {
        // a press on the field's empty room focuses the input (chips' buttons keep their own focus)
        if (e.target === e.currentTarget && !disabled) {
          e.preventDefault();
          inputRef.current?.focus();
        }
      }}
      className={cn(
        "w-full min-w-0 min-h-field pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) flex flex-wrap items-center gap-1 px-1 py-0.5 bg-field border border-field-line rounded-control transition-hover cursor-text focus-within:border-field-line-focus focus-within:bg-field-focus focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus",
        (anyInvalid || field?.invalid) && "border-danger-fg focus-within:border-danger-fg",
        disabled && "opacity-40 cursor-not-allowed",
        className,
      )}
    >
      {value.map((v) => {
        const bad = invalid(v);
        const text = labels.get(v) ?? v;
        return (
          <span
            key={v}
            data-invalid={bad || undefined}
            className={cn(
              "inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full border text-ui max-w-full",
              bad ? "bg-danger-bg border-danger-border text-danger-fg" : "bg-raised border-field-line text-strong",
            )}
          >
            {bad && <Icon name="alert" size="xs" className="shrink-0" />}
            <span className="truncate semi-marks" title={text !== v ? v : undefined}>
              {text}
              {bad && <span className="sr-only">{`, ${t.invalidEntry}`}</span>}
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                remove(v);
                inputRef.current?.focus();
              }}
              aria-label={t.removeChoice(text)}
              title={t.removeChoice(text)}
              className={cn("relative w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-item-hover active:bg-item-hover transition-hover motion-safe:active:scale-(--motion-press-icon) outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed", bad ? "text-danger-fg" : "text-muted hover:text-strong", HIT_AREA)}
            >
              <Icon name="close" size="xs" />
            </button>
          </span>
        );
      })}
      <input
        ref={inputRef}
        id={id ?? field?.id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-label={field ? undefined : label}
        aria-describedby={field?.describedBy}
        aria-invalid={anyInvalid || field?.invalid || undefined}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        disabled={disabled}
        value={q}
        placeholder={value.length === 0 ? placeholder : undefined}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && listRef.current?.contains(next)) return;
          setFocused(false);
          commit();
        }}
        onChange={(e) => {
          const text = e.target.value;
          // a separator typed on a keyboard that sends no key (Android IMEs send keyCode 229) still adds the value
          if (!(e.nativeEvent as InputEvent).isComposing && SPLIT.test(text)) {
            const parts = text.split(SPLIT);
            add(parts.slice(0, -1));
            setQ(parts[parts.length - 1].trimStart());
          } else setQ(text);
          setFocused(true);
          setActive(-1);
        }}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          let parts = text.split(SPLIT).map((x) => x.trim()).filter(Boolean);
          if (validate) {
            const words = parts.flatMap((x) => x.split(/\s+/));
            if (words.length > parts.length && words.every(validate)) parts = words;
          }
          if (parts.length < 2 && !SPLIT.test(text)) return; // one plain value: let it land in the input
          e.preventDefault();
          add(q.trim() ? [q, ...parts] : parts);
          setQ("");
        }}
        onKeyDown={onKeyDown}
        className="flex-1 min-w-24 h-7 px-1.5 bg-transparent border-0 outline-none text-ui max-sm:text-input semi-touch:text-input text-strong placeholder:text-muted disabled:cursor-not-allowed"
      />
      {open &&
        pos &&
        createPortal(
          <div
            {...FLOATING_LAYER} data-control-size="regular"
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label ?? t.select}
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, translate: phone?.translate, width: pos.minWidth, maxHeight: Math.min(256, pos.maxHeight) }}
            className="fixed overflow-y-auto overscroll-contain bg-panel border border-line rounded-card shadow-overlay z-popover p-1 flex flex-col gap-0.5"
          >
            {shown.map((o, i) => (
              <div
                key={o.value}
                id={optionId(i)}
                data-idx={i}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  add([o.value]);
                  setQ("");
                  setActive(-1);
                  inputRef.current?.focus();
                }}
                onPointerEnter={() => setActive(i)}
                className={cn(
                  "w-full min-h-control semi-touch:min-h-(--semi-touch-target) px-2 max-sm:px-3 py-[calc((--spacing(8)-1lh)/2)] max-sm:py-1.5 rounded-control text-ui transition-hover cursor-pointer select-none",
                  i === active ? "bg-item-hover text-strong" : "text-body hover:bg-item-hover active:bg-item-hover hover:text-strong",
                )}
              >
                <span className="flex items-center gap-1.5 break-words semi-marks">
                  {o.icon}
                  {o.label}
                </span>
                {(o.hint ?? (o.label !== o.value ? o.value : undefined)) && (
                  <span className="block text-chrome text-muted break-words">{o.hint ?? o.value}</span>
                )}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
