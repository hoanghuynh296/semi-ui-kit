"use client";

// Where the user is in an ordered multi-step flow (checkout, onboarding, device pairing, data import; #339): done
// steps (reopenable), the current one, steps not reachable yet and an optional skipped one. State comes from the
// position (before `value` = done). Not `Stepper` (a − value + control) and not `GuidedEmptyState` (a first-use screen).
import React from "react";
import { Icon } from "./Icon";
import { Progress } from "./Feedback";
import { useSemiLocale } from "./locale";
import { cn, FOCUS_RING } from "../styles/utils";
import { BTN_HIT } from "../styles/buttons";

export interface StepIndicatorItem {
  id: string;
  label: string;
  /** Not reachable (yet): not focusable and never calls `onChange`. On a done step: a finished step that cannot be reopened. */
  disabled?: boolean;
  /**
   * The step was left out and this is why ("Đã có tài khoản"). Shown as visible caption text (touch shows no tooltips)
   * and said once to screen readers as "bỏ qua: <reason>", also when the step is current. Never a tab stop. A skipped
   * step that is `value` is current (marker, tone, `aria-current`), and its caption stays.
   */
  skipped?: string;
}

export function StepIndicator({
  label,
  value,
  onChange,
  items,
  className,
}: {
  /** Accessible name of the `<nav>` ("Các bước thanh toán"). */
  label: string;
  /** The `id` of the current step. One that matches no item renders the list without a current step. */
  value: string;
  /**
   * Makes done and upcoming steps buttons; called with the `id` of the step chosen, never for the current step.
   * Omit for a read-only indicator (no buttons, no tab stops). No `href` in 1.x: navigate in `onChange`.
   */
  onChange?: (id: string) => void;
  /**
   * The steps in order, each `{ id, label, disabled?, skipped? }` (`StepIndicatorItem`): `disabled` = not reachable yet
   * (not focusable, never calls `onChange`; on a done step, a finished step that cannot be reopened); `skipped` = the
   * visible reason the step was left out. Empty renders nothing.
   */
  items: StepIndicatorItem[];
  className?: string;
}) {
  const t = useSemiLocale();
  if (items.length === 0) return null;
  const at = items.findIndex((i) => i.id === value);
  const current = at >= 0 ? items[at] : undefined;

  return (
    <nav data-semi="StepIndicator" aria-label={label} className={cn("min-w-0", className)}>
      <ol className="max-sm:hidden flex flex-wrap items-center gap-x-2 gap-y-3 text-ui">
        {items.map((it, n) => {
          const isCurrent = n === at;
          const skipped = it.skipped !== undefined;
          const done = at >= 0 && n < at && !skipped;
          const press = onChange !== undefined && !it.disabled && !skipped;
          const tone = isCurrent ? "text-strong" : done ? "text-body" : "text-muted";
          const inner = (
            <>
              <span
                aria-hidden
                className={cn(
                  "shrink-0 w-6 h-6 rounded-full inline-flex items-center justify-center text-chrome tabular-nums border",
                  isCurrent ? "bg-inverted text-on-inverted border-transparent" : done ? "border-strong text-strong" : "border-line text-muted",
                )}
              >
                {done ? <Icon name="check" size="xs" /> : skipped && !isCurrent ? <Icon name="minus" size="xs" /> : n + 1}
              </span>
              <span className="min-w-0 flex flex-col items-start text-left">
                <span className={cn("font-medium group-hover:text-strong transition-hover", tone)}>
                  {it.label}
                  {done && <span className="sr-only">, {t.stepDone}</span>}
                  {skipped && <span className="sr-only">, {t.stepSkipped(it.skipped!)}</span>}
                </span>
                {skipped && (
                  <span aria-hidden className="text-chrome text-muted">
                    {it.skipped}
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={it.id} data-state={isCurrent ? "current" : done ? "done" : skipped ? "skipped" : "upcoming"} className="flex items-center gap-2 min-w-0">
              {press ? (
                <button
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => {
                    if (!isCurrent) onChange!(it.id);
                  }}
                  className={cn("group inline-flex items-center gap-2 rounded-control cursor-pointer motion-safe:active:scale-(--motion-press) transition-hover", BTN_HIT, FOCUS_RING)}
                >
                  {inner}
                </button>
              ) : (
                <span aria-current={isCurrent ? "step" : undefined} className="inline-flex items-center gap-2">
                  {inner}
                </span>
              )}
              {n < items.length - 1 && <span aria-hidden className="w-6 h-px bg-divider shrink-0" />}
            </li>
          );
        })}
      </ol>
      {!current && (
        // no current step: the plain read-only list, so the named <nav> is never empty on a phone
        <ol className="sm:hidden text-ui text-body space-y-1">
          {items.map((it) => (
            <li key={it.id}>{it.skipped !== undefined ? `${it.label} (${it.skipped})` : it.label}</li>
          ))}
        </ol>
      )}
      {current && (
        <div className="sm:hidden">
          <p className="text-ui font-medium text-strong mb-2">{t.stepOf(at + 1, items.length) + " · " + current.label}</p>
          <div aria-hidden>
            <Progress value={at + 1} max={items.length} size="sm" />
          </div>
        </div>
      )}
    </nav>
  );
}
