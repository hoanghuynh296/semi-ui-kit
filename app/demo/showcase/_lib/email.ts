import type { IconName, SubNavItem } from "@semi/ui";
import type { LogoName } from "@semi/ui/logos";
import { TODAY } from "./data";

/** The shop's own mailbox. */
export const SHOP = { email: "lienhe@gommoc.example.vn", name: "Gốm Mộc" };

export type ContactGroup = "Nhà cung cấp" | "Vận chuyển" | "Đối tác" | "Khách hàng";
export type Contact = { email: string; name: string; group: ContactGroup; logo?: LogoName };

export const CONTACTS: Contact[] = [
  { email: "banhang@lominhchau.example.vn", name: "Lò gốm Minh Châu", group: "Nhà cung cấp" },
  { email: "ketoan@datsetphulang.example.vn", name: "Đất sét Phù Lãng", group: "Nhà cung cấp" },
  { email: "kinhdoanh@inhungthinh.example.vn", name: "In bao bì Hưng Thịnh", group: "Nhà cung cấp" },
  { email: "doisoat@ghn.example.vn", name: "GHN", group: "Vận chuyển", logo: "ghn" },
  { email: "cskh.hue@viettelpost.example.vn", name: "Viettel Post Huế", group: "Vận chuyển", logo: "viettel-post" },
  { email: "hopdong@ghtk.example.vn", name: "Giao Hàng Tiết Kiệm", group: "Vận chuyển" },
  { email: "nhamoc.dalat@example.vn", name: "Nhà Mộc Đà Lạt", group: "Đối tác" },
  { email: "nguoiban@shopee.example.vn", name: "Shopee Kênh Người Bán", group: "Đối tác", logo: "shopee" },
  { email: "muahang@lamson.example.com", name: "Nội thất Lam Sơn", group: "Khách hàng" },
  { email: "ha.tran@example.com", name: "Trần Thu Hà", group: "Khách hàng" },
  { email: "mai.pham@example.com", name: "Phạm Ngọc Mai", group: "Khách hàng" },
];

const STRANGERS: Record<string, string> = {
  "tritan@quatang-vip.example.net": "Quà tặng tri ân",
  "seo@dichvu-top1.example.net": "Dịch vụ SEO Top 1",
};

export const contact = (email: string) => CONTACTS.find((c) => c.email === email);
export const nameOf = (email: string) => (email === SHOP.email ? SHOP.name : contact(email)?.name ?? STRANGERS[email] ?? email);

export type Attachment = { name: string; size: number };
export type Mail = {
  id: string;
  from: string;
  to: string[];
  cc: string[];
  /** ISO local time, `2026-12-14T08:10`. */
  at: string;
  text: string;
  attachments: Attachment[];
  /** Held in the undo window: not sent yet. */
  sending?: boolean;
};
/** Where a conversation lives; "sent" and "starred" are views over these, as in every mail app. */
export type Folder = "inbox" | "archive" | "spam" | "trash";
export type Conversation = { id: string; subject: string; folder: Folder; unread: boolean; starred: boolean; mails: Mail[] };
export type Draft = {
  id: string;
  to: string[];
  cc: string[];
  subject: string;
  text: string;
  attachments: Attachment[];
  /** A reply joins this conversation when sent. */
  conversationId?: string;
  at: string;
};

export type View = "inbox" | "starred" | "sent" | "drafts" | "archive" | "spam" | "trash";
export const VIEWS: Record<View, { label: string; icon: IconName; tone: NonNullable<SubNavItem["tone"]>; empty: string }> = {
  inbox: { label: "Hộp thư đến", icon: "inbox", tone: "blue", empty: "Không còn thư nào trong hộp thư đến" },
  starred: { label: "Gắn sao", icon: "star", tone: "orange", empty: "Gắn sao cho thư cần quay lại, thư sẽ có ở đây" },
  sent: { label: "Đã gửi", icon: "send", tone: "green", empty: "Chưa gửi thư nào" },
  drafts: { label: "Thư nháp", icon: "fileText", tone: "gray", empty: "Không có thư nháp" },
  archive: { label: "Lưu trữ", icon: "archive", tone: "purple", empty: "Chưa lưu trữ thư nào" },
  spam: { label: "Thư rác", icon: "spam", tone: "rose", empty: "Không có thư rác" },
  trash: { label: "Thùng rác", icon: "trash", tone: "gray", empty: "Thùng rác trống" },
};

const fromShop = (m: Mail) => m.from === SHOP.email;
export const IN_VIEW: Record<Exclude<View, "drafts">, (c: Conversation) => boolean> = {
  inbox: (c) => c.folder === "inbox" && c.mails.some((m) => !fromShop(m)),
  starred: (c) => c.starred && c.folder !== "trash" && c.folder !== "spam",
  sent: (c) => c.folder !== "trash" && c.folder !== "spam" && c.mails.some(fromShop),
  archive: (c) => c.folder === "archive",
  spam: (c) => c.folder === "spam",
  trash: (c) => c.folder === "trash",
};

export const last = (c: Conversation) => c.mails[c.mails.length - 1];
/** The other side of a conversation, as the list names it. */
export const counterpart = (c: Conversation) => {
  const m = c.mails.find((x) => !fromShop(x)) ?? c.mails[0];
  return fromShop(m) ? m.to[0] ?? SHOP.email : m.from;
};

const YESTERDAY = "2026-12-13";
/** The one short time of a list row: the hour today, else the day. */
export const whenShort = (at: string) => {
  const [day, time] = at.split("T");
  return day === TODAY ? time : day === YESTERDAY ? "Hôm qua" : `${day.slice(8)}/${day.slice(5, 7)}`;
};
export const whenLong = (at: string) => {
  const [day, time] = at.split("T");
  return `${day === TODAY ? "Hôm nay" : day === YESTERDAY ? "Hôm qua" : `${day.slice(8)}/${day.slice(5, 7)}`} ${time}`;
};
export const nowIso = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;

export const fileSize = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1000))} KB`;
export const fileIcon = (name: string): IconName =>
  /\.(png|jpe?g|webp|heic)$/i.test(name) ? "image" : /\.(xlsx?|csv)$/i.test(name) ? "fileSpreadsheet" : /\.(zip|rar)$/i.test(name) ? "fileArchive" : "fileText";

const mail = (id: string, from: string, to: string[], at: string, text: string, attachments: Attachment[] = [], cc: string[] = []): Mail => ({
  id,
  from,
  to,
  cc,
  at: at.includes("T") ? at : `${TODAY}T${at}`,
  text,
  attachments,
});
const S = SHOP.email;

export const CONVERSATIONS: Conversation[] = [
  {
    id: "e1",
    subject: "Báo giá men lam đợt tháng 1",
    folder: "inbox",
    unread: true,
    starred: true,
    mails: [
      mail(
        "e1a",
        "banhang@lominhchau.example.vn",
        [S],
        "08:20",
        "Chào chị An,\n\nLò gửi chị báo giá men lam cho đợt nung tháng 1. Giá giữ như quý 4, riêng men lam đậm tăng 6% do giá cobalt lên.\n\nNếu chị chốt trước 20/12, lò xếp được mẻ nung ngày 05/01 và giao trước Tết.\n\nTrân trọng,\nMinh Châu",
        [{ name: "bao-gia-men-lam-T1-2027.pdf", size: 412_000 }, { name: "mau-men-lam.jpg", size: 1_840_000 }],
      ),
    ],
  },
  {
    id: "e2",
    subject: "Đối soát COD tuần 50",
    folder: "inbox",
    unread: true,
    starred: false,
    mails: [
      mail(
        "e2a",
        "doisoat@ghn.example.vn",
        [S],
        "07:05",
        "Kính gửi Gốm Mộc,\n\nGHN gửi bảng đối soát tiền thu hộ tuần 50 (07/12 – 13/12): 14 đơn, tổng thu hộ 9.860.000 ₫, phí giao 420.000 ₫. Tiền sẽ về tài khoản của shop trong ngày 16/12.\n\nShop vui lòng phản hồi trong 3 ngày nếu có chênh lệch.",
        [{ name: "doi-soat-COD-tuan-50.xlsx", size: 38_400 }],
      ),
    ],
  },
  {
    id: "e3",
    subject: "Đơn GM-2309 giao chậm do mưa lớn tại Huế",
    folder: "inbox",
    unread: true,
    starred: false,
    mails: [
      mail(
        "e3a",
        "cskh.hue@viettelpost.example.vn",
        [S],
        "2026-12-13T17:42",
        "Chào shop,\n\nDo mưa lớn kéo dài, các tuyến nội thành Huế tạm dừng phát hàng từ chiều 12/12. Đơn GM-2309 dự kiến giao lại ngày 15/12. Viettel Post xin lỗi vì sự bất tiện.",
      ),
    ],
  },
  {
    id: "e4",
    subject: "Ký gửi 40 sản phẩm dịp Tết",
    folder: "inbox",
    unread: false,
    starred: true,
    mails: [
      mail("e4a", "nhamoc.dalat@example.vn", [S], "2026-12-11T09:30", "Chào Gốm Mộc,\n\nNhà Mộc muốn nhận ký gửi khoảng 40 sản phẩm cho dịp Tết, chủ yếu ấm trà và lọ hoa. Bên mình chia 25% trên giá bán như lần trước nhé?"),
      mail(
        "e4b",
        S,
        ["nhamoc.dalat@example.vn"],
        "2026-12-11T14:15",
        "Chào anh Tùng,\n\nGốm Mộc đồng ý mức 25%. Em gửi kèm hợp đồng ký gửi và danh sách 40 sản phẩm, anh xem giúp nhé.",
        [{ name: "hop-dong-ky-gui-Tet-2027.pdf", size: 268_000 }, { name: "danh-sach-40-san-pham.xlsx", size: 21_500 }],
      ),
      mail(
        "e4c",
        "nhamoc.dalat@example.vn",
        [S],
        "2026-12-13T10:02",
        "Bên mình đã ký, gửi lại bản scan. Shop giao hàng trước 28/12 giúp mình nhé.",
        [{ name: "hop-dong-da-ky.pdf", size: 1_120_000 }],
      ),
    ],
  },
  {
    id: "e5",
    subject: "Xác nhận đơn 60 bộ quà Tết",
    folder: "inbox",
    unread: false,
    starred: false,
    mails: [
      mail(
        "e5a",
        S,
        ["muahang@lamson.example.com"],
        "2026-12-12T16:40",
        "Kính gửi Nội thất Lam Sơn,\n\nGốm Mộc xác nhận đơn 60 bộ bát đĩa gia đình, chiết khấu 15%, in logo lên hộp. Giao trước 15/01. Mời anh chị gửi file logo để bên em làm mẫu hộp.",
      ),
      mail("e5b", "muahang@lamson.example.com", [S], "2026-12-13T08:55", "Bên mình gửi file logo, shop làm mẫu hộp rồi gửi ảnh duyệt giúp nhé.", [{ name: "logo-lam-son.png", size: 96_000 }], [
        "kinhdoanh@inhungthinh.example.vn",
      ]),
    ],
  },
  {
    id: "e6",
    subject: "Hoá đơn đất sét tháng 11",
    folder: "inbox",
    unread: false,
    starred: false,
    mails: [
      mail("e6a", "ketoan@datsetphulang.example.vn", [S], "2026-12-10T11:20", "Gửi Gốm Mộc hoá đơn 2 tấn đất sét giao ngày 28/11, tổng 14.400.000 ₫, hạn thanh toán 25/12.", [
        { name: "hoa-don-0001187.pdf", size: 184_000 },
      ]),
    ],
  },
  {
    id: "e7",
    subject: "Kết quả bán hàng 12.12 của shop",
    folder: "inbox",
    unread: false,
    starred: false,
    mails: [mail("e7a", "nguoiban@shopee.example.vn", [S], "2026-12-13T09:00", "Trong ngày 12.12 shop có 38 đơn, doanh thu 11,6 triệu ₫, tăng 42% so với ngày thường. Xem chi tiết trong Kênh Người Bán.")],
  },
  {
    id: "e8",
    subject: "Đặt in 500 hộp quà có logo",
    folder: "inbox",
    unread: false,
    starred: false,
    mails: [
      mail("e8a", S, ["kinhdoanh@inhungthinh.example.vn"], "2026-12-12T10:10", "Chào anh Hưng,\n\nGốm Mộc cần in 500 hộp quà cứng theo mẫu đính kèm, giao trước 05/01. Anh báo giá giúp em nhé.", [
        { name: "mau-hop-qua.pdf", size: 2_300_000 },
      ]),
    ],
  },
  {
    id: "e9",
    subject: "Hợp đồng vận chuyển 2026",
    folder: "archive",
    unread: false,
    starred: false,
    mails: [mail("e9a", "hopdong@ghtk.example.vn", [S], "2026-11-28T15:30", "GHTK gửi shop hợp đồng vận chuyển năm 2026 đã ký hai bên.", [{ name: "hop-dong-GHTK-2026.pdf", size: 640_000 }])],
  },
  {
    id: "e10",
    subject: "Chúc mừng! Bạn đã trúng 1 chiếc điện thoại",
    folder: "spam",
    unread: true,
    starred: false,
    mails: [mail("e10a", "tritan@quatang-vip.example.net", [S], "2026-12-13T23:10", "Bạn là khách hàng may mắn. Bấm vào liên kết để nhận quà trong 24 giờ.")],
  },
  {
    id: "e11",
    subject: "Đưa website lên trang 1 chỉ sau 7 ngày",
    folder: "trash",
    unread: false,
    starred: false,
    mails: [mail("e11a", "seo@dichvu-top1.example.net", [S], "2026-12-09T08:00", "Gói SEO trọn gói cho cửa hàng gốm, cam kết lên top sau 7 ngày.")],
  },
];

export const DRAFTS: Draft[] = [
  {
    id: "d1",
    to: ["ketoan@datsetphulang.example.vn"],
    cc: [],
    subject: "Đặt thêm đất sét cho đợt Tết",
    text: "Chào chị Lan,\n\nXưởng cần thêm 1 tấn đất sét giao trước 22/12. Chị",
    attachments: [],
    at: "2026-12-13T18:20",
  },
];

/** `?state=many`: a mailbox long enough to page through. */
export const MANY: Conversation[] = Array.from({ length: 60 }, (_, i) => {
  const c = CONTACTS[i % CONTACTS.length];
  const day = String(12 - Math.floor(i / 8)).padStart(2, "0");
  return {
    id: `x${i + 1}`,
    subject: `Trao đổi lô hàng số ${120 - i}`,
    folder: "inbox",
    unread: i % 5 === 0,
    starred: false,
    mails: [mail(`x${i + 1}a`, c.email, [S], `2026-12-${day}T${String(8 + (i % 10)).padStart(2, "0")}:15`, "Gửi Gốm Mộc thông tin lô hàng và lịch giao dự kiến.")],
  };
});
