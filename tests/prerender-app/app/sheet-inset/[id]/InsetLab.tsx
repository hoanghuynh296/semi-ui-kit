"use client";

// #247: a non-modal sheet over AppShell, one page per scroll mode and per thing that sits at the bottom of the screen.
import { useState } from "react";
import "./inset.css";
import { AppShell } from "../../../../../src/AppShell";
import { Button } from "../../../../../src/Button";
import { ChatComposer, ChatPanel, ChatView } from "../../../../../src/Chat";
import { Drawer, type DrawerDetent } from "../../../../../src/Drawer";
import { Field, Input } from "../../../../../src/Field";
import { FormActions } from "../../../../../src/FormActions";
import { Item, ItemGroup } from "../../../../../src/Item";
import { ListReaderLayout } from "../../../../../src/ListReader";
import { Modal } from "../../../../../src/Modal";
import { Page } from "../../../../../src/Page";
import { PageEnter } from "../../../../../src/PageEnter";
import { startTask, TaskHost } from "../../../../../src/TaskHost";
import { WorkspaceLayout } from "../../../../../src/WorkspaceLayout";

const BOTH: readonly DrawerDetent[] = ["medium", "large"];

function Rows({ n = 30 }: { n?: number }) {
  return (
    <ItemGroup label="Đơn hàng">
      {Array.from({ length: n }, (_, i) => <Item key={i} title={`Đơn ${2041 + i}`} onClick={() => {}} />)}
    </ItemGroup>
  );
}

/** flush: the page in a wrapper of the app's that its rows run past (wrap-inner: that scrolls them itself). */
const WRAP: Record<string, string> = { "wrap-flex": "flex-1 min-h-0", "wrap-full": "h-full", "wrap-min": "min-h-full", "wrap-inner": "flex-1 min-h-0 overflow-y-auto" };
const CONTAINER: Record<string, string> = { gap: "gap-6", between: "justify-between", grid: "grid" };

function ChatPage() {
  const [text, setText] = useState("");
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <ChatView label="Trò chuyện" composer={<ChatComposer value={text} onChange={setText} onSend={() => {}} onStop={() => {}} busy={false} />}>
        {Array.from({ length: 30 }, (_, i) => <p key={i}>Tin {i + 1}</p>)}
      </ChatView>
    </div>
  );
}

export function InsetLab({ mode }: { mode: string }) {
  const [open, setOpen] = useState(false);
  const [two, setTwo] = useState(false);
  const [modal, setModal] = useState(false);
  const [shell, setShell] = useState(0);
  const [nav, setNav] = useState("orders");
  const task = () => void startTask({ label: "Đang tải lên", value: 40, onCancel: () => {} });
  const is = (m: string) => mode === m || mode === `tabs-${m}`;
  const openers = (
    <div className="flex flex-wrap gap-2">
      <Button data-open="" onClick={() => setOpen(true)}>Mở bảng</Button>
      <Button data-open-modal="" onClick={() => setModal(true)}>Mở hộp thoại</Button>
      <Button data-task="" onClick={task}>Tải lên</Button>
    </div>
  );
  const page = is("fixed") ? (
    <Page fixed title="Đơn hàng" actions={openers}>
      <ListReaderLayout list={<Rows />} reader={null} open={false} onClose={() => {}} />
    </Page>
  ) : is("flush") ? (
    <Page title="Đơn hàng" actions={openers}>
      <Rows />
    </Page>
  ) : is("form") ? (
    <Page title="Sửa đơn" actions={openers}>
      {Array.from({ length: 12 }, (_, i) => <Field key={i} label={`Ô ${i + 1}`}><Input /></Field>)}
      <FormActions onCancel={() => {}} onSubmit={() => {}} />
    </Page>
  ) : is("work") ? (
    <>
      {openers}
      <WorkspaceLayout panel={<Rows n={10} />} action={<Button variant="primary" fullWidth>Gửi</Button>} result={<Rows n={10} />} />
    </>
  ) : is("chat") ? (
    <>
      {openers}
      <ChatPage />
    </>
  ) : mode in WRAP ? (
    <div className={WRAP[mode]}>
      {openers}
      <Rows />
    </div>
  ) : is("page") ? (
    <Page title="Đơn hàng" actions={openers}>
      <Rows />
    </Page>
  ) : is("enter") ? (
    <PageEnter>
      <Page title="Đơn hàng" actions={openers}>
        <Rows />
      </Page>
    </PageEnter>
  ) : is("dock") ? (
    <div className="relative flex-1 min-h-0">
      {openers}
      <ChatPanel placement="workspace" title="Trợ lý" onClose={() => {}} resizable={false}>
        <Input aria-label="Tin nhắn" />
      </ChatPanel>
    </div>
  ) : is("short") ? (
    <>
      {openers}
      <p data-last="">Chỉ một dòng</p>
    </>
  ) : (
    <>
      {openers}
      <Rows />
    </>
  );
  return (
    <div>
      <TaskHost />
        <AppShell
          key={shell}
          flush={mode in WRAP || is("dock") || is("enter") || is("flush") || is("fixed") || is("chat") || is("form")}
          containerClassName={CONTAINER[mode]}
          page={is("fixed") || is("chat") || is("dock") ? "fixed" : "scroll"}
          mobileNav={mode.startsWith("tabs") ? "tabs" : "drawer"}
          productName="Semi"
          sections={[
            {
              items: [
                { id: "orders", label: "Đơn hàng", icon: "bag", onClick: () => setNav("orders") },
                { id: "stock", label: "Kho", icon: "box", onClick: () => setNav("stock"), children: [{ id: "in", label: "Nhập kho", href: "#in" }, { id: "out", label: "Xuất kho", href: "#out" }] },
                { id: "sheet", label: "Mở bảng đơn", icon: "file", onClick: () => setOpen(true) },
                { id: "task", label: "Chạy việc", icon: "upload", onClick: task },
                { id: "chain", label: "Chạy hai việc", icon: "refresh", onClick: () => { task(); setOpen(false); setTimeout(() => startTask({ label: "Việc hai", onCancel: () => {} }), 2500); } },
                { id: "shut", label: "Đóng bảng đơn", icon: "close", onClick: () => setOpen(false) },
                { id: "dialog", label: "Mở từ menu", icon: "info", onClick: () => setModal(true) },
                ...Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, label: `Mục ${i + 1}`, icon: "folder" as const })),
              ],
            },
          ]}
          activeId={nav}
          onSelect={(id) => {
            setNav(id);
            if (mode.startsWith("tabs") && id === "sheet") setOpen(true); // a tab calls onSelect only
          }}
          header={{}}
        >
          {page}
        </AppShell>
      <Drawer open={open} onClose={() => setOpen(false)} side="bottom" detents={BOTH} nonModalAtMedium title="Đơn 2041" footer={<><Button data-remount="" onClick={() => setShell((n) => n + 1)}>Dựng lại</Button><Button data-two="" onClick={() => setTwo(true)}>Mở bảng trên</Button></>}>
        <Field label="Ghi chú"><Input /></Field>
        {Array.from({ length: 12 }, (_, i) => <p key={i}>Mốc {i + 1}</p>)}
      </Drawer>
      <Drawer open={two} onClose={() => setTwo(false)} side="bottom" detents={BOTH} nonModalAtMedium title="Bảng trên">
        <p>Chi tiết</p>
      </Drawer>
      <Modal open={modal} onClose={() => setModal(false)} title="Hộp thoại">
        <Button>Xong</Button>
      </Modal>
    </div>
  );
}
