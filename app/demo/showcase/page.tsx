"use client";

import Link from "next/link";
import { BarChart, Button, Card, EmptyState, ErrorState, Icon, Item, ItemGroup, KpiCard, Page, SkeletonCard, SkeletonRows, Sparkline, buttonClass } from "@semi/ui";
import { BASE, PAST_REVENUE, PRODUCTS, TODAY, money, shortMoney, stamp, summary, total } from "./_lib/data";
import { useDemoState, useStore } from "./_lib/store";

/** 14 days ending today: 01/12 to 14/12. */
const DAYS = Array.from({ length: 14 }, (_, i) => `${i + 1}/12`);

export default function TodayPage() {
  const { orders, threads, move } = useStore();
  const [demo, leaveDemo] = useDemoState();

  const live = orders.filter((o) => o.status !== "cancelled");
  const todays = live.filter((o) => o.date === TODAY);
  const revenue = todays.reduce((s, o) => s + total(o), 0);
  const yesterday = PAST_REVENUE[PAST_REVENUE.length - 1];
  const change = Math.round(((revenue - yesterday) / yesterday) * 100);
  const owed = live.filter((o) => !o.paid);

  const fresh = orders.filter((o) => o.status === "new");
  const packing = orders.filter((o) => o.status === "packing");
  const late = orders.filter((o) => o.status === "shipping" && o.date <= "2026-12-10");
  const waiting = threads.filter((t) => !t.archived && t.messages.at(-1)?.from === "customer");
  const low = PRODUCTS.filter((p) => p.stock <= p.lowAt);

  const tasks = [
    { n: waiting.length, icon: "mail" as const, title: "thư chờ trả lời", detail: waiting[0]?.subject, href: `${BASE}mail/` },
    { n: packing.length, icon: "package" as const, title: "đơn cần đóng gói", detail: "Bưu tá đến lấy lúc 16:00", href: `${BASE}orders/?view=packing` },
    { n: late.length, icon: "alert" as const, title: "đơn giao chậm", detail: late.map((o) => `${o.id} · ${o.customer.name}`).join(", "), href: `${BASE}orders/?open=${late[0]?.id}` },
  ].filter((t) => t.n > 0);

  const data = [...PAST_REVENUE, revenue].map((v, i) => ({ day: DAYS[i], revenue: v }));

  const actions = (
    <Link href={`${BASE}orders/new/`} className={buttonClass("inverse")}>
      <Icon name="plus" size="md-control" />
      Tạo đơn
    </Link>
  );

  if (demo === "loading")
    return (
      <Page title="Hôm nay">
        <SkeletonCard />
        <SkeletonRows count={5} />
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
            sub={`${change >= 0 ? "Hơn" : "Kém"} hôm qua ${Math.abs(change)}% · trong ngày`}
            chart={<Sparkline label="Doanh thu 14 ngày" values={data.map((d) => d.revenue)} />}
          />
          <KpiCard label="Đơn hôm nay" value={todays.length} sub={`${fresh.length} chờ xác nhận`} />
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
                    description={`${money(total(o))} · ${summary(o)} · ${stamp(o.date, o.time)}`}
                    href={`${BASE}orders/?open=${o.id}`}
                    actions={
                      <Button size="sm" icon="check" iconOnly aria-label={`Xác nhận đơn ${o.id} của ${o.customer.name}`} onClick={() => move([o.id], "packing")} />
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
