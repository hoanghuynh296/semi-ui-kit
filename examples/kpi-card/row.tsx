import { Button, KpiCard } from "@semi/ui";
import { Logo } from "@semi/ui/logos";

export default function KpiCardRow() {
  return (
    <div className="grid gap-3 grid-cols-2 @3xl:grid-cols-4">
      <KpiCard featured label="Doanh thu tháng" value="48,2 tr ₫" sub="+8,6% so với tháng trước" tone="good" />
      {/* channels with a known mark show the mark, named for screen readers, never their names joined as text */}
      <KpiCard
        label="Đơn hôm nay"
        value="18"
        sub={
          <span className="flex gap-1">
            <Logo name="shopee" size="xs" title="Shopee" />
            <Logo name="tiktok" size="xs" title="TikTok" />
            <Logo name="facebook" size="xs" title="Facebook" />
          </span>
        }
      />
      <KpiCard label="Đơn trễ" value="14" sub="3 đơn quá 2 ngày" tone="danger" icon="clock" iconTone="amber" action={<Button size="xs" variant="ghost">Xem</Button>} />
    </div>
  );
}
