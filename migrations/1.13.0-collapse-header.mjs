// 1.13.0 (round 114b, B2): `Page collapseHeader` is a deprecated no-op (the title and the page's actions live in the route
// header, which never scrolls). Delete the prop from every `<Page>` imported from @semi/ui; it compiled and did nothing.
// Only the plain forms are removed (`collapseHeader`, `collapseHeader={true|false}`); anything computed is left for a hand fix.
export const version = "1.13.0";
export const id = "collapse-header";
export const description = "Remove the no-op `collapseHeader` prop from <Page>";

const importsPage = (src) =>
  [...src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']@semi\/ui(?:\/styles)?["']/g)].some((m) => /(^|[\s,])Page(?=[\s,]|$)/.test(m[1]));

/** `src` with `collapseHeader` taken off every opening `<Page …>` tag (skipping `>` inside balanced `{…}` and quotes). */
export function removeCollapseHeader(src) {
  if (!importsPage(src)) return src;
  let out = "";
  let at = 0;
  const rx = /<Page(?=[\s/>])/g;
  let m;
  while ((m = rx.exec(src))) {
    let depth = 0;
    let quote = null;
    let i = m.index + m[0].length;
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    const tag = src.slice(m.index, i + 1);
    out += src.slice(at, m.index) + tag.replace(/\s+collapseHeader(?:=\{\s*(?:true|false)\s*\})?(?=[\s/>])/g, "");
    at = i + 1;
    rx.lastIndex = i + 1;
  }
  return out + src.slice(at);
}

export default function migrate({ files, read, write }) {
  for (const f of files) {
    if (!/\.(tsx?|jsx?)$/.test(f)) continue;
    const src = read(f);
    const next = removeCollapseHeader(src);
    if (next !== src) write(f, next);
  }
}
