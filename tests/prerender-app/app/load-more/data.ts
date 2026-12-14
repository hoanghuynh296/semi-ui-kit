export const STATE = {
  done: { tone: "emerald" as const, label: "Đã giao" },
  wait: { tone: "amber" as const, label: "Chờ xử lý" },
};
export const ORDERS = Array.from({ length: 70 }, (_, i) => ({
  id: `DH-${1001 + i}`,
  name: `Đơn ${1001 + i}`,
  state: i % 2 ? STATE.done : STATE.wait,
}));
