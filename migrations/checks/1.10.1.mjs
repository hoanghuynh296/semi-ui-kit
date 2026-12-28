// Where the 1.10.1 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app.
export const checks = {
  1: { find: ({ files, read, find }) => find(files.filter((f) => /\bpage\.[jt]sx$/.test(f) && !/<Page\b/.test(read(f))), /<(?:PageTitle|SubpageToolbar)\b/) },
  2: { find: () => [] }, // asks for nothing
};
