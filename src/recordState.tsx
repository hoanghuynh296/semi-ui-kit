"use client";

// A record's state as a mark beside its title (C-129): the icon the body's state `Badge` draws, named for assistive
// technology, with no visible word. Internal but for the `RecordState` type: DetailOverlay, ReaderHeader, PageTitle and
// the header copies of their titles draw it.
import React from "react";
import { Icon, type IconName, type IconSize } from "./Icon";
import { STATUS_MARKS } from "./iconFilled";
import { BADGE_ICON, type SemanticTone } from "../styles/surfaces";
import { cn } from "../styles/utils";

/**
 * The state of a record (paid, waiting, closed…), for the header that names it. Give the body's `Badge` the same `tone`,
 * `icon` and `label`: the state row is where people learn what the icon means.
 */
export interface RecordState {
  /** The state's word: the mark's accessible name, never shown beside the title. */
  label: string;
  /** Colour and default icon, as `Badge tone`. @default "gray" */
  tone?: SemanticTone;
  /** In place of the tone's icon. A `"gray"` state has no icon of its own: give one (else `info`). */
  icon?: IconName;
}

/** A distinct shape per status tone, so a status never rests on colour alone. */
export const TONE_ICON: Partial<Record<SemanticTone, IconName>> = {
  emerald: "check",
  green: "check",
  rose: "circleX",
  red: "circleX",
  amber: "clock",
  yellow: "hourglass",
  orange: "alert",
  blue: "info",
  sky: "zap",
  cyan: "zap",
  teal: "shield",
  indigo: "calendar",
  violet: "star",
  purple: "sparkles",
  pink: "heart",
};

/** The mark. `className` carries the title's text size: the box is one line of it high, so it sits on the first line. */
export function StateMark({ state, size = "md", className }: { state: RecordState; size?: IconSize; className?: string }) {
  const tone = state.tone ?? "gray";
  const name = state.icon ?? TONE_ICON[tone] ?? "info";
  return (
    <span data-record-state="" role="img" aria-label={state.label} title={state.label} className={cn("shrink-0 inline-flex items-center h-[1lh]", className)}>
      <Icon name={name} filled={tone !== "gray" || STATUS_MARKS.has(name)} size={size} className={cn("shrink-0", BADGE_ICON[tone])} />
    </span>
  );
}
