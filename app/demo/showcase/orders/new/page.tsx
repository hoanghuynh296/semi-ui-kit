"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  CustomCombobox,
  CustomSelect,
  Field,
  FormActions,
  FormErrorSummary,
  Input,
  Item,
  ItemGroup,
  MultiCombobox,
  OptionCards,
  Page,
  Stepper,
  Textarea,
  useFormValidation,
  useRecordCrumb,
  useUnsavedGuard,
} from "@semi/ui";
import { BASE, CHANNEL, CUSTOMERS, PAYMENT, PRODUCTS, money, product, subtotal, type Channel, type Line, type Payment } from "../../_lib/data";
import { useStore } from "../../_lib/store";
import { ChannelMark } from "../../_components/ChannelMark";

const EMPTY = { name: "", phone: "", address: "", note: "", shipping: "30.000" };
/** "30.000" → 30000: the field holds Vietnamese grouping. */
const amount = (text: string) => Number(text.replace(/\D/g, "")) || 0;

export default function NewOrderPage() {
  const { addOrder } = useStore();
  const router = useRouter();
  useRecordCrumb("Tạo đơn");
  const [values, setValues] = useState(EMPTY);
  const [channel, setChannel] = useState<Channel>("facebook");
  const [payment, setPayment] = useState<Payment>("cod");
  const [lines, setLines] = useState<Line[]>([]);
  const [itemsError, setItemsError] = useState<string>();
  const [created, setCreated] = useState<string | null>(null);
  const set = (key: keyof typeof EMPTY, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const form = useFormValidation(values, {
    name: (v) => (v.trim() ? undefined : "Nhập tên khách."),
    phone: (v) => (/^0\d{9}$/.test(v.replace(/\s/g, "")) ? undefined : "Số điện thoại gồm 10 số, bắt đầu bằng 0."),
    address: (v) => (v.trim() ? undefined : "Nhập địa chỉ giao hàng."),
  });

  const dirty = !created && (lines.length > 0 || JSON.stringify(values) !== JSON.stringify(EMPTY));
  const { confirmLeave } = useUnsavedGuard(dirty);
  useEffect(() => {
    // in the form's place: Back from the new order must not land on an empty form
    if (created) void confirmLeave(() => router.replace(`${BASE}orders/?open=${created}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [created]);

  // a known name fills the rest, without overwriting what was typed
  const pickName = (name: string) => {
    const known = CUSTOMERS.find((c) => c.name === name);
    setValues((v) => ({ ...v, name, phone: known && !v.phone ? known.phone : v.phone, address: known && !v.address ? known.address : v.address }));
  };
  const addLine = (productId: string) => {
    if (!productId) return;
    setItemsError(undefined);
    setLines((ls) => (ls.some((l) => l.productId === productId) ? ls.map((l) => (l.productId === productId ? { ...l, qty: l.qty + 1 } : l)) : [...ls, { productId, qty: 1 }]));
  };

  const goods = subtotal({ lines });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const fieldsOk = form.validate();
    if (!lines.length) setItemsError("Thêm ít nhất một sản phẩm.");
    if (!fieldsOk || !lines.length) return;
    const id = addOrder({
      customer: { name: values.name.trim(), phone: values.phone, address: values.address.trim() },
      channel,
      payment,
      paid: false,
      lines,
      shipping: amount(values.shipping),
      note: values.note.trim() || undefined,
    });
    // no toast: the new order opens in front of the person
    setCreated(id);
  };

  return (
    <Page title="Tạo đơn">
      <form onSubmit={save} noValidate className="flex w-full max-w-2xl flex-col gap-section">
        <section className="flex flex-col gap-stack">
          <h2 className="text-overline text-muted">Sản phẩm</h2>
          {lines.length > 0 && (
            <ItemGroup label="Sản phẩm trong đơn">
              {lines.map((l) => {
                const p = product(l.productId);
                return (
                  <Item
                    key={l.productId}
                    title={p.name}
                    description={<span className="tabular-nums">{`${money(p.price)} · còn ${p.stock}`}</span>}
                    actions={
                      <>
                        <Stepper label={`số ${p.name}`} min={1} max={p.stock} value={l.qty} onChange={(qty) => setLines((ls) => ls.map((x) => (x.productId === l.productId ? { ...x, qty } : x)))} />
                        <Button variant="ghost" iconOnly icon="trash" aria-label={`Bỏ ${p.name}`} title="Bỏ" onClick={() => setLines((ls) => ls.filter((x) => x.productId !== l.productId))} />
                      </>
                    }
                  />
                );
              })}
            </ItemGroup>
          )}
          <Field label="Thêm sản phẩm" error={itemsError}>
            <MultiCombobox
              single
              value={[]}
              onChange={(v) => addLine(v[0] ?? "")}
              placeholder="Chọn sản phẩm…"
              searchPlaceholder="Tìm sản phẩm…"
              options={PRODUCTS.map((p) => ({ value: p.id, label: `${p.name} · ${money(p.price)}` }))}
            />
          </Field>
        </section>

        <section className="flex flex-col gap-stack">
          <h2 className="text-overline text-muted">Khách và giao hàng</h2>
          <div className="grid gap-stack sm:grid-cols-2">
            <Field label="Tên khách" required error={form.errors.name}>
              <CustomCombobox value={values.name} onChange={pickName} options={CUSTOMERS.map((c) => c.name)} placeholder="Gõ tên khách" />
            </Field>
            <Field label="Số điện thoại" kind="tel" required error={form.errors.phone}>
              <Input className="max-sm:text-input" value={values.phone} onChange={(e) => set("phone", e.target.value)} onBlur={form.blur("phone")} />
            </Field>
          </div>
          <Field label="Địa chỉ" required error={form.errors.address}>
            <Textarea rows={2} value={values.address} onChange={(e) => set("address", e.target.value)} onBlur={form.blur("address")} />
          </Field>
          <div className="grid gap-stack sm:grid-cols-2">
            <Field label="Kênh">
              <CustomSelect
                variant="field"
                iconsInList
                placeholder="Kênh"
                value={channel}
                onChange={(v) => setChannel(v as Channel)}
                options={(Object.keys(CHANNEL) as Channel[]).map((value) => ({ value, label: CHANNEL[value], icon: <ChannelMark source={value} /> }))}
              />
            </Field>
            <Field label="Phí giao (₫)" kind="money">
              <Input value={values.shipping} onChange={(e) => set("shipping", e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-stack">
          <h2 className="text-overline text-muted">Thanh toán</h2>
          <OptionCards
            label="Cách thanh toán"
            columns={3}
            value={payment}
            onChange={setPayment}
            options={(Object.keys(PAYMENT) as Payment[]).map((value) => ({ value, label: PAYMENT[value] }))}
          />
          <Field label="Ghi chú">
            <Textarea rows={2} value={values.note} onChange={(e) => set("note", e.target.value)} />
          </Field>
        </section>

        <p className="flex items-baseline justify-between gap-3" aria-live="polite">
          <span className="text-ui text-muted">Khách trả</span>
          <span className="font-figure text-figure text-strong tabular-nums">{money(goods + (lines.length ? amount(values.shipping) : 0))}</span>
        </p>
        <FormErrorSummary errors={form.errors} />
        <FormActions create submitLabel="Tạo đơn" onCancel={() => confirmLeave(() => router.push(`${BASE}orders/`))} />
      </form>
    </Page>
  );
}
