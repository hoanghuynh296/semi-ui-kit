# Logos

1431 logos by id: Vietnamese banks (48), merchant brands (375, with construction, telecom, universities and more) and
tech products (1008), from [vnlogos](https://github.com/RinNguyens/vnlogos). Gallery: the docs site's **Logos** page.

## Use

```bash
npx semi logos search "circle k"        # the id, by name, statement spelling or id (--kind bank|brand|tech; MCP: semi_logo)
npx semi logos add vcb momo circle-k    # copy the files into public/logos, then commit them
```

```tsx
import { Logo } from "@semi/ui/logos";

<Logo name="vcb" title="Vietcombank" />
```

- `name` is typed, like `Icon`: a wrong id fails the type check. A bank or merchant code from data goes through
  `isLogoName(code)` first; show your own fallback (`Avatar`, the name) when it is not in the set.
- A file that is not in `public/logos` shows the id's first two letters, and in development the console says which
  command to run.
- `semi logos add --used` copies the ids written as `<Logo name="…">` or `logoSrc("…")` in files that import
  `@semi/ui/logos`. It cannot see ids that come from data: add those by name, or `--banks`, `--brands`, `--tech`, `--all`.
  Run it from the app's folder (`--dir` for another place), and again after an update of `@semi/ui`.
- Sizes `xs | sm | md | lg | xl` are 20 / 24 / 32 / 40 / 48px high; `xs` is the mark in a line of text. A bank wordmark sits on a white plate 2.5 times as wide, in
  both themes; the others are square. Tech logos with a version for dark grounds switch with the theme.
- An app under a base path sets `NEXT_PUBLIC_SEMI_LOGOS=/base/logos`. `logoSrc(name)` gives the URL itself.
- Data: `import logos from "@semi/ui/logos.json"` (id, kind, name, brand colour, statement spellings `aliases`,
  category, website; banks also `accent` and the NAPAS `bin`). Banks have no statement spellings upstream, so a full
  Vietnamese bank name ("Ngân hàng Quân đội") finds nothing: search the short name ("MB").

## Cost

An app that does not import `@semi/ui/logos` gets no logo code or file in its bundle. One that does gets the ids (about
20 KB of JSON before compression) and only the files it copied. The installed package carries all files, 5.7 MB.

## Trademarks

Every logo is its owner's trademark and no licence to it is granted. Use it to identify that bank, merchant or
product, unchanged, never as your own identity or to suggest a partnership. vnlogos' code and data are MIT. The
notices that ship with the files are `logos/NOTICE.md` (with how an owner asks for removal) and vnlogos' `logos/TRADEMARKS.md`.

## Re-sync (maintainers)

```bash
git clone https://github.com/RinNguyens/vnlogos <dir>
node scripts/sync-logos.mjs <dir>      # needs cwebp (brew install webp)
npm run build:manifest && npm run check
```

It rewrites `logos/` and `src/logos/names.ts`, records the commit in `logos/source.json`, resizes brand tiles to 128px
WebP, keeps no letter-tile placeholders, one-colour (`-mono`) files, dishes or line icons, and drops ids in upstream `data/removed.json`. An id
that disappears is a breaking change for apps that name it: check the diff of `names.ts` and note it in the CHANGELOG.
To remove a logo here before upstream does, delete it upstream-side in your clone's `data/removed.json` and re-sync.
