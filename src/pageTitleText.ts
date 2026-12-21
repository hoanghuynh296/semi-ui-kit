// Type of a page title (internal, not exported from @semi/ui). WorkTitle draws the work one, for PageTitle and SubpageToolbar:
// PAGE_TITLE_TEXT when it is plain text (it wraps), PAGE_TITLE_LINE when it is anything else (one line, cut; on touch under a text size two).
// A large title (the phone's opt-in, a page with a parent from md) is never cut or clamped (C-182): it wraps whole. A line clamp and
// the words' masks (titleWords.tsx) do not go together: WebKit counts the line inside each mask, so a clamped title has none (C-187).
// 1.0 (#149): a work page's title is text-page-title (22) / 500 in the UI sans, above the 20 / 500 section heading; a one-column reading page can opt into the 44 / 500 display title.
import { WRAP_TOUCH } from "./wrapTouch";
export const PAGE_TITLE_TEXT = "font-sans text-page-title font-medium text-strong break-words";
export const PAGE_TITLE_LINE = `font-sans text-page-title font-medium text-strong truncate semi-marks ${WRAP_TOUCH}`;
/** The large title at rest, on touch (#246), over one of the two above. `semi-large-title`: room for marks and descenders (base-layers.css). */
export const LARGE_TITLE_TEXT = "semi-large-title semi-large:text-hero semi-large:font-normal semi-large:whitespace-normal semi-large:break-words semi-large:line-clamp-none";
/** The large title of a page with a parent from md up (E9): in the content, as the phone's large title (hero 400), over the same two forms. */
export const PARENTED_TITLE_TEXT = "font-sans text-hero font-normal text-strong break-words leading-[1.2]";
export const PAGE_TITLE_READING_TEXT = "font-display text-title-xl font-medium text-strong break-words";
