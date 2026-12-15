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
    <PageSection className="max-w-2xl" title="Không gian làm việc">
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
    </PageSection>
  );
}

function IntegrationsSection({ saved, onSave }: { saved: string; onSave: (next: string) => void }) {
  const [draft, setDraft] = useState(saved);
  const dirty = draft !== saved;
  useUnsavedGuard(dirty, { onDiscard: () => setDraft(saved) });
  return (
    <PageSection className="max-w-2xl" title="Tích hợp">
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
    </PageSection>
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
      {active === "general" && <GeneralSection saved={general} onSave={setGeneral} />}

      {active === "notifications" && (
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

      {active === "integrations" && <IntegrationsSection saved={webhook} onSave={setWebhook} />}

      {active === "danger" && (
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
                if (await confirmDialog({ title: `Xoá ${general.name}?`, message: "Mọi dữ liệu sẽ bị xoá vĩnh viễn.", confirmLabel: "Xoá", tone: "danger" })) {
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
