"use client";

import React, { useEffect, useRef, useState } from "react";
import { useBackdropClose, useDialog } from "./a11y";
import { useSemiLocale } from "./locale";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { MODAL_BTN_PRIMARY } from "../styles/buttons";
import { cn } from "../styles/utils";

/** True on devices with a touch screen (phones, tablets). Re-evaluated on change.
 * Not just `(pointer: coarse)`: an iPad with a Magic Keyboard / trackpad (typically landscape) reports a fine
 * primary pointer, and iPadOS "desktop website" mode looks like a Mac; both still have a touch screen
 * (`any-pointer: coarse`, `maxTouchPoints`). Macs report 0 touch points. */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const queries = ["(pointer: coarse)", "(any-pointer: coarse)"].map((q) => window.matchMedia(q));
    const update = () => setCoarse(queries.some((mq) => mq.matches) || (navigator.maxTouchPoints || 0) > 1);
    update();
    queries.forEach((mq) => mq.addEventListener("change", update));
    return () => queries.forEach((mq) => mq.removeEventListener("change", update));
  }, []);
  return coarse;
}

/** Tiny safe arithmetic evaluator: numbers, + - * / ( ) and unary minus. */
function evaluate(expr: string): number | null {
  const src = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
  if (!src || !/^[0-9+\-*/().]+$/.test(src)) return null;
  let i = 0;
  const peek = () => src[i];
  const parseExpr = (): number => {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = src[i++];
      const r = parseTerm();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  };
  const parseTerm = (): number => {
    let v = parseFactor();
    while (peek() === "*" || peek() === "/") {
      const op = src[i++];
      const r = parseFactor();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  const parseFactor = (): number => {
    if (peek() === "-") {
      i++;
      return -parseFactor();
    }
    if (peek() === "+") {
      i++;
      return parseFactor();
    }
    if (peek() === "(") {
      i++;
      const v = parseExpr();
      if (peek() !== ")") throw new Error("paren");
      i++;
      return v;
    }
    const m = /^\d*\.?\d+|^\d+\.?/.exec(src.slice(i));
    if (!m) throw new Error("num");
    i += m[0].length;
    return parseFloat(m[0]);
  };
  try {
    const v = parseExpr();
    if (i !== src.length || !Number.isFinite(v)) return null;
    return v;
  } catch {
    return null;
  }
}

function formatNumber(n: number, integer: boolean): string {
  if (integer) return String(Math.round(n));
  return String(parseFloat(n.toFixed(6)));
}

interface NumPadPopupProps {
  label: string;
  unit?: string;
  initial: string;
  /** whole numbers only */
  integer?: boolean;
  /** allow a trailing % (value like "15%") */
  allowPercent?: boolean;
  onCommit: (value: string) => void;
  onClose: () => void;
}

const OPS = ["÷", "×", "−", "+"];

/** A number pad in a sheet for typing a number on a touch screen, with ÷ × − + for a quick sum; `onCommit` gets the result. */
export function NumPadPopup({ label, unit, initial, integer, allowPercent, onCommit, onClose }: NumPadPopupProps) {
  const [text, setText] = useState(initial);
  const [fresh, setFresh] = useState(true); // next digit replaces the initial value
  const [error, setError] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const strings = useSemiLocale();
  const { titleId } = useDialog(panelRef, true, onClose);
  const backdrop = useBackdropClose(onClose);

  const press = (k: string) => {
    setError(false);
    if (/^[0-9]$/.test(k) || k === ".") {
      if (k === "." && integer) return;
      setText((t) => {
        const base = fresh ? "" : t;
        if (k === ".") {
          const lastNum = base.split(/[÷×−+()%]/).pop() ?? "";
          if (lastNum.includes(".")) return base;
          return base + (lastNum === "" ? "0." : ".");
        }
        if (base.endsWith("%")) return base;
        return base + k;
      });
      setFresh(false);
    } else if (OPS.includes(k)) {
      setText((t) => {
        if (t === "") return k === "−" ? "−" : t;
        if (t.endsWith("%")) return t;
        if (OPS.includes(t.slice(-1))) return t.slice(0, -1) + k;
        return t + k;
      });
      setFresh(false);
    } else if (k === "(" || k === ")") {
      setText((t) => (fresh ? "" : t) + k);
      setFresh(false);
    } else if (k === "%") {
      setText((t) => (/^−?\d*\.?\d+$/.test(t) ? t + "%" : t));
      setFresh(false);
    } else if (k === "±") {
      setText((t) => (t.startsWith("−") ? t.slice(1) : t === "" ? "−" : "−" + t));
      setFresh(false);
    } else if (k === "⌫") {
      setText((t) => t.slice(0, -1));
      setFresh(false);
    } else if (k === "C") {
      setText("");
      setFresh(false);
    }
  };

  const confirm = () => {
    const t = text.trim();
    if (t === "") {
      onCommit("");
      onClose();
      return;
    }
    if (allowPercent && /^−?\d*\.?\d+%$/.test(t)) {
      onCommit(t.replace("−", "-"));
      onClose();
      return;
    }
    const v = evaluate(t);
    if (v === null) {
      setError(true);
      return;
    }
    onCommit(formatNumber(v, !!integer));
    onClose();
  };

  const keyCls =
    // semi-lint-allow height-token: number keys are big touch keys (48 / 56), not toolbar controls
    "h-12 sm:h-14 semi-touch:min-h-(--semi-touch-target) rounded-control bg-raised text-body text-figure font-medium active:bg-line transition-colors select-none touch-manipulation cursor-pointer flex items-center justify-center";
  const mute = "text-muted";

  const renderKey = (k: string, cls = "", children?: React.ReactNode, name?: string) => (
    <button key={k} type="button" aria-label={name} className={`${keyCls} ${cls}`} onClick={() => press(k)}>
      {children ?? k}
    </button>
  );

  return createPortal(
    <div data-semi="NumPadPopup"
      className="fixed inset-0 z-sheet bg-overlay backdrop-blur-lg flex items-end sm:items-center justify-center p-3"
      {...backdrop}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-sm bg-panel border border-line rounded-card p-3 shadow-overlay text-body"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-1 pb-2">
          <span id={titleId} className="text-ui font-medium text-muted truncate semi-marks">{label}</span>
          <button
            type="button"
            onClick={onClose}
            className="w-control h-control semi-touch:min-h-(--semi-touch-target) semi-touch:min-w-(--semi-touch-target) rounded-control text-muted hover:text-strong flex items-center justify-center cursor-pointer"
            aria-label={strings.close}
          >
            <Icon name="close" size="sm" className="icon-unset-4" />
          </button>
        </div>

        <div
          className={`flex items-center justify-between gap-2 rounded-control bg-field border px-3 h-12 mb-2.5 ${
            error ? "border-danger-fg" : "border-field-line"
          }`}
        >
          <span
            className={`text-section tabular-nums truncate flex-1 text-right text-strong ${
              fresh && text ? "bg-item-selected rounded-chip px-1" : ""
            }`}
          >
            {text || <span className="text-muted">0</span>}
          </span>
          {unit && <span className="text-ui text-muted tabular-nums flex-shrink-0">{unit}</span>}
        </div>

        <div className="grid grid-cols-4 gap-2 mb-2">
          {renderKey("(", mute)}
          {renderKey(")", mute)}
          {allowPercent ? renderKey("%", mute) : renderKey("C", mute)}
          {renderKey("⌫", mute,
            <Icon name="backspace" size="xl" />,
            strings.delete,
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {renderKey("7")}
          {renderKey("8")}
          {renderKey("9")}
          {renderKey("÷", mute)}
          {renderKey("4")}
          {renderKey("5")}
          {renderKey("6")}
          {renderKey("×", mute)}
          {renderKey("1")}
          {renderKey("2")}
          {renderKey("3")}
          {renderKey("−", mute)}
          {renderKey("±", mute)}
          {renderKey("0")}
          {renderKey(".", integer ? "opacity-30" : "")}
          {renderKey("+", mute)}
        </div>

        <button
          type="button"
          onClick={confirm}
          className={cn(MODAL_BTN_PRIMARY, "mt-2 w-full !h-12 touch-manipulation")}
          aria-label={strings.confirm}
        >
          <Icon name="check" size="xl" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
