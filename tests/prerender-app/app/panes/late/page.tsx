"use client";

// What arrives or changes while the page is open (#250): the options, the sub-nav, the title, ReaderHeader, the layout
// itself, the route key of `enter`. The switches are clicked by script, so the focus stays where the test put it.
import React, { useState } from "react";
import { Accordion, Button, CustomCombobox, CustomSelect, DatePicker, Item, ListReaderLayout, Menu, MultiCombobox, Page, Popover, ReaderHeader, SubNav } from "@semi/ui";

const OPTIONS = ["Một", "Hai", "Ba"].map((label) => ({ value: label, label }));

/** Triggers that open something over the page, and ones that only unfold what is in place. */
function Popups({ at }: { at: string }) {
  const [value, setValue] = useState("");
  const [many, setMany] = useState<string[]>([]);
  return (
    <div data-popups={at} className="flex flex-wrap gap-2">
      <CustomSelect aria-label="Chọn" value={value} onChange={setValue} options={OPTIONS} />
      <CustomCombobox aria-label="Gõ chọn" value={value} onChange={setValue} options={["Một", "Hai"]} />
      <MultiCombobox label="Nhiều" value={many} onChange={setMany} options={OPTIONS} />
      <Menu label="Thao tác" items={[{ label: "Mở", onSelect: () => undefined }]} trigger={<Button>Thao tác</Button>} />
      <Popover label="Khung nổi" trigger={<Button>Khung nổi</Button>}>
        <Button>Trong khung</Button>
      </Popover>
      <DatePicker aria-label="Ngày" value="" onChange={() => undefined} />
      <Accordion items={[{ key: "a", title: "Mục gập", content: "Nội dung" }]} defaultValue={["a"]} />
      <div role="tree" aria-label="Cây">
        <div role="treeitem" aria-expanded aria-selected={false} tabIndex={0}>
          Nhánh
        </div>
      </div>
      <button type="button" aria-expanded aria-controls={`drawn-${at}`}>
        Bung danh sách
      </button>
      <button type="button" aria-expanded aria-controls="outside">
        Khung của app
      </button>
      <div role="listbox" id={`drawn-${at}`} aria-label="Bung ra">
        <div role="option" aria-selected={false}>
          Dòng bung
        </div>
      </div>
    </div>
  );
}

export default function PanesLatePage() {
  const [on, setOn] = useState<Record<string, boolean>>({});
  const opts = { defaultHidden: Boolean(on.hidden), storageKey: on.key2 ? "late-2" : on.key1 ? "late-1" : undefined };
  return (
    <main className="h-dvh flex flex-col bg-canvas">
      <div className="flex gap-2 p-2">
        {["sub", "hide", "hidden", "key1", "key2", "title", "layout", "header", "rekey", "popups"].map((k) => (
          <button key={k} type="button" data-switch={k} onClick={() => setOn((v) => ({ ...v, [k]: !v[k] }))}>
            {k}
          </button>
        ))}
      </div>
      {on.popups && (
        <div role="listbox" id="outside" aria-label="Khung của app">
          <div role="option" aria-selected={false}>
            Dòng ngoài
          </div>
        </div>
      )}
      <Page
        layout="two-column"
        fixed
        enter
        hideSubNav={on.hide ? opts : false}
        title={on.title ? "Thư" : undefined}
        subNav={on.sub ? <SubNav label="Mục" activeId="a" sections={[{ items: [{ id: "a", label: "Tài khoản", onClick: () => undefined }] }]} /> : undefined}
      >
        <div role="listbox" aria-label="Trong thẻ">
          <div role="option" aria-selected tabIndex={0}>
            Dòng trong thẻ
          </div>
        </div>
        {on.popups && <Popups at="main" />}
        {on.layout && (
          <ListReaderLayout
            open
            openKey="1"
            onClose={() => undefined}
            hideList={on.hide && opts}
            list={
              <>
                {on.popups && <Popups at="list" />}
                <Item title="Thư 1" selected onClick={() => undefined} />
              </>
            }
            reader={
              <>
                {on.header && <ReaderHeader key={on.rekey ? "b" : "a"} title="Thư 1" />}
                <div role="listbox" aria-label="Trong thư">
                  <div role="option" aria-selected tabIndex={0}>
                    Tệp đính kèm
                  </div>
                </div>
                {on.popups && <Popups at="reader" />}
                <textarea aria-label="Trả lời" />
              </>
            }
          />
        )}
      </Page>
    </main>
  );
}
