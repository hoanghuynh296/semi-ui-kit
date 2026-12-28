// Where the 1.11.0 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app.
export const checks = {
  1: { find: ({ files, find }) => find(files, /\bSemiStrings\b/) },
  2: { find: ({ files, find }) => find(files, "MinimalHeader", (_, tag) => /<Breadcrumb\b/.test(tag)) },
  3: { find: () => [] }, // /semi-check runs on its own
};
