# Settings page

A 1.0 settings page on Page, left aligned, one column 672px wide (max-w-2xl), one save action per section. Two shapes: `sections` (layout="two-column", a SubNav of sections, each form with its own useUnsavedGuard; for settings with forms that edit stored values) and `page` (layout="work" with PillTabs, for a few light sections). `semi add settings-page` copies `page`; `sections` is the second example of the doc.

## When to use

- Account, workspace or device settings.
- Settings with several sections whose forms edit stored values: the section list is a SubNav (a phone's list screen) and each section form guards its own draft (`sections` example).

## Use something else when

| Need | Use |
|---|---|
| Settings whose sections are a few short, light groups with no typed forms (switches, links) | `page` example: PillTabs on Page layout="work" |
| Unsaved values lost when moving between sections | `useUnsavedGuard(dirty, { onDiscard })` in each section form, saved values above the Page, the typed draft inside the section, reset in `onDiscard` (`sections` example, DESIGN_SYSTEM §9b X1, Y4) |

## Import

```tsx
import { Page, SubNav, useUnsavedGuard } from "@semi/ui";
```

## Examples

### Workspace settings

```tsx
"use client";

import { useState } from "react";
import {
  Button,
  Card,
  confirmDialog,
  CustomSelect,
  Field,
  Input,
  Item,
  ItemGroup,
  Page,
  PageSection,
  PillTabs,
  Switch,
  toast,
  type IconName,
} from "@semi/ui";

type SectionKey = "general" | "notifications" | "integrations" | "danger";

const SECTIONS: { key: SectionKey; label: string; icon: IconName }[] = [
  { key: "general", label: "Chung", icon: "settings" },
  { key: "notifications", label: "Thông báo", icon: "bell" },
  { key: "integrations", label: "Tích hợp", icon: "zap" },
  { key: "danger", label: "Vùng nguy hiểm", icon: "shield" },
];

export default function SettingsPage() {
  const [section, setSection] = useState<SectionKey>("general");
  const [name, setName] = useState("Xưởng in A");
  const [lang, setLang] = useState("vi");
  const [notify, setNotify] = useState(true);
  const [digest, setDigest] = useState(false);
  const [webhook, setWebhook] = useState("https://hooks.semi.vn/orders");
  // what is stored: Save is off while nothing differs, so a save shows on its button (no toast)
  const [saved, setSaved] = useState({ name, lang, webhook });
  const error = name.trim().length < 3 ? "Tên cần ít nhất 3 ký tự." : undefined;

  return (
    <Page
      title="Cấu hình"
      tabs={<PillTabs label="Mục cấu hình" value={section} onChange={setSection} items={SECTIONS} />}
      intro="Thiết lập chung cho không gian làm việc, thông báo và tích hợp."
    >
      {section === "general" && (
        <PageSection className="max-w-2xl" title="Không gian làm việc">
          <Card className="flex flex-col gap-4">
            <div className="grid gap-4 @2xl:grid-cols-2">
              <Field label="Tên" required error={error}>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Ngôn ngữ">
                <CustomSelect
                  variant="field"
                  value={lang}
                  onChange={setLang}
                  options={[
                    { value: "vi", label: "Tiếng Việt" },
                    { value: "en", label: "English" },
                  ]}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" disabled={Boolean(error) || (name === saved.name && lang === saved.lang)} onClick={() => setSaved({ ...saved, name, lang })}>
                Lưu
              </Button>
            </div>
          </Card>
        </PageSection>
      )}

      {section === "notifications" && (
        <PageSection className="max-w-2xl" title="Thông báo">
          <ItemGroup label="Thông báo">
            <Item
              icon="bell"
              title="Khi in xong hoặc lỗi"
              description="Gửi tới ứng dụng và email"
              actions={<Switch checked={notify} onChange={setNotify} label={<span className="sr-only">Khi in xong hoặc lỗi</span>} />}
            />
            <Item
              icon="fileText"
              title="Báo cáo tuần"
              description="Thứ Hai, 8:00"
              actions={<Switch checked={digest} onChange={setDigest} label={<span className="sr-only">Báo cáo tuần</span>} />}
            />
          </ItemGroup>
        </PageSection>
      )}

      {section === "integrations" && (
        <PageSection className="max-w-2xl" title="Tích hợp">
          <Card className="flex flex-col gap-4">
            <Field label="Webhook nhận sự kiện" kind="url">
              <Input value={webhook} onChange={(e) => setWebhook(e.target.value)} />
            </Field>
            <div className="flex justify-end">
              <Button variant="primary" disabled={webhook === saved.webhook} onClick={() => setSaved({ ...saved, webhook })}>
                Lưu
              </Button>
            </div>
          </Card>
        </PageSection>
      )}

      {section === "danger" && (
        <PageSection className="max-w-2xl" title="Vùng nguy hiểm">
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lead font-medium text-strong">Xoá không gian làm việc</h3>
              <p className="text-ui text-muted">Xoá mọi máy in, đơn và lịch sử. Không thể khôi phục.</p>
            </div>
            <Button
              variant="danger"
              icon="trash"
              onClick={async () => {
                if (await confirmDialog({ title: "Xoá Xưởng in A?", message: "Mọi dữ liệu sẽ bị xoá vĩnh viễn.", confirmLabel: "Xoá", tone: "danger" })) {
                  toast({ title: "Đã xoá", tone: "danger" });
                }
              }}
            >
              Xoá
            </Button>
          </Card>
        </PageSection>
      )}
    </Page>
  );
}
```

### Workspace settings: a SubNav, a guard per section

Edit the name, pick Tích hợp: it asks "Rời đi" / "Ở lại". After Lưu, or from a section nothing was typed in, it moves on without asking.

```tsx
"use client";

import { useState } from "react";
import {
  Button,
  Card,
  confirmDialog,
  CustomSelect,
  Field,
  Input,
  Item,
  ItemGroup,
  Page,
  Switch,
  SubNav,
  toast,
  useUnsavedGuard,
  type SubNavSection,
} from "@semi/ui";

type Id = "general" | "notifications" | "integrations" | "danger";

const SECTIONS: SubNavSection[] = [
  {
    items: [
      { id: "general", label: "Chung", icon: "settings" },
      { id: "notifications", label: "Thông báo", icon: "bell" },
      { id: "integrations", label: "Tích hợp", icon: "zap" },
      { id: "danger", label: "Vùng nguy hiểm", icon: "shield" },
    ],
  },
];

type General = { name: string; lang: string };

// Each section form keeps its typed draft in its own state and guards it with its own useUnsavedGuard. The saved values live in
// SettingsSections, above the Page, so they outlive the section. "Rời đi" always drops the draft (Y4): `onDiscard` puts it back
// to the saved values, because on a phone the form stays mounted (hidden) under the list; coming back shows the saved values
// with nothing to ask about.
function GeneralSection({ saved, onSave }: { saved: General; onSave: (next: General) => void }) {
  const [draft, setDraft] = useState(saved);
  const dirty = draft.name !== saved.name || draft.lang !== saved.lang;
  useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) });
  const error = draft.name.trim().length < 3 ? "Tên cần ít nhất 3 ký tự." : undefined;
  return (
    <Card className="flex flex-col gap-4">
      <div className="grid gap-4 @2xl:grid-cols-2">
        <Field label="Tên" required error={error}>
          <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </Field>
        <Field label="Ngôn ngữ">
          <CustomSelect
            variant="field"
            value={draft.lang}
            onChange={(lang) => setDraft({ ...draft, lang })}
            options={[
              { value: "vi", label: "Tiếng Việt" },
              { value: "en", label: "English" },
            ]}
          />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled={Boolean(error) || !dirty} onClick={() => onSave(draft)}>
          Lưu
        </Button>
      </div>
    </Card>
  );
}

function IntegrationsSection({ saved, onSave }: { saved: string; onSave: (next: string) => void }) {
  const [draft, setDraft] = useState(saved);
  const dirty = draft !== saved;
  useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) });
  return (
    <Card className="flex flex-col gap-4">
      <Field label="Webhook nhận sự kiện" kind="url">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button variant="primary" disabled={!dirty} onClick={() => onSave(draft)}>
          Lưu
        </Button>
      </div>
    </Card>
  );
}

export default function SettingsSections() {
  const [active, setActive] = useState<Id>("general");
  // what is stored, above the Page: a section that unmounts takes its draft with it, never these
  const [general, setGeneral] = useState<General>({ name: "Xưởng in A", lang: "vi" });
  const [webhook, setWebhook] = useState("https://hooks.semi.vn/orders");
  // a switch applies at once: nothing is typed, so nothing to guard
  const [notify, setNotify] = useState(true);
  const [digest, setDigest] = useState(false);

  return (
    <Page
      layout="two-column"
      title="Cấu hình"
      subNav={<SubNav sections={SECTIONS} activeId={active} onSelect={(id) => setActive(id as Id)} label="Mục cấu hình" />}
    >
      {/* no headings and no widths in a section: the Page draws the item's name and the column */}
      {active === "general" && <GeneralSection saved={general} onSave={setGeneral} />}

      {active === "notifications" && (
        <ItemGroup label="Thông báo">
          <Item
            icon="bell"
            title="Khi in xong hoặc lỗi"
            description="Gửi tới ứng dụng và email"
            actions={<Switch checked={notify} onChange={setNotify} label={<span className="sr-only">Khi in xong hoặc lỗi</span>} />}
          />
          <Item
            icon="fileText"
            title="Báo cáo tuần"
            description="Thứ Hai, 8:00"
            actions={<Switch checked={digest} onChange={setDigest} label={<span className="sr-only">Báo cáo tuần</span>} />}
          />
        </ItemGroup>
      )}

      {active === "integrations" && <IntegrationsSection saved={webhook} onSave={setWebhook} />}

      {active === "danger" && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lead font-medium text-strong">Xoá không gian làm việc</h3>
            <p className="text-ui text-muted">Xoá mọi máy in, đơn và lịch sử. Không thể khôi phục.</p>
          </div>
          <Button
            variant="danger"
            icon="trash"
            onClick={async () => {
              if (await confirmDialog({ title: `Xoá ${general.name}?`, message: "Mọi dữ liệu sẽ bị xoá vĩnh viễn.", confirmLabel: "Xoá", tone: "danger" })) {
                toast({ title: "Đã xoá", tone: "danger" });
              }
            }}
          >
            Xoá
          </Button>
        </Card>
      )}
    </Page>
  );
}
```

## API

### Page

Shared 1.0 page anatomy and layout inside `AppShell`'s content card (#149, #71):
Every layout sits in the shell container, the one a page without `Page` gets: centred, at most 1440px, sides 16px on
phones, 24px from `sm`, 64px from 1920px, top 16 / 24px. The content is left aligned, so the title is at the same place
on every page. A page never narrows itself; only a form column or a section inside it may (`max-w-2xl`).
- `layout="work"` (default): lists, tables, workspaces, settings, catalogues. With two or more panels in a row as the
  body's direct child (`data-panels`) the bottom padding is 16px, the gap between the panels.
- `layout="reading"`, article pages only: the same container; `titleVariant="reading"` gives the display title.
- `layout="two-column"`: the same container and the same header (title, actions, tabs, intro, toolbar) above both
  columns, so the title is where every page's is; under them a 240px (`md:w-60`) sub-nav card, 16px, the content.
  Below `md` a `SubNav` is the page's main screen: the list of its items; a tap opens the item's screen (one title
  row, ‹ + the item's name with the page's actions, over the content), in the URL (`?sub=`, or an `href` item's route). From `md`, beside a
  `ListReaderLayout` that needs the room, it is a trigger beside the title, in the route header, that opens its items as a dropdown list. A custom
  `subNav` stacks above the content instead. From `md` a content of one panel opens with its own title row (the
  active item's name, its `actions` at the right, then the search of a list its content writes) and is one column 672px wide, left aligned (`SubNavItem.wide`,
  `split`); the page header keeps only the page's `title` and `actions`.

On a narrow screen, while a `ListReaderLayout` that is a direct child of the body shows its open record in place of the
list, everything above the body (title and actions, sub-nav trigger, intro, toolbar) is hidden: the record has the
screen, edge to edge on a phone.

Owns the vertical rhythm from the card top (16 / 24px to the header block, 28px from title or tabs to intro / toolbar,
16px from filter toolbar to list, 32px between content blocks), so pages set no margins on those joins.

| Prop | Type | Default | Description |
|---|---|---|---|
| `layout` | `'work' \| 'reading' \| 'two-column'` | `"work"` | Page layout inside the content card: `"work"` (the shell container: centred max 1440px, content left aligned), `"reading"` (the same, for article pages), or `"two-column"` (the same, with a 240px sub-nav card beside the content under the header). |
| `fixed` | `boolean` | `false` | Fixed-height page: fills the content column without scrolling the card so inner panels (`ListReaderLayout`, a pinned list) scroll independently. A fixed screen is a pair: this prop and `page="fixed"` on the `AppShell` (a layout shared by routes that scroll differently passes `page` per route, read from the path); never `fixed` under `page="scroll"`. |
| `collapseHeader` | `boolean` | `false` |  |
| `enter` | `string \| boolean` | `true` | The page change animation (`PageEnter`), off until the person turns it on in the shell's settings: when on, a switch of a tab, a nav item or a SubNav item fades the page content in as one group after the title words (which move only when the title's text changed). Not the first open, Back / Forward, other links, a filter, search, sort or `?tab=` change. `false` is never, for this page, also under a layout-level `PageEnter` (an app that wants none anywhere: `<PageEnter disabled>` once in the layout). A string is a custom route key (what makes a page new). Adds no layout box. |
| `subNav` | `React.ReactNode` |  | Sub-navigation card for `layout="two-column"` (`<SubNav sections={…} activeId={…} />`). Below `md` it is the page's list screen and a tap opens the item's screen (C-102): its title row is ‹ + the item's name, the page's `actions` and the item's own (`SubNavItem.actions`) at its end (a labelled action with an icon keeps its label while the name still fits its line, else shows the icon alone). In the URL: `?sub=<id>` for an item without `href`, the item's route for one with it; title the page after the area, not the item. `?sub=` is the Page's: keep `activeId` in plain state and set it in `onSelect` (or the item's `onClick`); the Page writes the URL on every width to follow it and calls them for the `?sub=` it is opened with (a link to the page without one selects the first `activeId` again). No `useTabParam` or param of your own for the same choice. Choosing another item closes the open record (`useDetailParam`): the app writes nothing for that. `useSubScreen()` says whether a phone shows the list. From `md`, with a `ListReaderLayout` in the page, it turns into a trigger beside the title (in the route header) that opens a dropdown list of its items (groups, icon or `leading` mark, `meta`, a check on the active one; not the `header`, the sections' `actions` or the appearance row: a `header` that is the page's main action also goes in `actions`) while list + reader + SubNav do not fit (920 / 984 / 1032px of page content for `listWidth` sm / md / lg, #196). From `md` the card collapses to an icon rail (no icon: tap any empty area of it, or Alt / ⌥ + `[`; one visually hidden toggle button for the keyboard), remembered per page. |
| `hideSubNav` | `boolean \| PaneHideOptions` | `true` | Kept as an alias (since round 114b the `SubNav` of a two-column page always collapses to a rail while it sits beside the content: a tap on any empty area of its card, Alt / ⌥ + `[`, remembered per page): `hideSubNav` no longer adds the toggle. Pass options to start collapsed (`defaultHidden`), to name the remembered choice (`storageKey`, default: one per page), to turn the shortcut off or to be told of a change; `false` takes the toggle and the shortcut away (the card stays 240px). On a phone's screens or as a header trigger nothing changes. |
| `split` | `boolean` | `false` | The content beside the `SubNav` is a split layout of your own (more than one panel): no panel title row, no 672px column, and the active item's `actions` stay in the page's title row. Nothing to pass for a `ListReaderLayout` or a `WorkspaceLayout`, or for horizontal `ResizablePanels` that are a direct child of the page, unless it mounts only after loading (a spinner or skeleton first): the Page cannot see it until then, so pass `split` for that item from the start, or the title row and the 672px column show while it loads and then go. Only for one item: `split={active === "board"}`. |
| `title` | `React.ReactNode` |  | Page heading: a string / node rendered via `PageTitle` (18/400 UI sans by default), or leave out when `tabs` is big `TextTabs`. Under `AppShell` from `md` it is drawn in the route header (one line, an ellipsis when long; the header's trail then shows only the parents), not in the card; a phone keeps the title row. From `md`, desktop included, a page with a parent keeps its title in the card, large (the header has the parents as a small overline link and takes a copy of the title once it has scrolled away). |
| `state` | `RecordState` |  | A record's detail page: its state, marked beside the title (`PageTitle state`). Ignored with big `TextTabs`. |
| `titleVariant` | `'work' \| 'reading'` | `"work"` | On a `"reading"` page, `"reading"` opts into the 44 / 500 display title (`text-title-xl`). Ignored on other layouts. |
| `largeTitle` | `boolean` | `false` | On touch the title is large and collapses into the route header while the page scrolls (`PageTitle largeTitle`, 1.5.0+). Ignored on a `fixed` page: its title never scrolls. |
| `barTitle` | `string` |  | The text in the route header when the title's own text is not it (`PageTitle barTitle`, 1.5.0+). |
| `actions` | `React.ReactNode` |  | Actions at the right end of the title row (one `inverse` or `primary` action, optional `•••` `Menu` / `RefreshButton`). Under `AppShell` from `md` they are in the route header, before the app-wide tools, and fold into a ⋯ when they do not fit beside the title. Actions of one item of a two-column page's `SubNav` go on that item (`SubNavItem.actions`): here only what works for the whole area. |
| `tabs` | `React.ReactNode` |  | Optional tab bar (`PillTabs`, `Tabs`, `SegmentedControl`, `TextTabs`). Its `sticky` prop keeps it at the top while the page scrolls (it then sits outside the header, above the body); ignored with a `toolbar`, an `intro` or `fixed`. |
| `intro` | `React.ReactNode` |  | Optional lead intro under the title or tabs (28px below). |
| `toolbar` | `React.ReactNode` |  | Optional sticky toolbar / filter row (`StickyContextBar`, `SubpageToolbar`); content sits 16px below it. |
| `children` * | `React.ReactNode` |  | Page blocks (spaced 32px apart; in `fixed` mode, fills the remaining height). |
| `footer` | `React.ReactNode` |  | Optional page footer (`Pagination`, `FormActions`). |
| `className` | `string` |  | Placement and classes of the page. Never a width: a page does not narrow itself (narrow a form column inside it). |

### SubNav

The 240px sub-navigation card of a `two-column` page (`Page layout="two-column" subNav={<SubNav … />}`):
a `bg-card` card, padding 16 / 8, sections separated by a 1px `bg-raised` line, group labels in `text-nav-label` (10 / 500 uppercase
faint, row h32, optional 16px icon actions on the right), and items (h32, `rounded-control`, padding 4 / 16,
`text-control` 12 / 500, 16px icon, 2px apart; inactive `text-muted`, hover `bg-item-hover`, active
`bg-item-selected text-strong`).

From `md`, inside a `Page layout="two-column"`, the card collapses to a rail like the main nav (round 114b): icons only (an item
without an icon shows the initials of its label, like the main nav), the label as a tooltip on the right, `meta` as a quiet count
or dot, the group labels and `header` hidden. The card has no collapse icon (round 114c, E1): a tap or click on any empty area of it
toggles it, Alt / ⌥ + `[` too, and one visually hidden button (`aria-expanded`, `aria-controls`) is there for the keyboard and
screen readers. The choice is remembered per page and set before paint. Below `md` the card is the phone's list screen and is never a rail.

| Prop | Type | Default | Description |
|---|---|---|---|
| `sections` * | `SubNavSection[]` |  |  |
| `activeId` * | `string` |  |  |
| `onSelect` | `(id: string) => void` |  |  |
| `label` | `string` |  | Accessible name of the sub-nav landmark (default locale `subNav`). |
| `header` | `React.ReactNode` |  | Pinned at the top of the card, above the sections: the page's main action (e.g. a full-width compose `Button`). |
| `className` | `string` |  |  |

## Accessibility

- Each section is a labelled ItemGroup; fields use Field (label, hint, error wired); the destructive action asks first (confirmDialog).
- With a SubNav, leaving a section whose form is dirty asks (confirm dialog "Rời đi" / "Ở lại"); a clean section, a section of switches and the danger zone never ask.

## Notes

- With a SubNav, write no section heading and no width: the Page draws the item's name over its content and the 672px column, and SubNavItem.actions sit on that row. With PillTabs, give each PageSection its title and max-w-2xl.
- Where the values live: the saved values above the `Page` (they outlive a section); the typed draft inside the section component (its own `useState` started from the saved values). `dirty` is the draft compared with the saved values; a save writes the draft into the saved values, so `dirty` turns false at once.
- "Rời đi" always drops the draft (Y4): pass `useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) })`. Semi calls `onDiscard` once when the person confirms, before leaving, on every way out (another item, a phone's way back to its list, a tab, a link, Back). It is needed on a phone, where the section stays mounted (hidden) under the list: without it the typed values are still there on return. Coming back shows the saved values and asks nothing. A section with nothing typed never asks.
- One `useUnsavedGuard` per section form, several in one page: each guards only while its own section is on screen, and one SubNav choice asks one question however many guarded forms the section holds. A section of switches that apply at once, and the danger zone, call no guard (X2).
- Keep the active section in `useState` and set it in `onSelect`: the Page alone writes `?sub=`. Render only the active section (`active === id && …`); a phone keeps it mounted (hidden) under the list, which is why the draft is dropped in `onDiscard`.

<!-- GENERATED by scripts/build-docs.mjs from examples/settings-page/ and the types in src/ -->
