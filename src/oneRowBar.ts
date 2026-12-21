"use client";

import { createContext } from "react";

/**
 * True inside a StickyContextBar (#429). From lg the bar is one row exactly while the filter row's max-content fits
 * beside the search, so a FilterChipRow there keeps that width the same in every state: every control hugs its content,
 * and the row itself holds what chips and sort could grow by, and "clear filters", as free space. The selection bar
 * lies over the end of the row, out of flow.
 */
export const OneRowBarContext = createContext(false);
