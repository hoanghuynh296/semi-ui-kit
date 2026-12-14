// Plain data: a server page reads it too (a client module's export would be a reference there).
export const ITEMS = [
  { id: "profile", label: "Hồ sơ", icon: "user" as const },
  { id: "security", label: "Bảo mật", icon: "lock" as const },
  { id: "billing", label: "Thanh toán", icon: "creditCard" as const, meta: 2 },
];
