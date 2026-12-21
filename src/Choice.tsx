"use client";

// Selection controls: Checkbox, Switch, RadioGroup. Real <input>/<button role="switch"> semantics, the label is part
// of the hit area, keyboard focus shows a ring, colours come from tokens (accent when on, field / line when off).
import React, { useEffect, useId, useRef } from "react";
import { Icon } from "./Icon";
import { useField } from "./Field";
import { fieldMessage } from "./fieldMessage";
import { cn, FOCUS_RING, HIT_AREA } from "../styles/utils";

const LABEL = "text-ui text-body";
const DESC = "text-ui text-muted";
/** A labelled row on a touch phone (`pointer-coarse` + `max-sm`): 12px above and below, so the row, every pixel of which
 *  toggles the control, is at least 44px tall and a list of rows never shares a tap point (#187). */
const ROW_HIT = "transition-hover active:opacity-70 pointer-coarse:max-sm:py-3 pointer-coarse:max-sm:min-w-11 semi-touch:py-3 semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target)";
/** A box without a label inside a text size, on touch or under 64rem (`semi-touch:`, a mouse there too) (#294): 4px around
 *  it, so it takes 24 × 24px of the layout (WCAG 2.5.8) and a row with 10px above and below (`py-2.5`) is 44px apart from
 *  the next even at the dense line height: the 44px areas (HIT_AREA) of a list of select boxes then never overlap, so a tap
 *  near an edge never lands on the neighbour. A `py-2` row stays under 44px apart (known trade-off). */
const BOX_ROOM = "semi-touch:m-1";

/** Dev-only console warning for a control screen readers cannot name (no label, aria-label or aria-labelledby). */
function useNameWarning(component: string, named: boolean) {
  useEffect(() => {
    if (!named && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn(`@semi/ui ${component}: no label, aria-label or aria-labelledby, so screen readers announce it without a name.`);
  }, [component, named]);
}

/** A checkbox, alone (a row's select box, with `aria-label`) or with a label and description; `indeterminate` for select-all. */
export function Checkbox({
  checked,
  onChange,
  label,
  description,
  indeterminate = false,
  disabled = false,
  id: idProp,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Visible label; it names the checkbox and is part of the hit area. */
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Mixed state ("some selected") for a select-all box. */
  indeterminate?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** Name for screen readers when there is no visible `label` (a row's select box: "Chọn đơn #1024"). `label` wins. */
  "aria-label"?: string;
  /** Id of the element that names the checkbox when its text is elsewhere (a table cell, a card title). `label` wins. */
  "aria-labelledby"?: string;
}) {
  const auto = useId();
  const id = idProp ?? auto;
  const ref = useRef<HTMLInputElement>(null);
  useNameWarning("Checkbox", Boolean(label || ariaLabel || ariaLabelledby));
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  const on = checked || indeterminate;
  return (
    <label data-semi="Checkbox" htmlFor={id} className={cn("inline-flex items-start gap-2.5 cursor-pointer select-none", Boolean(label || description) && ROW_HIT, disabled && "opacity-40 cursor-not-allowed", className)}>
      <span className={cn("relative mt-0.5 w-4 h-4 shrink-0", HIT_AREA, !(label || description) && BOX_ROOM)}>
        <input
          ref={ref}
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={label ? undefined : ariaLabel}
          aria-labelledby={label ? undefined : ariaLabelledby}
          aria-describedby={description ? `${id}-desc` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className={cn(
            "peer relative appearance-none w-4 h-4 rounded-chip border transition-hover motion-safe:active:scale-(--motion-press-icon) cursor-pointer disabled:cursor-not-allowed",
            on ? "bg-inverted border-transparent" : "bg-field border-control-line hover:border-control-line-hover",
            FOCUS_RING,
          )}
        />
        <Icon
          name={indeterminate ? "minus" : "check"}
          size="xs"
          className={cn("absolute inset-0 m-auto text-on-inverted pointer-events-none transition-opacity", on ? "opacity-100" : "opacity-0")}
        />
      </span>
      {(label || description) && (
        <span className="flex flex-col gap-0.5 min-w-0">
          {label && <span className={LABEL}>{label}</span>}
          {description && (
            <span id={`${id}-desc`} className={DESC}>
              {description}
            </span>
          )}
        </span>
      )}
    </label>
  );
}

/** An on / off setting that applies at once; with a label the whole row toggles it. */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = "md",
  id: idProp,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Visible label; it names the switch. With a label (or description) the whole row is one `<label>`: a tap anywhere
   *  on it toggles, and on a touch phone the row is at least 44px tall. */
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  /** Visible size only: on touch screens both sizes get a 44 × 44 px hit area. */
  size?: "sm" | "md";
  id?: string;
  className?: string;
  /** Name for screen readers when the switch has no visible `label` ("Bật automation Nhắc bảo trì"). `label` wins. */
  "aria-label"?: string;
  /** Id of the element that names the switch when its text is elsewhere (a card header). `label` wins. */
  "aria-labelledby"?: string;
}) {
  const auto = useId();
  const id = idProp ?? auto;
  useNameWarning("Switch", Boolean(label || ariaLabel || ariaLabelledby));
  const track = size === "sm" ? "w-7 h-4" : "w-9 h-5";
  const knob = size === "sm" ? "w-3 h-3" : "w-4 h-4";
  const shift = size === "sm" ? "translate-x-3" : "translate-x-4";
  const sw = (
    <button data-semi="Switch"
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={label ? `${id}-label` : ariaLabelledby}
      aria-label={label ? undefined : ariaLabel}
      aria-describedby={description ? `${id}-desc` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative shrink-0 rounded-full border transition-hover motion-safe:active:scale-(--motion-press-icon) disabled:active:scale-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed p-px",
        track,
        HIT_AREA,
        checked ? "bg-inverted hover:bg-inverted-hover border-transparent" : "bg-track border-line hover:border-line-hover",
        FOCUS_RING,
        !label && !description && className,
      )}
    >
      <span className={cn("block rounded-full transition-transform", knob, checked ? `bg-on-inverted ${shift}` : "bg-muted translate-x-0")} />
    </button>
  );
  if (!label && !description) return sw;
  // the whole row is the label, so a tap anywhere on it (text, description, the space between) toggles the switch
  return (
    <label data-semi="Switch" htmlFor={id} className={cn("flex items-start justify-between gap-3 cursor-pointer select-none", ROW_HIT, disabled && "cursor-not-allowed", className)}>
      <span className="flex flex-col gap-0.5 min-w-0">
        {label && (
          <span id={`${id}-label`} className={LABEL}>
            {label}
          </span>
        )}
        {description && (
          <span id={`${id}-desc`} className={DESC}>
            {description}
          </span>
        )}
      </span>
      {sw}
    </label>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

/** One choice of a few visible options (a radiogroup), vertical or horizontal. Inside a `Field` it takes the Field's label
 *  (unless it has a name of its own), hint, error and `required`. */
export function RadioGroup<T extends string>({
  value,
  onChange,
  options,
  label,
  name: nameProp,
  direction = "vertical",
  hint,
  error,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
}: {
  value: T;
  onChange: (value: T) => void;
  options: RadioOption<T>[];
  /** Group label (announced for the whole group). */
  label?: React.ReactNode;
  name?: string;
  direction?: "vertical" | "horizontal";
  /** Without a `Field`: one short helper line under the options (hidden while an error shows). Inside a Field that shows
   *  a message, the Field's wins. */
  hint?: React.ReactNode;
  /** Without a `Field`: the error under the options; marks the group aria-invalid and is announced. Inside a Field that
   *  shows its own error, the Field's wins. */
  error?: React.ReactNode;
  className?: string;
  /** Accessible name for the radiogroup when no visible `label` is rendered. `label` wins. */
  "aria-label"?: string;
  /** Id of the element that names the radiogroup when no visible `label` is rendered. `label` wins. */
  "aria-labelledby"?: string;
  /** Id of a message the app renders itself; read together with the hint or error. */
  "aria-describedby"?: string;
}) {
  const auto = useId();
  const field = useField();
  const name = nameProp ?? `radio-${auto}`;
  // the surrounding Field's message wins, so nothing is shown or read twice
  const ownError = error && !field?.invalid ? error : undefined;
  const ownHint = hint && !ownError && !field?.describedBy ? hint : undefined;
  // not `${name}-…`: those are the options' ids (an option may be called "error")
  const errorId = ownError ? `radio-message-${auto}-error` : undefined;
  const hintId = ownHint ? `radio-message-${auto}-hint` : undefined;
  const ids = cn(ariaDescribedby, errorId, hintId, field?.describedBy).split(" ").filter(Boolean);
  return (
    <div data-semi="RadioGroup"
      role="radiogroup"
      aria-label={label ? undefined : ariaLabel}
      // The Field's id stays off the group (as before): its label cannot point at a group, and the Field may hold a text
      // control that has the id.
      aria-labelledby={label ? `${name}-label` : (ariaLabelledby ?? (ariaLabel ? undefined : field?.labelId))}
      aria-describedby={[...new Set(ids)].join(" ") || undefined}
      aria-invalid={Boolean(ownError || field?.invalid) || undefined}
      aria-required={field?.required || undefined}
      className={className}
    >
      {label && (
        <div id={`${name}-label`} className="text-ui font-medium text-muted mb-1.5">
          {label}
        </div>
      )}
      <div className={cn("flex gap-2.5", direction === "vertical" ? "flex-col" : "flex-wrap gap-x-5")}>
        {options.map((o) => {
          const id = `${name}-${o.value}`;
          const on = o.value === value;
          return (
            <label key={o.value} htmlFor={id} className={cn("inline-flex items-start gap-2.5 cursor-pointer select-none", ROW_HIT, o.disabled && "opacity-40 cursor-not-allowed")}>
              <input
                id={id}
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className={cn(
                  "appearance-none mt-0.5 w-4 h-4 shrink-0 rounded-full bg-field transition cursor-pointer disabled:cursor-not-allowed",
                  on ? "border-[5px] border-inverted" : "border border-control-line",
                  FOCUS_RING,
                )}
              />
              <span className="flex flex-col gap-0.5 min-w-0">
                <span className={LABEL}>{o.label}</span>
                {o.description && <span className={DESC}>{o.description}</span>}
              </span>
            </label>
          );
        })}
      </div>
      {fieldMessage({ error: ownError, errorId, hint: ownHint, hintId })}
    </div>
  );
}
