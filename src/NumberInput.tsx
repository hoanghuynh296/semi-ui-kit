"use client";

// Drop-in <input> for numbers: on touch screens (phone / iPad: `pointer: coarse`) it opens the app's
// NumPadPopup instead of the system keyboard; elsewhere it is a plain input. The value typed on the pad is
// written to the element and an `input` event is dispatched, so the caller's onChange (controlled) or the
// DOM value (uncontrolled, defaultValue) and onBlur work unchanged.
import React, { useRef, useState } from "react";
import { NumPadPopup } from "./NumPadPopup";
import { useTouchDevice } from "./touch";
import { useField } from "./Field";
import { kindAttrs } from "./fieldKinds";
import { useSemiLocale } from "./locale";
import { ensureFocusModality } from "./a11y";
import { FIELD_INPUT } from "../styles/surfaces";
import { cn } from "../styles/utils";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "inputMode"> & {
  ref?: React.Ref<HTMLInputElement>;
  /** Title shown on the numpad (defaults to aria-label / placeholder). */
  numpadLabel?: string;
  /** Unit shown next to the value on the numpad. */
  unit?: string;
  /** Whole numbers only (no decimal key). */
  integer?: boolean;
};

const setNativeValue = (el: HTMLInputElement, v: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

export function NumberInput({ ref, numpadLabel, unit, integer, onClick, readOnly, disabled, type = "number", className, ...rest }: Props) {
  ensureFocusModality();
  const coarse = useTouchDevice();
  const t = useSemiLocale();
  const field = useField();
  const own = useRef<HTMLInputElement | null>(null);
  const [pad, setPad] = useState<string | null>(null);
  const usePad = coarse && !readOnly && !disabled;

  const setRefs = (el: HTMLInputElement | null) => {
    own.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as React.RefObject<HTMLInputElement | null>).current = el;
  };

  return (
    <>
      <input data-semi="NumberInput"
        id={field?.id}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        required={field?.required}
        autoComplete={kindAttrs(field?.kind).autoComplete}
        enterKeyHint={kindAttrs(field?.kind).enterKeyHint}
        {...rest}
        className={cn(FIELD_INPUT, "aria-invalid:border-danger-fg aria-invalid:focus:border-danger-fg", className)}
        ref={setRefs}
        type={usePad ? "text" : type}
        inputMode={usePad ? "none" : integer ? "numeric" : "decimal"}
        readOnly={readOnly || usePad}
        disabled={disabled}
        onClick={(e) => {
          if (usePad) setPad(e.currentTarget.value);
          onClick?.(e);
        }}
      />
      {pad !== null && (
        <NumPadPopup
          label={numpadLabel || rest["aria-label"] || rest.placeholder || t.enterNumber}
          unit={unit}
          initial={pad}
          integer={integer}
          onClose={() => setPad(null)}
          onCommit={(v) => {
            const el = own.current;
            if (!el) return;
            setNativeValue(el, v);
            el.focus();
            el.blur(); // callers that apply on blur (e.g. transform panels)
          }}
        />
      )}
    </>
  );
}
