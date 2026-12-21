"use client";

// Every row of icon-only controls Semi draws or takes from the app (#250), one per data-row, in the shell with four tools.
import {
  AppHeader, AppShell, BTN_GHOST, BTN_ICON, Button, ChatPanel, DetailOverlay, GuidedEmptyState, HEADER_ICON_BTN, ICON_BTN, Icon, Item,
  Menu, PageTitle, ReaderHeader, RefreshButton, SectionHeader, SubNav, SubpageToolbar, TOUCH_ROW,
} from "@semi/ui";
import { useState } from "react";
import "./touch-spacing.css";

const nop = () => {};
const Row = ({ id, children }: { id: string; children: React.ReactNode }) => <div data-row={id} className="relative p-4">{children}</div>;

export default function TouchSpacing() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  return (
    <AppShell
      productName="Touch"
      sections={[
        { items: [{ id: "a", label: "Orders", icon: "bag", href: "/touch-spacing?to=a" }, { id: "b", label: "Boxes", icon: "box", right: <span>3</span> }, { id: "c", label: "Grid", icon: "grid", menu: [{ label: "One", onSelect: nop }] }] },
      ]}
      pinned={{ label: "Pinned", items: [{ id: "p", label: "Late", icon: "clock", href: "/touch-spacing?to=p" }, { id: "q", label: "VIP", icon: "star", href: "/touch-spacing?to=q" }] }}
      activeId="a"
      mainAction={{ label: "New order", onClick: nop }}
      tools={(["bell", "info", "search", "settings"] as const).map((icon) => ({ id: icon, label: icon, icon, onClick: nop }))}
      header={{ actions: <><Button variant="ghost" iconOnly icon="star" aria-label="Pin" /><Button variant="ghost" iconOnly icon="bell" aria-label="Bell" /></>, account: { name: "Linh", theme: false, items: [{ label: "Account", onSelect: nop }] } }}
    >
      <Row id="page-title"><PageTitle title="Orders" actions={<><RefreshButton onRefresh={nop} /><Menu label="More" items={[{ label: "A", onSelect: nop }]} /><Button icon="plus">Add</Button></>} /></Row>
      <Row id="page-title-text"><PageTitle title="Orders" actions={<><RefreshButton onRefresh={nop} /><Button>Share</Button><Button icon="plus">Add</Button></>} /></Row>
      <Row id="section-header"><SectionHeader title="Rail" actions={<Button size="sm">All</Button>} pager={{ onPrev: nop, onNext: nop, prevDisabled: true }} /></Row>
      <Row id="toolbar"><SubpageToolbar title="Printers" onPrimaryAction={nop} searchValue={query} onSearchChange={setQuery} onRefresh={nop} /></Row>
      <Row id="guide"><GuidedEmptyState title="Start" layout="carousel" steps={[{ title: "A", body: "a", icon: "box" }, { title: "B", body: "b", icon: "box" }]} /></Row>
      <Row id="item"><Item title="DH-1" actions={<><Button size="sm" variant="ghost" iconOnly icon="edit" aria-label="Edit" /><Button size="sm" variant="ghost" iconOnly icon="trash" aria-label="Delete" /></>} /></Row>
      <Row id="reader"><ReaderHeader title="Reader" moreActions={[{ label: "A", onSelect: nop }]} action={<Button iconOnly icon="send" aria-label="Send" />} /></Row>
      <Row id="app-header"><AppHeader title="Tool" className="!static"><button type="button" className={HEADER_ICON_BTN} aria-label="AI"><Icon name="sparkles" /></button><button type="button" className={HEADER_ICON_BTN} aria-label="Help"><Icon name="info" /></button></AppHeader></Row>
      <Row id="app-md"><div className={`flex gap-2 ${TOUCH_ROW}`}><button type="button" className={`${BTN_GHOST} ${BTN_ICON}`} aria-label="One"><Icon name="edit" /></button><Button iconOnly icon="copy" aria-label="Two" /></div></Row>
      <Row id="app-sm"><div className={`flex gap-1 ${TOUCH_ROW}`}><button type="button" className={ICON_BTN} aria-label="One"><Icon name="edit" /></button><button type="button" className={ICON_BTN} aria-label="Two"><Icon name="trash" /></button></div></Row>
      <Row id="app-xs"><div className={`flex gap-1 ${TOUCH_ROW}`}><Button size="xs" iconOnly icon="edit" aria-label="One" /><Button size="xs" iconOnly icon="trash" aria-label="Two" /></div></Row>
      <Row id="subnav">
        <div className="w-60">
          <SubNav activeId="x" sections={[{ label: "Group", actions: [{ icon: "plus", label: "New", onClick: nop }, { icon: "search", label: "Find", onClick: nop }, { icon: "more", label: "Menu", onClick: nop }], items: [{ id: "x", label: "X" }] }]} />
        </div>
      </Row>
      <Row id="chat"><div className="h-64 flex"><ChatPanel placement="workspace" title="Chat" widthKey={null} onClose={nop} onNewChat={nop}>{null}</ChatPanel></div></Row>
      <Button onClick={() => setOpen(true)}>Open detail</Button>
      <DetailOverlay open={open} onClose={() => setOpen(false)} title={"Detail of a long order ".repeat(8)} onCopyLink={nop} index={1} total={3} onPrev={nop} onNext={nop}>x</DetailOverlay>
    </AppShell>
  );
}
