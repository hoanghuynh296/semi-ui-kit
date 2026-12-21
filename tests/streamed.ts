import type { Page } from "@playwright/test";

/**
 * Waits until Next's streamed copy of the page has been swapped in. While a route streams, Next renders the page twice: a
 * hidden `div[hidden][id^="S:"]` holds the streamed copy for about 250 ms before React swaps it into place, and until then
 * the document has two shells (two tab bars, two titles) and a query can count or click the wrong one. Wait for it after
 * every `page.goto` on tests/prerender-app, then wait for whatever the spec itself needs.
 */
export const waitStreamSwapped = (page: Page) => page.waitForFunction(() => document.querySelectorAll('div[hidden][id^="S:"]').length === 0);
