// Where the 1.10.0 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app.
export const checks = {
  1: { find: ({ files, find }) => find(files, "Tabs") },
  2: { find: ({ files, find }) => find(files, /\boptions:\s*(?!\[)[\w.]+(?![^\n]*searchable)/).filter((h) => !/searchable/.test(h.text)) },
  3: { find: () => [] }, // the brand repo's own workflow
};
