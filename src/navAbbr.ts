// Internal (not exported): the mark of a nav item that has no icon in a rail, one drawing for AppShell's nav and the SubNav's rail.
/** "Chat model picker" → "CMP", "Button" → "Bu": the initials of the words, or the first letters of a single word. */
export const abbreviate = (label: string) => {
  const words = label.trim().split(/\s+/);
  return words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 3).toUpperCase() : label.slice(0, 2);
};
