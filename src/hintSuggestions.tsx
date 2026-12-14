"use client";

// Internal: the "@" / "/" suggestion list of a text area, shared by HintTextarea and ChatComposer. The list is portaled
// with the Popover engine; `value` (or `insert`) replaces the trigger word. IME-safe (Vietnamese Telex).
import React, { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { HintToken, HintTrigger } from "./HintTextarea";
import { Icon } from "./Icon";
import { FLOATING_LAYER } from "./a11y";
import { useAnchoredPosition } from "./floating";
import { useSemiLocale } from "./locale";
import { usePhonePosition } from "./phonePosition";
import { scrollFade } from "./scrollFade";
import { cn } from "../styles/utils";

const MAX_SHOWN = 6;
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function useHintSuggestions({
  value,
  onChange,
  triggers,
  textareaRef,
  anchorRef,
  disabled = false,
  preferAbove = false,
}: {
  value: string;
  onChange: (value: string) => void;
  triggers: HintTrigger[];
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** The box the list stands beside (never over). */
  anchorRef: React.RefObject<HTMLElement | null>;
  disabled?: boolean;
  /** A field at the bottom of the screen: the list opens above it. */
  preferAbove?: boolean;
}) {
  const t = useSemiLocale();
  const auto = useId();
  const listId = `${auto}-list`;
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);

  const chars = triggers.map((tr) => escape(tr.char)).join("");
  const word = useMemo(() => {
    if (!chars) return null;
    const before = value.slice(0, caret ?? value.length);
    const m = new RegExp(`(^|\\s)([${chars}])(\\S*)$`).exec(before);
    return m ? { char: m[2], q: fold(m[3]), start: before.length - m[3].length - 1, end: before.length } : null;
  }, [value, caret, chars]);
  const trigger = word ? triggers.find((tr) => tr.char === word.char) : undefined;
  const matches = useMemo(
    () => (trigger && word ? trigger.items.filter((it) => fold(it.label).includes(word.q) || fold(it.value).includes(word.q)).slice(0, MAX_SHOWN) : []),
    [trigger, word],
  );
  const open = focused && !dismissed && !disabled && matches.length > 0;
  const current = Math.min(active, matches.length - 1);
  // Positioned with the Popover engine and portaled at z-popover: flips above when near the bottom, never clipped; on a
  // phone it keeps to what the keyboard leaves visible.
  const anchored = useAnchoredPosition(anchorRef, open, { minWidth: 280, gap: 6, preferAbove });
  const phone = usePhonePosition(anchorRef, open, { minWidth: 280, gap: 6, preferAbove });
  const pos = phone ?? anchored;

  const readCaret = (el: HTMLTextAreaElement) => setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : null);

  // after an insert: put the caret after the token in the same commit as the new value, before the next key
  const pendingCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = textareaRef.current;
    const posCaret = pendingCaret.current;
    if (!el || posCaret === null || el.value !== value) return;
    pendingCaret.current = null;
    el.focus();
    el.setSelectionRange(posCaret, posCaret);
  }, [value, textareaRef]);

  const insertToken = (tok: HintToken) => {
    if (!word) return;
    const after = value.slice(word.end);
    const replacement = tok.insert ?? tok.value;
    const text = `${replacement}${after.startsWith(" ") ? "" : " "}`;
    const next = value.slice(0, word.start) + text + after;
    const posCaret = word.start + text.length + (after.startsWith(" ") ? 1 : 0);
    pendingCaret.current = posCaret;
    onChange(next);
    setActive(0);
    setCaret(posCaret);
  };

  const optionId = (n: number) => `${auto}-opt-${n}`;

  return {
    /** Spread on the text area when it has triggers. ARIA in HTML lists no role for <textarea>, but a combobox is what
     *  screen readers follow for a suggestion list (aria-expanded, aria-activedescendant are not supported on a plain
     *  textbox); axe accepts it. */
    aria: {
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-haspopup": "listbox",
      "aria-expanded": open,
      "aria-controls": open ? listId : undefined,
      "aria-activedescendant": open ? optionId(current) : undefined,
    } as const,
    /** After the caller's onChange. */
    typed(el: HTMLTextAreaElement) {
      setDismissed(false);
      setActive(0);
      readCaret(el);
    },
    readCaret,
    setFocused,
    /** Calls `preventDefault` on the keys the open list takes. */
    onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
      // an input method is composing (Vietnamese Telex): Safari confirms it with an Enter whose isComposing is already
      // false, but keyCode 229
      if (!open || e.nativeEvent.isComposing || e.keyCode === 229) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((current + 1) % matches.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((current - 1 + matches.length) % matches.length);
      } else if ((e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) || (e.key === "Tab" && !e.shiftKey)) {
        e.preventDefault();
        insertToken(matches[current]);
      } else if (e.key === "Escape") {
        // close the list, not the dialog around it
        e.preventDefault();
        e.stopPropagation();
        setDismissed(true);
      }
    },
    /** The spoken count and the list itself. */
    list: (
      <>
        <div role="status" className="sr-only">
          {open ? t.hintSuggestions(matches.length) : ""}
        </div>
        {open &&
          pos &&
          createPortal(
            <div
              {...FLOATING_LAYER} data-control-size="regular"
              id={listId}
              role="listbox"
              aria-label={trigger!.hint}
              style={{
                left: pos.left,
                top: pos.top,
                bottom: pos.bottom,
                translate: phone?.translate,
                minWidth: Math.min(pos.minWidth, 320),
                maxWidth: "min(24rem, calc(100vw - 16px))",
                maxHeight: pos.maxHeight,
              }}
              ref={scrollFade}
              className="fixed z-popover overflow-y-auto overscroll-contain bg-panel border border-line rounded-card shadow-overlay p-1"
            >
              {matches.map((m, n) => {
                const showVal = m.showValue ?? m.insert === undefined;
                return (
                  <div
                    key={`${m.value}\u0000${m.label}`}
                    id={optionId(n)}
                    role="option"
                    aria-selected={n === current}
                    // keep focus (and the caret) in the text area
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertToken(m)}
                    onMouseMove={() => setActive(n)}
                    className={cn("flex items-center gap-2.5 px-2 py-1.5 semi-touch:min-h-(--semi-touch-target) rounded-control cursor-pointer", n === current && "bg-item-selected")}
                  >
                    {m.icon && <Icon name={m.icon} size="md" className="text-muted shrink-0" />}
                    <span className="flex-1 min-w-0">
                      <span className="block text-ui font-medium text-strong break-words">{m.label}</span>
                      {m.hint && <span className="block text-chrome text-muted break-words">{m.hint}</span>}
                    </span>
                    {showVal && <span className="max-w-28 truncate semi-marks text-chrome text-muted shrink-0">{m.value}</span>}
                  </div>
                );
              })}
            </div>,
            document.body,
          )}
      </>
    ),
  };
}
