# The app's look: control size, density, type scale, text size

## Control size: one per region

A dense region (a toolbar or filter bar over a table, an inspector) takes `controlSize="small"` (`DataTable`,
`FilterChipRow`, `Drawer`, `SegmentedControl`, `PillTabs`) or `data-control-size="small"` on its wrapper: 28px controls,
36px rows, 44px on touch. Do not mix `size="sm"` buttons with regular fields in one bar. A whole product default goes on
`<html data-control-size>` and as `"controlSize"` in `semi-lint.json` (compact density already defaults to small).

## Density, type scale and text size

Since 1.0 Semi has one look for every brand (no Flat / Soft / Sharp styles; a leftover `data-style` does nothing). What
a product still chooses: density, type scale and text size (the product's, not the brand's: one brand has a dense dashboard and a roomy store).
"Gọn hơn", "thoáng hơn", "chữ tiêu đề to hơn": `node "<path-to-this-skill>/../semi-new-app/scripts/look.mjs" --cwd "<dir>"` with `--density compact|regular|airy` and / or
`--type-scale even|contrast`; it sets `"density"` / `"typeScale"` in `semi-lint.json` and `data-density` /
`data-type-scale` on `<html>`. Never change paddings or text sizes by hand for this.

**Text size** (`@semi/ui` 1.5.0+; `docs/TOKENS.md` "Text size"): from 1.6.0 an app that sets nothing is `dense`. "chữ to
hơn" for the whole product ("chữ trên điện thoại nhỏ quá") is the same script with `--text-size standard`; "giữ cỡ chữ cũ"
(the v1.4.0 sizes) is `--text-size legacy`; back to the default: `--text-size dense`. It sets `"textSize"` and
`data-text-size` on `<html>` (the opt-out works only there, in the server-rendered tag; set after mount the app shows dense
first). Take `dense` unless the user wants larger content or the product is read on a phone (a store, a landing page):
`standard`. Never change an existing app's text size unasked; on 1.5.x nothing set is still the v1.4.0 sizes.
Under a text size fields are 17px and controls 44px on touch, labels take a second line, and Semi's rows grow: check
every page at 390, 820 (touch) and 1440. The type, icon and `truncate` rules of the AGENTS block are what make the app's
own code follow it (`docs/TOKENS.md` "Text size", "Icon sizes"; the `truncate` pair passes the lint from 1.5.1, in one
class string, not in `@apply`; `text-control` is 1.5.0+, older: `text-chrome`; a hand size that was not its role's:
`icon-unset-<n>` keeps it under `legacy`). An app's own `text-control` / `--color-control` must be renamed first.
