// Where the 1.12.0 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app.
export const checks = {
  1: { look: true, find: ({ files, find }) => find(files, /\bconfirmDelete\(|\bconfirmDialog\(|variant="danger(?:-subtle)?"|\bdanger(?::\s*true|=\{true\})/) }, // look: a delete that is not marked as one
  2: { find: ({ files, find }) => find(files, "TextTabs") },
  3: { find: ({ files, find }) => find(files, "DataTable", (props) => !props.has("stickyHeader")) },
  4: null, // only a look can tell
  5: { find: ({ files, find }) => [...find(files, "Badge", (props) => props.has("className")), ...find(files, "Menu"), ...find(files, /\bFilterSpec\b|<FilterChipRow\b/)] },
  6: { find: () => [] }, // the brand kit's own repo
  7: null,
};
