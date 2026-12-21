"use client";

// A colour the user owns as data (a label colour, the text colour of a template field, a filament or LED colour): a
// swatch and its hex in one field, and a themed popover with the app's preset swatches, Hue / Saturation / Lightness
// sliders and the hex (#256). The browser's <input type="color"> popup is white and ignores the theme. The picker has
// no gradient area (flat UI, C-022): the sliders reuse Slider's keyboard, touch and a11y work. The user's colour is the
// only literal colour, set as the CSS custom property --semi-swatch: the app writes no style and needs no lint skip.
import React, { useEffect, useId, useRef, useState } from "react";
import { useField } from "./Field";
import { Icon } from "./Icon";
import { Popover } from "./Popover";
import { Slider } from "./Slider";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { ensureFocusModality } from "./a11y";
import { hexToHsl, hslToHex, normalizeHex, type Hsl } from "./colorValue";
import { FIELD_INPUT } from "../styles/surfaces";
import { FOCUS_RING, HIT_AREA, cn } from "../styles/utils";

const INVALID = "aria-invalid:border-danger-fg aria-invalid:focus:border-danger-fg";
/** The user's colour as a fill: `--semi-swatch` is set on the element; the control-line border keeps white on a light
 * field and black on a dark one visible (≥ 3:1, WCAG 1.4.11). */
const SWATCH = "bg-(--semi-swatch) border border-control-line";
const swatchVar = (hex: string | null) => (hex ? ({ "--semi-swatch": hex } as React.CSSProperties) : undefined);

const SIX_DIGITS = /^#?[0-9a-f]{6}$/i;

/**
 * Hex text of a colour: shows what is typed while it has focus, the value otherwise. A 6-digit colour is reported as it
 * is typed; a `#rgb` one only on blur or Enter (while typing it is the start of a 6-digit one: "#1d4" of "#1d4ed8").
 */
function HexField({
  value,
  onChange,
  invalid,
  className,
  ...rest
}: {
  value: string;
  onChange: (hex: string) => void;
  invalid?: boolean;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "className">) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? normalizeHex(value) ?? value;
  const bad = draft !== null && normalizeHex(draft) === null;
  const current = normalizeHex(value);
  const commit = () => {
    const hex = draft === null ? null : normalizeHex(draft);
    if (hex && hex !== current) onChange(hex);
    setDraft(null);
  };
  return (
    <input
      type="text"
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      {...rest}
      value={shown}
      aria-invalid={invalid || bad || undefined}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const hex = SIX_DIGITS.test(text.trim()) ? normalizeHex(text) : null;
        if (hex && hex !== current) onChange(hex);
      }}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e);
        if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
        commit();
      }}
      onBlur={(e) => {
        commit(); // a #rgb colour counts now; invalid text goes back to the last valid colour
        rest.onBlur?.(e);
      }}
      className={cn(FIELD_INPUT, INVALID, "tabular-nums", className)}
    />
  );
}

/** The app's preset colours: a radio group (arrow keys move and pick, Home / End), the chosen one marked with a check.
 * An entry that is not a hex colour is left out (with a warning in development). */
function SwatchRow({ swatches, value, onChange, label }: { swatches: string[]; value: string | null; onChange: (hex: string) => void; label: string }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const list = swatches.map((s) => normalizeHex(s)).filter((s): s is string => s !== null);
  const dropped = swatches.filter((s) => normalizeHex(s) === null).join(", ");
  useEffect(() => {
    if (dropped && typeof process !== "undefined" && process.env.NODE_ENV !== "production")
      console.warn(`@semi/ui ColorInput: swatches ${dropped} are not #rgb / #rrggbb colours and are left out.`);
  }, [dropped]);
  const current = value ? list.indexOf(value) : -1;
  const pick = (i: number) => {
    onChange(list[i]);
    refs.current[i]?.focus();
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = list.length - 1;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to > last ? 0 : to < 0 ? last : to);
  };
  return (
    // 28px swatches: 16px apart with a coarse pointer, so their 44px tap areas (HIT_AREA) never overlap
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2 max-sm:any-pointer-coarse:gap-4 semi-touch:gap-4">
      {list.map((hex, i) => {
        const on = i === current;
        return (
          <button
            key={`${hex}-${i}`}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={hex}
            title={hex}
            tabIndex={i === (current >= 0 ? current : 0) ? 0 : -1}
            onClick={() => pick(i)}
            onKeyDown={(e) => onKey(e, i)}
            style={swatchVar(hex)}
            className={cn("relative grid place-items-center size-7 rounded-chip", SWATCH, HIT_AREA, FOCUS_RING)}
          >
            {on && (
              <span className="grid place-items-center size-4 rounded-full bg-panel text-strong">
                <Icon name="check" size="xs" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };

/**
 * A colour field: a swatch button that opens the picker, then the hex (`#rgb` / `#rrggbb`, with or without `#`; `#rrggbb`
 * counts as typed, `#rgb` on blur or Enter).
 * `onChange` always gets lower-case `#rrggbb`. Invalid text marks the field `aria-invalid` and goes back to the last
 * valid colour on blur. Inside a `Field` it takes the field's id, label, hint / error and `aria-invalid`.
 */
export function ColorInput({
  value,
  onChange,
  swatches,
  disabled = false,
  id,
  "aria-label": ariaLabel,
  className,
}: {
  /** The colour, `#rrggbb` (`#rgb` and no `#` are read too). */
  value: string;
  /** Called with a lower-case `#rrggbb` (typed, picked from a swatch, the sliders or the screen). */
  onChange: (value: string) => void;
  /** The app's preset colours, `#rgb` / `#rrggbb` (data: keep them in one file with a `literal-colour-value` skip, reason
   * "data colours"). An entry that is not a hex colour is left out, with a console warning in development. */
  swatches?: string[];
  disabled?: boolean;
  /** Id of the hex field (a `Field` gives one). */
  id?: string;
  /** Name of the hex field when there is no `Field` label. */
  "aria-label"?: string;
  className?: string;
}) {
  ensureFocusModality();
  const t = useSemiLocale();
  const field = useField();
  const own = useId();
  const hex = normalizeHex(value);
  const [open, setOpen] = useState(false);
  // HSL kept while it still gives the value: a grey keeps its hue, so moving Saturation up again restores it
  const [hsl, setHsl] = useState<Hsl | null>(() => hexToHsl(value));
  const shownHsl = hsl && hex && hslToHex(hsl) === hex ? hsl : (hexToHsl(value) ?? { h: 0, s: 0, l: 0 });
  const [dropper, setDropper] = useState<EyeDropperApi | null>(null);
  useEffect(() => {
    const api = (window as unknown as { EyeDropper?: EyeDropperApi }).EyeDropper;
    if (api) setDropper(() => api);
  }, []);

  const emit = (next: string) => {
    if (next !== hex) onChange(next);
  };
  const setChannel = (key: keyof Hsl, v: number) => {
    const next = { ...shownHsl, [key]: v };
    setHsl(next);
    emit(hslToHex(next));
  };
  const fromScreen = () => {
    if (!dropper) return;
    new dropper()
      .open()
      .then((r) => {
        const picked = normalizeHex(r.sRGBHex);
        if (picked) emit(picked);
      })
      .catch((e: unknown) => {
        // AbortError: the person pressed Escape; anything else (no permission, not a user gesture) is worth knowing
        if ((e as { name?: string } | null)?.name !== "AbortError") console.warn("@semi/ui ColorInput: the EyeDropper failed", e);
      });
  };
  const inputId = id ?? field?.id ?? `color-${own}`;

  return (
    <div data-semi="ColorInput" className={cn("relative", className)}>
      <Popover
        label={t.colourPicker}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-label={t.pickColour(hex ?? value)}
            style={swatchVar(hex)}
            className={cn("absolute left-2.5 top-1/2 -translate-y-1/2 size-6 rounded-chip motion-safe:active:scale-(--motion-press-icon) transition-hover disabled:opacity-40 disabled:cursor-not-allowed", SWATCH, HIT_AREA, FOCUS_RING)}
          />
        }
      >
        <div className="w-64 max-w-full space-y-4">
          <div className="flex items-center gap-2">
            <span aria-hidden style={swatchVar(hex)} className={cn("shrink-0 size-9 rounded-control", SWATCH)} />
            <HexField value={value} onChange={emit} aria-label={t.colourHex} className="min-w-0" />
            {dropper && <Button variant="ghost" iconOnly icon="pipette" aria-label={t.eyeDropper} onClick={fromScreen} />}
          </div>
          {swatches && swatches.length > 0 && <SwatchRow swatches={swatches} value={hex} onChange={emit} label={t.colourSwatches} />}
          <Slider label={t.hue} min={0} max={359} value={Math.round(shownHsl.h) % 360} onChange={(v) => setChannel("h", v)} showValue format={(v) => `${v}°`} />
          <Slider label={t.saturation} value={Math.round(shownHsl.s)} onChange={(v) => setChannel("s", v)} showValue format={(v) => `${v}%`} />
          <Slider label={t.lightness} value={Math.round(shownHsl.l)} onChange={(v) => setChannel("l", v)} showValue format={(v) => `${v}%`} />
        </div>
      </Popover>
      <HexField
        id={inputId}
        value={value}
        onChange={emit}
        disabled={disabled}
        invalid={field?.invalid}
        aria-label={field ? undefined : ariaLabel}
        aria-describedby={field?.describedBy}
        required={field?.required}
        className="pl-11"
      />
    </div>
  );
}
