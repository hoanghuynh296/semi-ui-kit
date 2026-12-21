import type { IconName } from "@semi/ui";

/** The app's "today": fixed, so the server render and the browser agree on every date. */
export const TODAY = "2026-12-14";
export const NOW = "09:15";
export const BASE = "/demo/showcase/";
/** Who is signed in. */
export const USER = { name: "Nguyễn Hoài An", email: "an@gommoc.example.com" };

export type Status = "new" | "packing" | "shipping" | "done" | "cancelled";
export type Channel = "web" | "shopee" | "facebook";
export type Payment = "cod" | "bank" | "wallet";

export type Product = { id: string; name: string; price: number; stock: number; lowAt: number };
export type Line = { productId: string; qty: number };
export type Customer = { name: string; phone: string; address: string; email?: string };
export type Order = {
  id: string;
  customer: Customer;
  channel: Channel;
  payment: Payment;
  paid: boolean;
  status: Status;
  date: string;
  time: string;
  lines: Line[];
  shipping: number;
  note?: string;
};

export type Message = {
  id: string;
  from: "customer" | "shop";
  text: string;
  time: string;
  /** The shop's message on its way, or not gone: said on the message itself. */
  status?: "sending" | "failed";
};
/** Where a customer wrote from: each is an inbox of "Thư khách". */
export type Source = "facebook" | "zalo" | "web" | "email" | "shopee";
export type Thread = {
  id: string;
  name: string;
  source: Source;
  /** How that source reaches the customer: a phone for Zalo, an address for email, a profile name otherwise. */
  contact: string;
  subject: string;
  orderId?: string;
  unread: boolean;
  archived: boolean;
  messages: Message[];
};

/** One status → tone mapping for the whole app. */
export const STATUS: Record<Status, { label: string; tone: "amber" | "sky" | "purple" | "emerald" | "rose"; icon: IconName }> = {
  new: { label: "Chờ xác nhận", tone: "amber", icon: "clock" },
  packing: { label: "Chờ đóng gói", tone: "sky", icon: "package" },
  shipping: { label: "Đang giao", tone: "purple", icon: "truck" },
  done: { label: "Đã giao", tone: "emerald", icon: "packageCheck" },
  cancelled: { label: "Đã huỷ", tone: "rose", icon: "close" },
};

/** The next step of an order: what the main button of a record does. */
export const NEXT: Partial<Record<Status, { to: Status; label: string; icon: IconName }>> = {
  new: { to: "packing", label: "Xác nhận đơn", icon: "check" },
  packing: { to: "shipping", label: "Giao vận chuyển", icon: "truck" },
  shipping: { to: "done", label: "Đã giao xong", icon: "packageCheck" },
};

/** A source is a company's mark (`Logo`) or, for the shop's own website and mail, an icon. */
export const SOURCE: Record<Source, { label: string; mark: { logo: "facebook" | "zalo" | "shopee" } | { icon: IconName } }> = {
  facebook: { label: "Facebook", mark: { logo: "facebook" } },
  zalo: { label: "Zalo", mark: { logo: "zalo" } },
  web: { label: "Website", mark: { icon: "globe" } },
  email: { label: "Email", mark: { icon: "mail" } },
  shopee: { label: "Shopee", mark: { logo: "shopee" } },
};
/** The sources the shop can write first on: a website form only receives. */
export const OUTBOUND: Source[] = ["zalo", "facebook", "email", "shopee"];

export const CHANNEL: Record<Channel, string> = { web: "Website", shopee: "Shopee", facebook: "Facebook" };
export const PAYMENT: Record<Payment, string> = { cod: "Thu khi giao (COD)", bank: "Chuyển khoản", wallet: "Ví điện tử" };

const vnd = new Intl.NumberFormat("vi-VN");
export const money = (n: number) => `${vnd.format(n)} ₫`;
export const shortMoney = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr ₫` : money(n);
export const dayLabel = (iso: string) => (iso === TODAY ? "Hôm nay" : iso === "2026-12-13" ? "Hôm qua" : `${iso.slice(8)}/${iso.slice(5, 7)}`);
/** The one short time of a list row: the hour today, else the day. */
export const short = (time: string) => (time.startsWith("Hôm nay ") ? time.slice(8) : time.replace(/ \d\d:\d\d$/, ""));
/** The customer wrote last: somebody has to answer. */
export const waits = (t: Thread) => !t.archived && t.messages[t.messages.length - 1]?.from === "customer";
export const stamp = (date: string, time: string) => `${dayLabel(date)} ${time}`;
/** True when that record is the one open in front of the person: what happens to it needs no toast. */
export const onScreen = (area: "mail" | "email", id: string) =>
  window.location.pathname.includes(`${BASE}${area}`) && new URLSearchParams(window.location.search).get("open") === id;

export const PRODUCTS: Product[] = [
  { id: "p1", name: "Bát cơm men tro", price: 85_000, stock: 42, lowAt: 12 },
  { id: "p2", name: "Đĩa sâu men lam 22cm", price: 160_000, stock: 7, lowAt: 10 },
  { id: "p3", name: "Ấm trà quai tre 600ml", price: 420_000, stock: 3, lowAt: 5 },
  { id: "p4", name: "Cốc gốm miệng loe", price: 120_000, stock: 28, lowAt: 10 },
  { id: "p5", name: "Bộ bát đĩa gia đình 12 món", price: 1_180_000, stock: 9, lowAt: 4 },
  { id: "p6", name: "Lọ hoa men rạn cao 30cm", price: 540_000, stock: 2, lowAt: 4 },
  { id: "p7", name: "Đĩa lót chén tre", price: 45_000, stock: 96, lowAt: 20 },
];
export const product = (id: string) => PRODUCTS.find((p) => p.id === id) ?? PRODUCTS[0];

export const subtotal = (o: Pick<Order, "lines">) => o.lines.reduce((s, l) => s + product(l.productId).price * l.qty, 0);
export const total = (o: Pick<Order, "lines" | "shipping">) => subtotal(o) + o.shipping;
export const summary = (o: Pick<Order, "lines">) => {
  const first = product(o.lines[0].productId).name;
  return o.lines.length > 1 ? `${first} +${o.lines.length - 1}` : first;
};

export const CUSTOMERS: Customer[] = [
  { name: "Trần Thu Hà", phone: "0912 340 118", address: "14 Ngõ 72 Nguyễn Trãi, Thanh Xuân, Hà Nội", email: "ha.tran@example.com" },
  { name: "Lê Quốc Bảo", phone: "0987 552 004", address: "209/4 Lê Văn Sỹ, Phường 13, Quận 3, TP. Hồ Chí Minh", email: "bao.le@example.com" },
  { name: "Phạm Ngọc Mai", phone: "0903 771 629", address: "58 Trần Phú, Hải Châu, Đà Nẵng", email: "mai.pham@example.com" },
  { name: "Đỗ Minh Khang", phone: "0936 120 845", address: "7 Hai Bà Trưng, Ninh Kiều, Cần Thơ", email: "khang.do@example.com" },
  { name: "Vũ Thị Lan Anh", phone: "0978 406 213", address: "36 Lạch Tray, Ngô Quyền, Hải Phòng", email: "lananh.vu@example.com" },
  { name: "Ngô Đức Thịnh", phone: "0865 998 370", address: "112 Nguyễn Huệ, TP. Huế", email: "thinh.ngo@example.com" },
  { name: "Hoàng Bích Ngọc", phone: "0919 263 547", address: "25 Yersin, Phường 10, Đà Lạt", email: "ngoc.hoang@example.com" },
  { name: "Bùi Gia Hân", phone: "0902 814 990", address: "88 Võ Thị Sáu, TP. Biên Hoà", email: "giahan.bui@example.com" },
];

/* [customer, status, channel, payment, paid, date, time, lines, note] */
type Seed = [number, Status, Channel, Payment, boolean, string, string, [string, number][], string?];
const SEEDS: Seed[] = [
  [0, "new", "web", "bank", true, "2026-12-14", "08:42", [["p5", 1], ["p7", 6]], "Gói làm quà, không kèm hoá đơn."],
  [1, "new", "shopee", "cod", false, "2026-12-14", "08:05", [["p4", 4]]],
  [2, "new", "facebook", "bank", false, "2026-12-14", "07:31", [["p3", 1]], "Khách sẽ chuyển khoản trong sáng nay."],
  [3, "new", "web", "wallet", true, "2026-12-13", "22:18", [["p2", 6]]],
  [4, "packing", "shopee", "wallet", true, "2026-12-13", "19:02", [["p1", 8], ["p7", 8]]],
  [5, "packing", "web", "cod", false, "2026-12-13", "14:47", [["p6", 1]], "Giao giờ hành chính."],
  [6, "packing", "facebook", "bank", true, "2026-12-12", "20:11", [["p5", 2]]],
  [7, "shipping", "web", "cod", false, "2026-12-12", "10:26", [["p4", 2], ["p1", 2]]],
  [0, "shipping", "shopee", "wallet", true, "2026-12-11", "16:55", [["p2", 4]]],
  [2, "shipping", "facebook", "cod", false, "2026-12-09", "09:14", [["p3", 1], ["p4", 6]], "Đơn đi quá 4 ngày, cần hỏi đơn vị vận chuyển."],
  [1, "done", "web", "bank", true, "2026-12-09", "11:03", [["p5", 1]]],
  [3, "done", "shopee", "wallet", true, "2026-12-08", "21:40", [["p7", 12]]],
  [4, "cancelled", "facebook", "cod", false, "2026-12-08", "13:22", [["p6", 2]]],
  [5, "done", "web", "cod", true, "2026-12-07", "08:50", [["p1", 6], ["p2", 2]]],
  [6, "done", "shopee", "wallet", true, "2026-12-06", "15:37", [["p4", 2]]],
  [7, "done", "web", "bank", true, "2026-12-05", "17:08", [["p3", 2]]],
  [0, "done", "facebook", "bank", true, "2026-12-04", "12:45", [["p5", 1], ["p1", 4]]],
  [1, "done", "shopee", "cod", true, "2026-12-03", "09:59", [["p2", 8]]],
  [2, "done", "web", "wallet", true, "2026-12-02", "18:30", [["p6", 1]]],
  [3, "cancelled", "shopee", "cod", false, "2026-12-02", "07:12", [["p4", 1]]],
  [4, "done", "web", "bank", true, "2026-12-01", "20:04", [["p7", 20]]],
  [5, "done", "facebook", "cod", true, "2026-11-30", "10:17", [["p1", 10]]],
];

export const ORDERS: Order[] = SEEDS.map(([c, status, channel, payment, paid, date, time, lines, note], i) => ({
  id: `GM-${2318 - i}`,
  customer: CUSTOMERS[c],
  status,
  channel,
  payment,
  paid,
  date,
  time,
  lines: lines.map(([productId, qty]) => ({ productId, qty })),
  shipping: 30_000,
  note,
}));

/** Revenue of the 13 days before today, in ₫; today's is counted from the orders. */
export const PAST_REVENUE = [
  3_240_000, 4_110_000, 2_870_000, 3_960_000, 5_020_000, 6_480_000, 4_330_000, 3_710_000, 4_560_000, 5_140_000, 4_870_000, 6_920_000, 5_610_000,
];

const thread = (id: string, name: string, source: Source, contact: string, subject: string, messages: [Message["from"], string, string][], more: Partial<Thread> = {}): Thread => ({
  id,
  name,
  source,
  contact,
  subject,
  unread: false,
  archived: false,
  messages: messages.map(([from, time, text], i) => ({ id: `m${i + 1}`, from, time, text })),
  ...more,
});

export const THREADS: Thread[] = [
  thread("t1", "Phạm Ngọc Mai", "facebook", "Mai Phạm", "Ấm trà có giao kịp thứ Sáu không?", [
    ["customer", "Hôm nay 08:10", "Chào shop, mình vừa đặt ấm trà quai tre. Thứ Sáu này mình cần làm quà, giao đến Đà Nẵng có kịp không ạ?"],
  ], { orderId: "GM-2316", unread: true }),
  thread("t6", "Lê Quốc Bảo", "shopee", "quocbao.le", "Cốc miệng loe còn màu xanh rêu không?", [
    ["customer", "Hôm nay 07:48", "Shop ơi cốc gốm miệng loe còn màu xanh rêu không ạ? Mình muốn lấy thêm 2 chiếc cho đủ bộ."],
  ], { unread: true }),
  thread("t2", "Đỗ Minh Khang", "zalo", "0936 120 845", "Đĩa bị sứt một chiếc", [
    ["customer", "Hôm qua 21:35", "Mình nhận hàng rồi, đóng gói cẩn thận nhưng có một đĩa lót bị sứt cạnh. Shop đổi giúp mình được không?"],
  ], { orderId: "GM-2307", unread: true }),
  thread("t3", "Công ty Nội thất Lam Sơn", "email", "muahang@lamson.example.com", "Báo giá 60 bộ bát đĩa làm quà Tết", [
    ["customer", "Hôm qua 16:02", "Bên mình muốn đặt 60 bộ bát đĩa gia đình để tặng khách dịp Tết, cần trước ngày 20/01. Shop gửi giúp báo giá và chiết khấu nhé. Có in logo lên hộp được không?"],
  ], { unread: true }),
  thread("t7", "Vũ Thị Lan Anh", "zalo", "0978 406 213", "Hẹn lấy hàng tại xưởng", [
    ["customer", "Hôm qua 10:12", "Chiều thứ Bảy mình qua xưởng lấy bát được không shop?"],
    ["shop", "Hôm qua 10:30", "Dạ được ạ, xưởng mở đến 17:00 thứ Bảy. Chị qua cứ gọi số này em ra đón nhé."],
  ]),
  thread("t8", "Ngô Đức Thịnh", "web", "thinh.ngo@example.com", "Đặt làm bát khắc tên", [
    ["customer", "12/12 15:05", "Xưởng có nhận khắc tên lên bát cơm không? Mình cần 10 chiếc làm quà cưới."],
  ]),
  thread("t4", "Hoàng Bích Ngọc", "web", "ngoc.hoang@example.com", "Cốc gốm dùng được lò vi sóng không?", [
    ["customer", "12/12 09:20", "Shop ơi, cốc miệng loe có cho vào lò vi sóng và máy rửa bát được không?"],
    ["shop", "12/12 09:48", "Chào chị Ngọc, cốc dùng được cả lò vi sóng lẫn máy rửa bát ạ. Chị chỉ tránh đổi nhiệt đột ngột từ tủ đá sang lò nhé."],
  ]),
  thread("t5", "Trần Thu Hà", "shopee", "thuha.tran", "Xin đổi địa chỉ nhận hàng", [
    ["customer", "11/12 17:20", "Mình chuyển cơ quan rồi, đổi giúp mình địa chỉ nhận sang 14 Ngõ 72 Nguyễn Trãi nhé."],
    ["shop", "11/12 17:31", "Em đã đổi địa chỉ cho đơn của chị rồi ạ."],
  ], { orderId: "GM-2310" }),
  thread("t9", "Bùi Gia Hân", "facebook", "Gia Hân Bùi", "Cảm ơn shop", [
    ["customer", "09/12 20:40", "Bộ bát đĩa đẹp lắm, cả nhà mình đều thích. Cảm ơn shop nhiều!"],
    ["shop", "09/12 21:02", "Gốm Mộc cảm ơn chị Hân đã tin chọn ạ, chúc cả nhà mình bữa cơm thật ngon."],
  ], { archived: true }),
];
