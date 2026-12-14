"use client";

// Internal: a title row that becomes a phone item screen's navigation bar (subTitle.tsx). Its trailing actions are
// symbols there, so the item's name has the room at 320px: a labelled Button with an icon shows the icon alone, the
// label staying its accessible name. CSS only, from `data-sub-screen`, so the server HTML is exact.
import { createContext } from "react";

export const NavLabelContext = createContext(false);
/** On the label. */
export const NAV_LABEL = "max-md:in-data-[sub-screen=item]:sr-only";
/** On the button: square again. */
export const NAV_BUTTON = "max-md:in-data-[sub-screen=item]:gap-0 max-md:in-data-[sub-screen=item]:px-2 max-md:in-data-[sub-screen=item]:min-w-[max(var(--spacing-control),var(--semi-touch-target,0rem))]";
