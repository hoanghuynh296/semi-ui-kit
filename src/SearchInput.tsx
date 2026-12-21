"use client";

// Collapsible search box: shows a search icon button by default;
// expands into the text field on click or when active (value is not empty).
import React, { useEffect, useRef, useState } from "react";
import { useSemiLocale } from "./locale";
import { Icon } from "./Icon";
import { useRefocus } from "./useRefocus";

/**
 * The toolbar search: an icon button that opens into a field. `value` is the text in the box. A search applied on Enter
 * keeps the applied query apart: pass `onSubmit`, `onClear` and `active` (the applied query is not empty), so the box
 * never folds away while a filter is on.
 */
export function SearchInput({
  value,
  onChange,
  placeholder,
  className = "w-40 sm:w-48",
  label,
  onSubmit,
  onClear,
  active = false,
  disabled = false,
}: {
  /** The text in the box (with search on Enter: the draft, not the applied query). */
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
  label?: string;
  /** Called on Enter with the text in the box (not while an input method is composing). A form around it is not submitted. */
  onSubmit?: (value: string) => void;
  /**
   * Called when the user clears the search: the clear button, or Escape on a box with text (and, with `active`, on an
   * empty one). Runs after `onChange("")`. Lets a search-on-Enter caller drop the applied query.
   */
  onClear?: () => void;
  /** A search is applied: an empty box stays open with its clear button. */
  active?: boolean;
  /** Lock the box, its clear button and the folded icon button, e.g. while the list reloads. A focused box gets the focus back on unlock. */
  disabled?: boolean;
}) {
  const t = useSemiLocale();
  const [isOpen, setIsOpen] = useState(() => Boolean(value));
  const expanded = isOpen || Boolean(value) || active;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep open whenever there is an active search query
  useEffect(() => {
    if (value) setIsOpen(true);
  }, [value]);

  const refocus = useRefocus(
    disabled,
    () => (document.activeElement === inputRef.current ? inputRef.current : null),
    () => inputRef.current,
  );

  // The applied search was dropped from outside (a "clear filters" button, Back) and no text is left: fold the box,
  // unless the user is in it (or gets back into it when it is unlocked). Without `active` nothing folds by itself.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active) wasActive.current = true;
    if (active || value || !wasActive.current || refocus.current) return;
    wasActive.current = false;
    if (!containerRef.current?.contains(document.activeElement)) setIsOpen(false);
  }, [active, value, disabled, refocus]);

  // Click outside: if empty (and no search is applied), collapse back to icon button
  useEffect(() => {
    if (!isOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (!value.trim() && !active) {
          setIsOpen(false);
        }
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [isOpen, value, active]);

  const handleOpen = () => {
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleClearOrClose = () => {
    onChange("");
    onClear?.();
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Keys of an input method (Vietnamese Telex / VNI), including Safari's trailing keyCode 229 Enter, belong to it.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault(); // clears / collapses the search, not a Modal around it
      if (value) onChange("");
      if (value || active) onClear?.();
      else setIsOpen(false);
    } else if (e.key === "Enter" && onSubmit && !e.defaultPrevented) {
      e.preventDefault(); // the search, not a form around it
      onSubmit(value);
    }
  };

  if (!expanded) {
    return (
      <button data-semi="SearchInput"
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        aria-label={label || placeholder}
        title={label || placeholder}
        className="semi-icon-btn w-control h-control pointer-coarse:max-sm:min-h-11 pointer-coarse:max-sm:min-w-11 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control bg-field border border-field-line hover:bg-item-hover active:bg-item-hover text-muted hover:text-strong flex items-center justify-center transition-hover outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:active:scale-(--motion-press-icon) shrink-0 disabled:opacity-40 disabled:pointer-events-none"
      >
        <Icon name="search" size="lg" className="icon-unset-3.5" />
      </button>
    );
  }

  return (
    <div data-semi="SearchInput"
      ref={containerRef}
      className={`relative flex items-center shrink-0 animate-tooltip-in ${className}`}
    >
      <Icon name="search" size="sm" className="text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsOpen(true)} // open by `active` alone: it does not fold under the user when `active` drops
        onKeyDown={handleKeyDown}
        disabled={disabled}
        enterKeyHint={onSubmit ? "search" : undefined}
        placeholder={placeholder}
        aria-label={label || placeholder}
        className="w-full bg-field border border-field-line rounded-control pl-[calc(--spacing(4.5)+var(--semi-icon-sm,--spacing(3.5)))] pr-7 semi-touch:pr-(--semi-touch-target) h-control pointer-coarse:max-sm:min-h-11 semi-touch:min-h-(--semi-touch-target) text-ui max-sm:text-input semi-touch:text-input text-strong placeholder:text-muted outline-none focus:border-field-line-focus focus:bg-field-focus focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus transition-hover [&::-webkit-search-cancel-button]:hidden disabled:opacity-40 disabled:cursor-not-allowed"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={handleClearOrClose}
        aria-label={value || active ? t.clearSearch : t.closeSearch}
        title={value || active ? t.clearSearch : t.closeSearch}
        className="w-6 h-6 semi-touch:size-(--semi-touch-target) semi-touch:right-0 rounded-chip flex motion-safe:active:scale-(--motion-press-icon) items-center justify-center text-muted hover:text-strong absolute right-1 top-1/2 -translate-y-1/2 transition-hover outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40 disabled:pointer-events-none"
      >
        <Icon name="close" size="sm" className="icon-unset-3" />
      </button>
    </div>
  );
}
