"use client";

// Internal: a title row that becomes a phone item screen's navigation bar (subTitle.tsx). A labelled Button with an icon
// keeps its label there while the item's name still fits on its line beside it; else the row is marked
// `data-nav-compact` (useNavFit) and the button shows the icon alone, the label staying its accessible name.
import { createContext } from "react";

export const NavLabelContext = createContext(false);
/** On the label. */
export const NAV_LABEL = "max-md:in-data-[sub-screen=item]:in-data-nav-compact:sr-only";
/** On the button: square again. */
export const NAV_BUTTON = "max-md:in-data-[sub-screen=item]:in-data-nav-compact:gap-0 max-md:in-data-[sub-screen=item]:in-data-nav-compact:px-2 max-md:in-data-[sub-screen=item]:in-data-nav-compact:min-w-[max(var(--spacing-control),var(--semi-touch-target,0rem))]";
