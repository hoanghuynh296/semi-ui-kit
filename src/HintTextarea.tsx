"use client";

// A text area that says what it can do (#94 L15, #148, docs/DESIGN_SYSTEM.md §9b): a hint row under the text
// ("Gõ @ để nhắc nhà cung cấp · Gõ / để chèn mẫu") and a suggestion list (src/hintSuggestions.tsx, shared with
// ChatComposer). `value` (or `insert`) replaces the trigger word: a token ("@s1") or plain text (a snippet). Optional
// reply-box auto-grow + top resize edge (md+). A reply or chat box with its send button is ChatComposer.
import React, { useId, useRef } from "react";
import { useField } from "./Field";
import { Icon, type IconName } from "./Icon";
import { ensureFocusModality } from "./a11y";
import { useHintSuggestions } from "./hintSuggestions";
import { useSemiLocale } from "./locale";
import { useReplyResize } from "./useReplyResize";
import { cn } from "../styles/utils";

export interface HintToken {
  /** Short key or handle ("@s1", "/bao-gia"), or the inserted text itself when `insert` is omitted. Replaces the trigger word. */
  value: string;
  /** Text inserted in place of the trigger word (defaults to `value`), followed by a space. Use for plain-text snippets or templates. */
  insert?: string;
  label: string;
  /** One muted line (a region, a subject). */
  hint?: string;
  icon?: IconName;
  /** Show `value` on the right of the suggestion row (defaults to `true` when `insert` is omitted, `false` when `insert` is set). */
  showValue?: boolean;
}

export interface HintTrigger {
  /** One character that opens the list at the start of a word: "@" for mentions, "/" for commands or templates. */
  char: string;
  /** What it does, after "Gõ @" ("để nhắc nhà cung cấp"). */
  hint: string;
  items: HintToken[];
}

export function HintTextarea({
  value,
  onChange,
  triggers,
  label,
  placeholder,
  rows,
  autoGrow = false,
  resizable = false,
  containerRef,
  disabled = false,
  id,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** One per trigger character, each with its suggestions. */
  triggers: HintTrigger[];
  /** Accessible name when there is no surrounding `Field` label. */
  label?: string;
  placeholder?: string;
  /** Visible row count (defaults to 3 when `autoGrow` / `resizable` is set, else 4). */
  rows?: number;
  /** Grow with typed text from `rows` (default 3) up to 50% of its container, then scroll inside. */
  autoGrow?: boolean;
  /** From `md`: adds a top resize edge (`role="separator"`, drag / ArrowUp / ArrowDown ±24px / double-click reset, up to 80% of container). Phones: auto-grow only. */
  resizable?: boolean;
  /** Optional bounding container for 50% / 80% height caps (auto-detected when omitted). */
  containerRef?: React.RefObject<HTMLElement | null>;
  disabled?: boolean;
  /** Set by the surrounding Field when omitted. */
  id?: string;
  className?: string;
}) {
  ensureFocusModality();
  const t = useSemiLocale();
  const field = useField();
  const auto = useId();
  const textareaId = id ?? field?.id ?? `${auto}-input`;
  const effectiveRows = rows ?? (autoGrow || resizable ? 3 : 4);
  const ref = useRef<HTMLTextAreaElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const { bounds, separatorHandlers } = useReplyResize({
    autoGrow,
    resizable,
    textareaRef: ref,
    wrapperRef: boxRef,
    containerRef,
    value,
    rows: effectiveRows,
    extraHeightRef: hintRef,
    disabled,
  });

  const hints = useHintSuggestions({ value, onChange, triggers, textareaRef: ref, anchorRef: boxRef, disabled });

  return (
    <div data-semi="HintTextarea" className={cn("relative min-w-0", className)}>
      {resizable && (
        <div
          role="separator"
          tabIndex={disabled ? -1 : 0}
          aria-orientation="horizontal"
          aria-controls={textareaId}
          aria-label={t.replyResize}
          aria-valuenow={bounds.now}
          aria-valuemin={bounds.min}
          aria-valuemax={bounds.max}
          {...separatorHandlers}
          className="group hidden md:flex items-center justify-center h-2.5 cursor-row-resize select-none touch-none rounded-chip outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span aria-hidden className="w-8 h-1 rounded-full bg-field-line group-hover:bg-field-line-focus transition-colors" />
        </div>
      )}
      <div
        ref={boxRef}
        data-field-frame=""
        className={cn(
          "rounded-control bg-field border border-field-line focus-within:border-field-line-focus focus-within:bg-field-focus has-[textarea:focus-visible]:outline-solid has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-focus transition-colors",
          field?.invalid && "border-danger-fg focus-within:border-danger-fg",
          disabled && "opacity-40",
        )}
      >
        <textarea
          ref={ref}
          id={textareaId}
          value={value}
          rows={effectiveRows}
          disabled={disabled}
          aria-label={field ? undefined : label}
          aria-describedby={[`${auto}-hint`, field?.describedBy].filter(Boolean).join(" ")}
          aria-invalid={field?.invalid || undefined}
          {...hints.aria}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value);
            hints.typed(e.target);
          }}
          onSelect={(e) => hints.readCaret(e.currentTarget)}
          onKeyDown={hints.onKeyDown}
          onFocus={() => hints.setFocused(true)}
          onBlur={() => hints.setFocused(false)}
          className="block w-full resize-none bg-transparent outline-none px-4 pt-3 text-ui max-sm:text-input semi-touch:text-input text-strong placeholder:text-muted disabled:cursor-not-allowed"
        />
        <p ref={hintRef} id={`${auto}-hint`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-2.5 pt-1 text-ui text-body">
          <Icon name="sparkles" size="md" className="icon-unset-3.5 shrink-0" />
          {triggers.map((tr) => (
            <span key={tr.char}>
              {t.hintType} <kbd className="px-1 rounded-chip bg-tint-hover text-strong font-sans">{tr.char}</kbd> {tr.hint}
            </span>
          ))}
        </p>
      </div>
      {hints.list}
    </div>
  );
}
