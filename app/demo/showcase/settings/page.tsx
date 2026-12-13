"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Card,
  confirmDelete,
  CustomSelect,
  Field,
  FormActions,
  FormErrorSummary,
  Input,
  Item,
  ItemGroup,
  Page,
  PageSection,
  PillTabs,
  Switch,
  toast,
  useFormValidation,
  useTabParam,
  useUnsavedGuard,
} from "@semi/ui";
import { useShowcase } from "../context";
import { Region } from "../Region";

const TABS = [
  { key: "general", label: "Chung", icon: "settings" },
  { key: "notifications", label: "Thông báo", icon: "bell" },
  { key: "data", label: "Dữ liệu", icon: "shield" },
] as const;
const EMPTY = { name: "Kho trung tâm", email: "kho@example.com", currency: "vnd" };

export default function ShowcaseSettings() {
  const [tab, setTab] = useTabParam<(typeof TABS)[number]["key"]>("general", { values: TABS.map((t) => t.key) });
  const [values, setValues] = useState(EMPTY);
  const [saved, setSaved] = useState(EMPTY);
  const [notify, setNotify] = useState(true);
  const [digest, setDigest] = useState(false);
  const form = useFormValidation(values, {
    name: (v) => (v.trim().length >= 3 ? undefined : "Tên kho cần ít nhất 3 ký tự."),
    email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? undefined : "Email chưa đúng, ví dụ ten@example.com."),
  });
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const { confirmLeave } = useUnsavedGuard(dirty);
  const { setOrders, leaveGuard } = useShowcase();
  useEffect(() => {
    leaveGuard.current = confirmLeave;
    return () => {
      leaveGuard.current = null;
    };
  }, [leaveGuard, confirmLeave]);
  const set = (key: keyof typeof EMPTY) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  const removeAll = async () => {
    if (!(await confirmDelete({ name: "toàn bộ đơn mẫu", message: "Không hoàn tác được." }))) return;
    setOrders([]);
    toast.success("Đã xoá dữ liệu mẫu");
  };

  return (
    <Page className="[&_[data-page-body]]:max-w-2xl [&_[data-form-actions]]:!mx-0 [&_[data-form-actions]]:!px-0" title="Cấu hình" tabs={<PillTabs label="Mục cấu hình" value={tab} onChange={setTab} items={[...TABS]} />}>
      {tab === "general" && (
        <Region n={4}>
          <form
            noValidate
            className="flex flex-col gap-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.validate()) return;
              setSaved(values);
              toast.success("Đã lưu cấu hình");
            }}
          >
            <Field label="Tên kho" required error={form.errors.name}>
              <Input value={values.name} onChange={(e) => set("name")(e.target.value)} onBlur={form.blur("name")} />
            </Field>
            <Field label="Email nhận báo cáo" kind="email" required hint="Nhận tổng kết mỗi thứ Hai." error={form.errors.email}>
              <Input value={values.email} onChange={(e) => set("email")(e.target.value)} onBlur={form.blur("email")} />
            </Field>
            <Field label="Tiền tệ">
              <CustomSelect
                variant="field"
                value={values.currency}
                onChange={set("currency")}
                options={[
                  { value: "vnd", label: "Đồng (₫)" },
                  { value: "usd", label: "Đô la Mỹ ($)" },
                ]}
              />
            </Field>
            <FormErrorSummary errors={form.errors} />
            <FormActions
              disabled={!dirty}
              onCancel={() =>
                void confirmLeave(() => {
                  setValues(saved);
                  form.reset();
                })
              }
            />
          </form>
        </Region>
      )}
      {tab === "notifications" && (
        <PageSection title="Thông báo">
          <ItemGroup label="Thông báo">
            <Item icon="alert" title="Hàng sắp hết" description="Gửi ngay khi dưới mức tối thiểu" actions={<Switch checked={notify} onChange={setNotify} aria-label="Hàng sắp hết" />} />
            <Item icon="fileText" title="Báo cáo tuần" description="Thứ Hai, 8:00" actions={<Switch checked={digest} onChange={setDigest} aria-label="Báo cáo tuần" />} />
          </ItemGroup>
        </PageSection>
      )}
      {tab === "data" && (
        <Region n={5}>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-ui font-medium text-strong">Dữ liệu đơn hàng mẫu</span>
            <span className="flex gap-2">
              <Button icon="download" onClick={() => toast.info("Bản mẫu: không tạo tệp CSV")}>
                Xuất CSV
              </Button>
              <Button variant="danger" icon="trash" onClick={() => void removeAll()}>
                Xoá tất cả
              </Button>
            </span>
          </Card>
        </Region>
      )}
    </Page>
  );
}
