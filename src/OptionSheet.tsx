"use client";

// A bottom sheet to choose among options (iOS style): the head has "Bỏ chọn" at the leading side, the title centred and
// "Xong" at the trailing side; the options are check rows in inset rounded groups, a search field and "Gợi ý" only above
// a few options. Used by CustomSelect on phones and available to any form that needs a choice among many; FilterSheet
// shows the same list on a page pushed inside its own sheet. Single choice closes on a pick; multiple stays open.
import React, { useEffect, useRef, useState } from "react";
import { Drawer, type DrawerDetent } from "./Drawer";
import { OptionList, optionListSize, SHEET_SEARCH_ABOVE, type SheetOption } from "./optionList";
import { useSemiLocale } from "./locale";
import { SheetDone, SheetLead } from "./sheetGroup";

export { SHEET_SEARCH_ABOVE, type SheetOption };

export function OptionSheet({
  open,
  onClose,
  title,
  options,
  selected,
  onChange,
  single = false,
  clearValue,
  clearable = true,
  searchAbove = SHEET_SEARCH_ABOVE,
  history = true,
}: {
  open: boolean;
  onClose: () => void;
  /** Names the sheet (its centred heading). */
  title: string;
  /** The options. Rows of one `group` share a rounded group; in a group either every option has an `icon` / `leading` or none is shown. */
  options: SheetOption[];
  /** The chosen values (none while `clearValue` is in effect). */
  selected: string[];
  onChange: (selected: string[]) => void;
  /** One choice: a pick replaces the selection and closes the sheet. */
  single?: boolean;
  /** `single`: the option shown while nothing is chosen ("All"); picking it gives `[]`. */
  clearValue?: string;
  /** Show "Bỏ chọn" at the leading side of the head (disabled while nothing is chosen). @default true */
  clearable?: boolean;
  /** Options above which the search field and suggestions show. @default 5 */
  searchAbove?: number;
  /** The back swipe closes the sheet (Drawer `history`). @default true */
  history?: boolean;
}) {
  const t = useSemiLocale();
  const { searching, long, first } = optionListSize(options.length, searchAbove);
  const [detent, setDetent] = useState<DrawerDetent>(first);
  // the detent the sheet opens at: options that change later leave it where the person has it
  const firstRef = useRef(first);
  firstRef.current = first;
  // a new opening mounts a new list: an empty search, the tab stop on the chosen row
  const [opening, setOpening] = useState(0);
  useEffect(() => {
    if (!open) return;
    setDetent(firstRef.current);
    setOpening((n) => n + 1);
  }, [open]);

  const pick = (v: string) => {
    if (single) {
      onChange(v === clearValue ? [] : [v]);
      onClose();
    } else onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };

  return (
    <Drawer
      controlSize="regular"
      open={open}
      onClose={onClose}
      title={title}
      side="bottom"
      grouped
      detents={searching || long ? ["medium", "large"] : ["medium"]}
      detent={searching || long ? detent : "medium"}
      onDetentChange={setDetent}
      history={history}
      onBodyScroll={(top) => {
        if (long && detent === "medium" && top > 8) setDetent("large");
      }}
      headStart={
        clearable ? (
          <SheetLead onClick={() => onChange([])} disabled={selected.length === 0}>
            {t.clearSelection}
          </SheetLead>
        ) : null
      }
      headEnd={<SheetDone onClick={onClose} />}
    >
      <div data-semi="OptionSheet">
        <OptionList key={opening} title={title} options={options} selected={selected} onPick={pick} single={single} clearValue={clearValue} searchAbove={searchAbove} />
      </div>
    </Drawer>
  );
}
