"use client";

// Internal: what a `ListReaderLayout` tells what stands in it, without its parts importing the layout.
import { createContext, useContext } from "react";

/** The open record of the reader around (its `openKey`), so a thread knows it shows another conversation. */
export const ReaderKey = createContext<string | null | undefined>(undefined);
export const useReaderKey = () => useContext(ReaderKey);

/** Rows of the reader's list are one line each (`Item`): what people wrote is cut with an ellipsis. */
export const OneLineRows = createContext(false);
export const useOneLineRows = () => useContext(OneLineRows);
