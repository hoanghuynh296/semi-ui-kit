// Internal (not exported from index): the phone range of the shell, below md: where the tab bar is.
export const PHONE = "(width < 48rem)";
export const isPhone = () => window.matchMedia?.(PHONE).matches ?? false; // not in jsdom
export function subscribePhone(onChange: () => void) {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
