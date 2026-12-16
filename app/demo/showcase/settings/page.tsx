"use client";

import { useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  CustomSelect,
  Field,
  FormActions,
  FormErrorSummary,
  Input,
  Item,
  ItemGroup,
  Menu,
  Modal,
  Page,
  SubNav,
  Switch,
  Textarea,
  confirmDialog,
  toast,
  useFormValidation,
  useUnsavedGuard,
  type SubNavSection,
} from "@semi/ui";
import { Logo, type LogoName } from "@semi/ui/logos";

type Key = "shop" | "sales" | "team" | "profile" | "alerts";

const SECTIONS: SubNavSection[] = [
  {
    label: "Cửa hàng",
    items: [
      { id: "shop", label: "Thông tin", icon: "store" },
      { id: "sales", label: "Giao hàng và thanh toán", icon: "truck" },
      { id: "team", label: "Nhân viên", icon: "users" },
    ],
  },
  {
    label: "Của tôi",
    items: [
      { id: "profile", label: "Hồ sơ", icon: "user" },
      { id: "alerts", label: "Thông báo", icon: "bell" },
    ],
  },
];
/** Banks the shop can be paid into: shown with their logo, so the right one is found at a glance. */
const BANKS: { id: LogoName; name: string }[] = [
  { id: "mbb", name: "MB Bank" },
  { id: "vcb", name: "Vietcombank" },
  { id: "tcb", name: "Techcombank" },
  { id: "bidv", name: "BIDV" },
  { id: "ctg", name: "VietinBank" },
  { id: "acb", name: "ACB" },
  { id: "vpb", name: "VPBank" },
  { id: "tpb", name: "TPBank" },
  { id: "agribank", name: "Agribank" },
];

const SHOP = { name: "Gốm Mộc", phone: "0917 225 880", email: "chao@gommoc.example.com", address: "Xóm 3, Bát Tràng, Gia Lâm, Hà Nội" };
const PROFILE = { name: "Nguyễn Hoài An", email: "an@gommoc.example.com", signature: "Hoài An, Gốm Mộc" };
const SALES = { fee: "30.000", free: "800.000", bank: "mbb", account: "0680 1122 8899" };

type Values = Record<string, string>;

/**
 * A form that knows what is saved: Huỷ goes back to it, Lưu keeps it. The typed values live in the form's own section; what is
 * saved lives above, in the page. "Rời đi" (another item, the list) puts the draft back to the saved values (Y4): on a phone
 * the section stays mounted under the list, so unmounting alone would not drop it.
 */
function useDraft<T extends Values>(saved: T, commit: (values: T) => void) {
  const [values, setValues] = useState(saved);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  // a stored record being edited: the guard belongs to this item and asks only here; "Rời đi" drops the draft on every device
  useUnsavedGuard(dirty, { onDiscard: () => setValues(saved) });
  return {
    values,
    dirty,
    set: (key: keyof T, value: string) => setValues((v) => ({ ...v, [key]: value })),
    reset: () => setValues(saved),
    // no toast: the values are on screen and Lưu goes off
    save: () => commit(values),
  };
}

type Saved<T extends Values> = { saved: T; onSave: (values: T) => void };

function ShopForm({ saved, onSave }: Saved<typeof SHOP>) {
  const shop = useDraft(saved, onSave);
  const form = useFormValidation(shop.values, {
    name: (v) => (v.trim() ? undefined : "Nhập tên cửa hàng."),
    email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? undefined : "Email chưa đúng, ví dụ ten@cuahang.vn."),
  });
  return (
    <form
      noValidate
      // beside the SubNav the column can be narrower than the screen (iPad upright): the pair follows the column
      className="@container flex flex-col gap-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (form.validate()) shop.save();
      }}
    >
      <Field label="Tên cửa hàng" required error={form.errors.name}>
        <Input value={shop.values.name} onChange={(e) => shop.set("name", e.target.value)} onBlur={form.blur("name")} />
      </Field>
      <div className="grid gap-stack @md:grid-cols-2">
        <Field label="Số điện thoại" kind="tel">
          <Input value={shop.values.phone} onChange={(e) => shop.set("phone", e.target.value)} />
        </Field>
        <Field label="Email nhận thư khách" kind="email" required error={form.errors.email}>
          <Input value={shop.values.email} onChange={(e) => shop.set("email", e.target.value)} onBlur={form.blur("email")} />
        </Field>
      </div>
      <Field label="Địa chỉ lấy hàng">
        <Textarea rows={2} value={shop.values.address} onChange={(e) => shop.set("address", e.target.value)} />
      </Field>
      <FormErrorSummary errors={form.errors} />
      <FormActions disabled={!shop.dirty} onCancel={shop.dirty ? shop.reset : undefined} />
    </form>
  );
}

function SalesForm({ saved, onSave }: Saved<typeof SALES>) {
  const sales = useDraft(saved, onSave);
  return (
    <form
      className="flex flex-col gap-stack"
      onSubmit={(e) => {
        e.preventDefault();
        sales.save();
      }}
    >
      <div className="grid gap-stack sm:grid-cols-2">
        <Field label="Phí giao (₫)" kind="money">
          <Input value={sales.values.fee} onChange={(e) => sales.set("fee", e.target.value)} />
        </Field>
        <Field label="Miễn phí giao từ (₫)" kind="money">
          <Input value={sales.values.free} onChange={(e) => sales.set("free", e.target.value)} />
        </Field>
        <Field label="Ngân hàng">
          <CustomSelect
            variant="field"
            placeholder="Ngân hàng"
            iconsInList
            value={sales.values.bank}
            onChange={(v) => sales.set("bank", v)}
            options={BANKS.map((b) => ({ value: b.id, label: b.name, icon: <Logo name={b.id} size="sm" /> }))}
          />
        </Field>
        <Field label="Số tài khoản nhận tiền" kind="number">
          <Input value={sales.values.account} onChange={(e) => sales.set("account", e.target.value)} />
        </Field>
      </div>
      <FormActions disabled={!sales.dirty} onCancel={sales.dirty ? sales.reset : undefined} />
    </form>
  );
}

function ProfileForm({ saved, onSave }: Saved<typeof PROFILE>) {
  const profile = useDraft(saved, onSave);
  return (
    <form
      className="flex flex-col gap-stack"
      onSubmit={(e) => {
        e.preventDefault();
        profile.save();
      }}
    >
      <Field label="Họ tên">
        <Input value={profile.values.name} onChange={(e) => profile.set("name", e.target.value)} />
      </Field>
      <Field label="Email đăng nhập" kind="email">
        <Input value={profile.values.email} onChange={(e) => profile.set("email", e.target.value)} />
      </Field>
      <Field label="Chữ ký cuối thư">
        <Textarea rows={2} value={profile.values.signature} onChange={(e) => profile.set("signature", e.target.value)} />
      </Field>
      <FormActions disabled={!profile.dirty} onCancel={profile.dirty ? profile.reset : undefined} />
    </form>
  );
}

export default function SettingsPage() {
  // the URL (`?sub=`) is the page's: it calls `onSelect` for a shared link, a reload and Back
  const [section, setSection] = useState<Key>("shop");
  // what is saved lives here; the typed values live in each section's form
  const [shop, setShop] = useState(SHOP);
  const [profile, setProfile] = useState(PROFILE);
  const [sales, setSales] = useState(SALES);
  const [on, setOn] = useState({ cod: true, bank: true, wallet: true, pickup: false, newOrder: true, mail: true, stock: true, report: false });
  const [members, setMembers] = useState([
    { email: "an@gommoc.example.com", name: "Nguyễn Hoài An", role: "owner" },
    { email: "linh@gommoc.example.com", name: "Vũ Khánh Linh", role: "staff" },
    { email: "tung@gommoc.example.com", name: "Đặng Thanh Tùng", role: "packer" },
  ]);
  // the typed address outlives the dialog: closing it (×, Back) keeps it for the next time
  const [invite, setInvite] = useState("");
  const [inviting, setInviting] = useState(false);

  const flip = (key: keyof typeof on, label: string, description?: string) => (
    <Item
      title={label}
      description={description}
      actions={
        <Switch
          checked={on[key]}
          onChange={(v) => setOn((s) => ({ ...s, [key]: v }))}
          aria-label={label}
        />
      }
    />
  );

  const removeMember = (email: string) => {
    const before = members;
    const who = members.find((m) => m.email === email)!;
    void confirmDialog({ title: `Gỡ ${who.name}?`, message: "Người này không đăng nhập được vào cửa hàng nữa.", confirmLabel: "Gỡ", tone: "danger" }).then((ok) => {
      if (!ok) return;
      setMembers((ms) => ms.filter((m) => m.email !== email));
      toast.undo(`Đã gỡ ${who.name}`, () => setMembers(before));
    });
  };

  const inviteOk = /^\S+@\S+\.\S+$/.test(invite);
  const [inviteTried, setInviteTried] = useState(false);
  const closeInvite = () => {
    setInviting(false);
    setInviteTried(false);
  };
  const sendInvite = () => {
    if (!inviteOk) return setInviteTried(true);
    // an email goes out: held while "Hoàn tác" shows, and undo brings the form back
    const to = invite;
    closeInvite();
    setInvite("");
    const reopen = () => {
      setInvite(to);
      setInviting(true);
    };
    toast.undo(`Đã gửi lời mời tới ${to}`, reopen, { onCommit: () => {} /* send here */ });
  };

  // inviting belongs to the staff section only
  const sections = SECTIONS.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.id === "team"
        ? {
            ...item,
            actions: (
              <Button variant="inverse" icon="plus" onClick={() => setInviting(true)}>
                Mời người
              </Button>
            ),
          }
        : item,
    ),
  }));

  return (
    <Page
      layout="two-column"
      // the area, not the section: on a phone this title heads the list of sections
      title="Cài đặt"
      subNav={<SubNav label="Mục cài đặt" sections={sections} activeId={section} onSelect={(id) => setSection(id as Key)} />}
    >
      {/* no heading and no width here: the Page draws the item's title row and its column */}
      <div className="flex flex-col gap-section">
        {section === "shop" && <ShopForm saved={shop} onSave={setShop} />}

        {section === "sales" && (
          <>
            <SalesForm saved={sales} onSave={setSales} />
            <ItemGroup label="Khách được chọn" showLabel>
              {flip("cod", "Thu khi giao (COD)")}
              {flip("bank", "Chuyển khoản")}
              {flip("wallet", "Ví điện tử")}
              {flip("pickup", "Đến xưởng lấy hàng")}
            </ItemGroup>
          </>
        )}

        {section === "team" && (
          <ItemGroup label="Nhân viên">
            {members.map((m) => (
              <Item
                key={m.email}
                media={<Avatar name={m.name} size="sm" />}
                title={m.name}
                description={m.email}
                meta={m.role === "owner" ? <Badge>Chủ cửa hàng</Badge> : undefined}
                actions={
                  m.role === "owner" ? undefined : (
                    <>
                      <CustomSelect
                        aria-label={`Vai trò của ${m.name}`}
                        placeholder="Vai trò"
                        value={m.role}
                        onChange={(role) => setMembers((ms) => ms.map((x) => (x.email === m.email ? { ...x, role } : x)))}
                        options={[
                          { value: "staff", label: "Bán hàng" },
                          { value: "packer", label: "Đóng gói" },
                        ]}
                        align="right"
                      />
                      <Menu inRow label={`Thao tác với ${m.name}`} items={[{ label: "Gỡ khỏi cửa hàng", icon: "trash", danger: true, onSelect: () => removeMember(m.email) }]} />
                    </>
                  )
                }
              />
            ))}
          </ItemGroup>
        )}

        {section === "profile" && <ProfileForm saved={profile} onSave={setProfile} />}

        {section === "alerts" && (
          <ItemGroup label="Báo cho tôi khi">
            {flip("newOrder", "Có đơn mới")}
            {flip("mail", "Khách gửi thư")}
            {flip("stock", "Hàng sắp hết")}
            {flip("report", "Tổng kết ngày", "Gửi qua email lúc 20:00")}
          </ItemGroup>
        )}
      </div>

      <Modal
        open={inviting}
        onClose={closeInvite}
        title="Mời người vào cửa hàng"
        closeOnBackdrop={false}
        footer={<FormActions placement="modal" create submitLabel="Gửi lời mời" onCancel={closeInvite} onSubmit={sendInvite} />}
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            sendInvite();
          }}
        >
          <Field label="Email" kind="email" required error={inviteTried && !inviteOk ? "Email chưa đúng, ví dụ ten@cuahang.vn." : undefined}>
            <Input data-autofocus value={invite} onChange={(e) => setInvite(e.target.value)} onBlur={() => invite && setInviteTried(true)} />
          </Field>
        </form>
      </Modal>
    </Page>
  );
}
