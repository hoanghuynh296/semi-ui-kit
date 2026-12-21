"use client";

// The history model (tests/history-model.spec.ts): a two-column page with folders (`?sub=`), records (`?open=`), a
// dirty form and a link to itself, as an app's nav has. `?app=close|params`: an app that closes the record itself; `?app=discard`: one that drops its draft on "Rời đi".
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "../../../../../../../src/Button";
import { confirmDelete, ConfirmHost } from "../../../../../../../src/confirmDialog";
import { useDetailParam } from "../../../../../../../src/DetailOverlay";
import { replaceFilters } from "../../../../../../../src/urlState";
import { Input } from "../../../../../../../src/Field";
import { ListReaderLayout, ReaderHeader } from "../../../../../../../src/ListReader";
import { Page, SubNav } from "../../../../../../../src/Page";
import { useUnsavedGuard } from "../../../../../../../src/useUnsavedGuard";

const FOLDERS = [
  { id: "all", label: "Tất cả nguồn" },
  { id: "zalo", label: "Zalo" },
  { id: "facebook", label: "Facebook" },
  { id: "profile", label: "Hồ sơ" },
  { id: "ship", label: "Giao hàng và thanh toán" },
];

function History() {
  const [folder, setFolder] = useState("all");
  const [name, setName] = useState("Hoài An");
  const [gone, setGone] = useState<string[]>([]);
  const detail = useDetailParam();
  const router = useRouter();
  // `?app=discard`: an app that drops its draft in "Rời đi" (onDiscard); without it the draft is kept above the guard
  useUnsavedGuard(name !== "Hoài An", { onDiscard: () => { if (new URLSearchParams(window.location.search).get("app") === "discard") setName("Hoài An"); } });
  const rows = ["a", "b"].map((n) => `${folder}-${n}`).filter((id) => !gone.includes(id));
  const select = (id: string) => {
    const app = new URLSearchParams(window.location.search).get("app");
    setFolder(id);
    if (app === "close") detail.close();
    if (app === "params") replaceFilters({ open: [] }, undefined, "");
  };
  return (
    <Page
      layout="two-column"
      fixed
      title="Thư"
      subNav={<SubNav label="Nguồn thư" sections={[{ items: FOLDERS }]} activeId={folder} onSelect={select} />}
      actions={
        // as a compose does: the list follows the message, which opens
        <Button variant="inverse" icon="plus" onClick={() => { if (folder !== "all") setFolder("facebook"); detail.open("new"); }}>
          Tin nhắn mới
        </Button>
      }
    >
      {folder === "profile" ? (
        <div className="flex max-w-xs flex-col gap-2">
          <Input aria-label="Họ tên" value={name} onChange={(e) => setName(e.target.value)} />
          <Link href="/phone/data/history" className="text-ui text-strong">Trang này</Link>
        </div>
      ) : (
        <ListReaderLayout
          open={detail.openId !== null}
          openKey={detail.openId ?? undefined}
          onClose={detail.close}
          list={
            <div className="flex flex-col items-start gap-2">
              {rows.map((id) => (
                <button key={id} type="button" onClick={() => detail.open(id)} className="text-ui text-strong">{`Thư ${id}`}</button>
              ))}
              <Link href="/phone/data/history" className="text-ui text-strong">Trang này</Link>
            </div>
          }
          reader={
            <>
              <ReaderHeader
                title={`Đang đọc ${detail.openId}`}
                action={<Button onClick={detail.close}>Đóng thư</Button>}
                moreActions={[
                  {
                    label: "Xoá thư",
                    danger: true,
                    onSelect: () =>
                      void confirmDelete({ name: "thư" }).then((ok) => {
                        if (!ok) return;
                        setGone((g) => [...g, detail.openId!]);
                        detail.close();
                      }),
                  },
                ]}
              />
              <p className="text-ui text-body">Nội dung</p>
              <button type="button" onClick={() => router.refresh()} className="self-start text-ui text-strong">Làm mới</button>
            </>
          }
        />
      )}
    </Page>
  );
}

export default function HistoryPage() {
  return (
    <Suspense>
      <History />
      {/* outside the Page: a phone's list screen hides the page's content */}
      <ConfirmHost />
    </Suspense>
  );
}
