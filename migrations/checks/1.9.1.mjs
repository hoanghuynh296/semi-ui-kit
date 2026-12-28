// Where the 1.9.1 hand items ("What apps must do" in the CHANGELOG, same numbers) are in an app.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const checks = {
  // The upgrade itself refreshes the block and says when two files hold it; a brand kit is updated in its own repo.
  1: { find: () => [] },
  2: { find: () => [] },
  3: { find: () => [] },
  4: {
    zero: true,
    find: ({ appDir }) =>
      ["package.json", "../package.json", "../../package.json"]
        .filter((f) => existsSync(join(appDir, f)) && readFileSync(join(appDir, f), "utf8").includes("semi-nextjs-codebase"))
        .map((file) => ({ file, line: 0, text: "semi-nextjs-codebase" })),
  },
};
