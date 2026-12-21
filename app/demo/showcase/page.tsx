"use client";

import { BarChart, Button, Card, EmptyState, ErrorState, Item, ItemGroup, KpiCard, Page, SkeletonCard, SkeletonRows, Sparkline } from "@semi/ui";
import { ChannelMark } from "./_components/ChannelMark";
import { useNoticeCenter } from "./_components/Notifications";
import { BASE, PAST_REVENUE, PRODUCTS, TODAY, money, shortMoney, summary, total, waits } from "./_lib/data";
import { useDemoState, useStore } from "./_lib/store";

/** 14 days ending today: 01/12 to 14/12. */
const DAYS = Array.from({ length: 14 }, (_, i) => `${i + 1}/12`);

export default function TodayPage() {
  const { orders, threads, move } = useStore();
  const [demo, leaveDemo] = useDemoState();
  const bell = useNoticeCenter();

  const live = orders.filter((o) => o.status !== "cancelled");
  const todays = live.filter((o) => o.date === TODAY);
  const revenue = todays.reduce((s, o) => s + total(o), 0);
  const yesterday = PAST_REVENUE[PAST_REVENUE.length - 1];
  const owed = live.filter((o) => !o.paid);

  const fresh = orders.filter((o) => o.status === "new");
  const packing = orders.filter((o) => o.status === "packing");
  const late = orders.filter((o) => o.status === "shipping" && o.date <= "2026-12-10");
  const waiting = threads.filter(waits);
  const low = PRODUCTS.filter((p) => p.stock <= p.lowAt);

  const tasks = [
    { n: waiting.length, icon: "comment" as const, title: "thư chờ trả lời", detail: waiting[0]?.subject, href: `${BASE}mail/?sub=all&f.box=waiting` },
    { n: packing.length, icon: "package" as const, title: "đơn cần đóng gói", detail: "Bưu tá đến lấy lúc 16:00", href: `${BASE}orders/?view=packing` },
    { n: late.length, icon: "alert" as const, title: "đơn giao chậm", detail: late.map((o) => `${o.id} · ${o.customer.name}`).join(", "), href: `${BASE}orders/?open=${late[0]?.id}` },
  ].filter((t) => t.n > 0);

  const data = [...PAST_REVENUE, revenue].map((v, i) => ({ day: DAYS[i], revenue: v }));

  // phones with the tab bar draw no `tools`: the home screen carries the bell in its title row (from md it is in the nav's strip)
  const actions = (
    <>
      <Button
        variant="ghost"
        iconOnly
        icon="bell"
        badge={bell.count}
        aria-label={bell.count ? `Thông báo, ${bell.count} đang chờ` : "Thông báo"}
        onClick={bell.show}
        className="md:hidden"
      />
      <Button href={`${BASE}orders/new/`} variant="primary" icon="plus" className="md:hidden">
        Tạo đơn
      </Button>
    </>
  );

  if (demo === "loading")
    return (
      <Page title="Hôm nay">
        <SkeletonCard />
        <SkeletonRows count={5} />
      </Page>
    );
  // a shop with no order yet: one sentence and the action that fills the screen
  if (demo === "empty")
    return (
      <Page title="Hôm nay">
        <EmptyState
          icon="bag"
          title="Chưa có đơn nào"
          action={
            <Button href={`${BASE}orders/new/`} variant="primary" icon="plus">
              Tạo đơn đầu tiên
            </Button>
          }
        />
      </Page>
    );
  if (demo === "error")
    return (
      <Page title="Hôm nay">
        <ErrorState message="Không tải được số liệu hôm nay." onRetry={leaveDemo} />
      </Page>
    );

  return (
    <Page title="Hôm nay" actions={actions}>
      <div className="@container flex flex-col gap-group">
        <div className="grid grid-cols-2 gap-group @3xl:grid-cols-4">
          <KpiCard
            featured
            label="Doanh thu hôm nay"
            value={money(revenue)}
            sub={`Cả ngày hôm qua ${shortMoney(yesterday)}`}
            chart={<Sparkline label="Doanh thu 14 ngày" values={data.map((d) => d.revenue)} />}
          />
          <KpiCard label="Đơn hôm nay" value={todays.length} sub={
              <span className="flex items-center gap-2">
                {[...new Set(todays.map((o) => o.channel))].map((c) => (
                  <ChannelMark key={c} source={c} />
                ))}
              </span>
            }
          />
          <KpiCard label="Chưa thu tiền" value={shortMoney(owed.reduce((s, o) => s + total(o), 0))} sub={`${owed.length} đơn`} />
        </div>

        <div className="grid items-start gap-group @4xl:grid-cols-[3fr_2fr]">
          <div className="flex min-w-0 flex-col gap-group">
            {tasks.length === 0 && fresh.length === 0 ? (
              <EmptyState icon="check" title="Xong hết việc hôm nay" variant="first-use" />
            ) : (
              <ItemGroup label="Cần làm" showLabel="inside">
                {tasks.map((t) => (
                  <Item key={t.title} icon={t.icon} title={`${t.n} ${t.title}`} description={t.detail} href={t.href} />
                ))}
              </ItemGroup>
            )}
            {fresh.length > 0 && (
              <ItemGroup label="Chờ xác nhận" showLabel="inside">
                {fresh.map((o) => (
                  <Item
                    key={o.id}
                    title={o.customer.name}
                    description={summary(o)}
                    meta={<span className="tabular-nums">{money(total(o))}</span>}
                    href={`${BASE}orders/?open=${o.id}`}
                    actions={
                      <Button size="sm" icon="check" iconOnly aria-label={`Xác nhận đơn ${o.id} của ${o.customer.name}`} title="Xác nhận đơn" onClick={() => move([o.id], "packing")} />
                    }
                  />
                ))}
              </ItemGroup>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-group">
            <Card className="flex min-w-0 flex-col gap-stack">
              <h2 className="text-lead font-medium text-strong">14 ngày qua</h2>
              <BarChart label="Doanh thu 14 ngày (₫)" data={data} index="day" series={[{ key: "revenue", label: "Doanh thu" }]} format={shortMoney} height={180} />
            </Card>
            <ItemGroup label="Sắp hết hàng" showLabel="inside">
              {low.map((p) => (
                <Item key={p.id} title={p.name} meta={<span className="tabular-nums">Còn {p.stock}</span>} />
              ))}
            </ItemGroup>
          </div>
        </div>
      </div>
    </Page>
  );
}
