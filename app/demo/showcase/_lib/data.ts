import type { IconName } from "@semi/ui";

/** The app's "today": fixed, so the server render and the browser agree on every date. */
export const TODAY = "2026-12-14";
export const NOW = "09:15";
export const BASE = "/demo/showcase/";

export type Status = "new" | "packing" | "shipping" | "done" | "cancelled";
export type Channel = "web" | "shopee" | "facebook";
export type Payment = "cod" | "bank" | "wallet";

export type Product = { id: string; name: string; price: number; stock: number; lowAt: number };
export type Line = { productId: string; qty: number };
export type Customer = { name: string; phone: string; address: string };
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

export type Message = { id: string; from: "customer" | "shop"; text: string; time: string };
export type Thread = {
  id: string;
  name: string;
  email: string;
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
  { name: "Trần Thu Hà", phone: "0912 340 118", address: "14 Ngõ 72 Nguyễn Trãi, Thanh Xuân, Hà Nội" },
  { name: "Lê Quốc Bảo", phone: "0987 552 004", address: "209/4 Lê Văn Sỹ, Phường 13, Quận 3, TP. Hồ Chí Minh" },
  { name: "Phạm Ngọc Mai", phone: "0903 771 629", address: "58 Trần Phú, Hải Châu, Đà Nẵng" },
  { name: "Đỗ Minh Khang", phone: "0936 120 845", address: "7 Hai Bà Trưng, Ninh Kiều, Cần Thơ" },
  { name: "Vũ Thị Lan Anh", phone: "0978 406 213", address: "36 Lạch Tray, Ngô Quyền, Hải Phòng" },
  { name: "Ngô Đức Thịnh", phone: "0865 998 370", address: "112 Nguyễn Huệ, TP. Huế" },
  { name: "Hoàng Bích Ngọc", phone: "0919 263 547", address: "25 Yersin, Phường 10, Đà Lạt" },
  { name: "Bùi Gia Hân", phone: "0902 814 990", address: "88 Võ Thị Sáu, TP. Biên Hoà" },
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

export const THREADS: Thread[] = [
  {
    id: "t1",
    name: "Phạm Ngọc Mai",
    email: "mai.pham@example.com",
    subject: "Ấm trà có giao kịp thứ Sáu không?",
    orderId: "GM-2316",
    unread: true,
    archived: false,
    messages: [
      { id: "m1", from: "customer", time: "Hôm nay 08:10", text: "Chào shop, mình vừa đặt ấm trà quai tre. Thứ Sáu này mình cần làm quà, giao đến Đà Nẵng có kịp không ạ?" },
    ],
  },
  {
    id: "t2",
    name: "Đỗ Minh Khang",
    email: "khang.do@example.com",
    subject: "Đĩa bị sứt một chiếc",
    orderId: "GM-2307",
    unread: true,
    archived: false,
    messages: [
      { id: "m1", from: "customer", time: "Hôm qua 21:35", text: "Mình nhận hàng rồi, đóng gói cẩn thận nhưng có một đĩa lót bị sứt cạnh. Shop đổi giúp mình được không?" },
    ],
  },
  {
    id: "t3",
    name: "Công ty Nội thất Lam Sơn",
    email: "muahang@lamson.example.com",
    subject: "Báo giá 60 bộ bát đĩa làm quà Tết",
    unread: true,
    archived: false,
    messages: [
      { id: "m1", from: "customer", time: "Hôm qua 16:02", text: "Bên mình muốn đặt 60 bộ bát đĩa gia đình để tặng khách dịp Tết, cần trước ngày 20/01. Shop gửi giúp báo giá và chiết khấu nhé. Có in logo lên hộp được không?" },
    ],
  },
  {
    id: "t4",
    name: "Hoàng Bích Ngọc",
    email: "ngoc.hoang@example.com",
    subject: "Cốc gốm dùng được lò vi sóng không?",
    unread: false,
    archived: false,
    messages: [
      { id: "m1", from: "customer", time: "12/12 09:20", text: "Shop ơi, cốc miệng loe có cho vào lò vi sóng và máy rửa bát được không?" },
      { id: "m2", from: "shop", time: "12/12 09:48", text: "Chào chị Ngọc, cốc dùng được cả lò vi sóng lẫn máy rửa bát ạ. Chị chỉ tránh đổi nhiệt đột ngột từ tủ đá sang lò nhé." },
    ],
  },
  {
    id: "t5",
    name: "Trần Thu Hà",
    email: "ha.tran@example.com",
    subject: "Xin đổi địa chỉ nhận hàng",
    orderId: "GM-2310",
    unread: false,
    archived: false,
    messages: [
      { id: "m1", from: "customer", time: "11/12 17:20", text: "Mình chuyển cơ quan rồi, đổi giúp mình địa chỉ nhận sang 14 Ngõ 72 Nguyễn Trãi nhé." },
      { id: "m2", from: "shop", time: "11/12 17:31", text: "Em đã đổi địa chỉ cho đơn của chị rồi ạ." },
    ],
  },
];
