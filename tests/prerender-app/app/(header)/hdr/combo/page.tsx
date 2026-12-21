"use client";

import { useState, useSyncExternalStore } from "react";
import { BarActions, Button, FilterChipRow, Item, ListReaderLayout, Modal, Page, ReaderHeader, SearchPill, StickyContextBar, SubNav, useDetailParam } from "@semi/ui";

const ROWS = Array.from({ length: 14 }, (_, i) => ({ id: `r-${i + 1}`, title: `Return request ${i + 1}`, from: "Ada" }));

// Round 114c, the three parts together: a page with a parent (E9: ORDERS above the large title on a tablet), a SubNav that has no room
// beside a list + reader (E7: its trigger is a dropdown in the header) and a search, plus two page actions. Round 114d, F1: beside the
// reader the search is at the top of the list's panel; `?search=header` puts it in the header (`place="header"`), where its fold is checked
export default function Combo() {
  const detail = useDetailParam("open");
  const [box, setBox] = useState("open");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  // `?modal=1`: a real Modal the nav-layer test opens over the md nav layer
  const [dlg, setDlg] = useState(false);
  const place = useSyncExternalStore(
    () => () => undefined,
    () => (window.location.search.includes("search=header") ? ("header" as const) : ("auto" as const)),
    () => "auto" as const,
  );
  const withModal = useSyncExternalStore(
    () => () => undefined,
    () => window.location.search.includes("modal=1"),
    () => false,
  );
  const rows = ROWS.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()) && (!sel.length || sel.includes(box)));
  const open = rows.find((r) => r.id === detail.openId) ?? null;
  return (
    <>
    <Page
      layout="two-column"
      fixed
      title="Returns"
      actions={
        <>
          <Button variant="secondary">Export</Button>
          {withModal && <Button variant="secondary" onClick={() => setDlg(true)}>Open dialog</Button>}
          <Button variant="inverse" icon="plus">Add return</Button>
        </>
      }
      subNav={
        <SubNav
          label="Status"
          activeId={box}
          onSelect={setBox}
          sections={[{ label: "Status", items: [{ id: "open", label: "Open", icon: "inbox", meta: 14 }, { id: "closed", label: "Closed", icon: "check" }] }]}
        />
      }
      toolbar={
        <StickyContextBar label="Search and filter returns">
          <SearchPill value={q} onChange={setQ} place={place} label="Search returns" debounce={0} focusKey="/" actions={<BarActions actions={[{ key: "refresh", label: "Refresh", icon: "refresh", onSelect: () => {} }]} />} />
          <FilterChipRow
            className="max-sm:hidden"
            filters={[{ key: "box", label: "Box", options: [{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }], selected: sel }]}
            onChange={(_, v) => setSel(v)}
            onClear={() => setSel([])}
          />
        </StickyContextBar>
      }
    >
      <ListReaderLayout
        open={open !== null}
        openKey={open?.id}
        recordTitle={open?.title}
        onClose={detail.close}
        listLabel="Returns"
        readerLabel="Return"
        list={rows.map((r) => (
          <Item key={r.id} title={r.title} description={r.from} selected={r.id === open?.id} onClick={() => detail.open(r.id)} />
        ))}
        reader={open && <ReaderHeader title={open.title} />}
      />
    </Page>
    <Modal open={dlg} onClose={() => setDlg(false)} title="Test dialog">
      <input aria-label="Dialog field" />
    </Modal>
    </>
  );
}
