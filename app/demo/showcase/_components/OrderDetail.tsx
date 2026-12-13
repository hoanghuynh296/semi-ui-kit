"use client";

import { useRouter } from "next/navigation";
import { Badge, Button, DescriptionItem, DescriptionList, ExternalLink, Item, ItemGroup, Menu, TOUCH_ROW, toast } from "@semi/ui";
import { BASE, CHANNEL, NEXT, PAYMENT, STATUS, money, product, stamp, subtotal, total, type Order } from "../_lib/data";
import { useStore } from "../_lib/store";

export function OrderBadge({ status }: { status: Order["status"] }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}

/** The record's actions: the next step of the order, then the rest in ⋯. */
export function OrderActions({ order }: { order: Order }) {
  const { move, cancel, threads } = useStore();
  const router = useRouter();
  const next = NEXT[order.status];
  const thread = threads.find((t) => t.orderId === order.id);
  const open = order.status === "new" || order.status === "packing";

  return (
    <>
      {next && (
        <Button variant="primary" icon={next.icon} onClick={() => move([order.id], next.to)}>
          {next.label}
        </Button>
      )}
      <div className={`flex items-center gap-2 ${TOUCH_ROW}`}>
        <Button iconOnly icon="printer" aria-label="In phiếu giao hàng" onClick={() => toast.success("Đã gửi phiếu tới máy in")} />
        {thread && <Button iconOnly icon="mail" aria-label="Xem thư của khách" onClick={() => router.push(`${BASE}mail/?open=${thread.id}`)} />}
        <Menu
          label={`Thao tác khác với ${order.id}`}
          items={[
            {
              label: "Sao chép địa chỉ",
              icon: "copy",
              onSelect: () => {
                void navigator.clipboard?.writeText(`${order.customer.name}, ${order.customer.phone}, ${order.customer.address}`);
                toast.success("Đã sao chép địa chỉ");
              },
            },
            { label: "Huỷ đơn", icon: "close", danger: true, hidden: !open, onSelect: () => void cancel([order.id]) },
          ]}
        />
      </div>
    </>
  );
}

export function OrderDetail({ order }: { order: Order }) {
  return (
    <div className="flex flex-col gap-section">
      <DescriptionList label="Khách và giao hàng">
        <DescriptionItem term="Trạng thái">
          <OrderBadge status={order.status} />
        </DescriptionItem>
        <DescriptionItem term="Khách">{order.customer.name}</DescriptionItem>
        <DescriptionItem term="Điện thoại">
          <ExternalLink href={`tel:${order.customer.phone.replace(/\s/g, "")}`}>{order.customer.phone}</ExternalLink>
        </DescriptionItem>
        <DescriptionItem term="Địa chỉ">{order.customer.address}</DescriptionItem>
        <DescriptionItem term="Kênh">
          {CHANNEL[order.channel]} · {stamp(order.date, order.time)}
        </DescriptionItem>
        <DescriptionItem term="Thanh toán">
          {PAYMENT[order.payment]} · {order.paid ? "đã thu" : "chưa thu"}
        </DescriptionItem>
        {order.note && <DescriptionItem term="Ghi chú">{order.note}</DescriptionItem>}
      </DescriptionList>

      <ItemGroup label="Sản phẩm" showLabel>
        {order.lines.map((l) => {
          const p = product(l.productId);
          return <Item key={l.productId} title={p.name} description={`${l.qty} × ${money(p.price)}`} meta={<span className="tabular-nums">{money(p.price * l.qty)}</span>} />;
        })}
      </ItemGroup>

      <DescriptionList label="Tổng tiền">
        <DescriptionItem term="Tiền hàng" numeric>
          {money(subtotal(order))}
        </DescriptionItem>
        <DescriptionItem term="Phí giao" numeric>
          {money(order.shipping)}
        </DescriptionItem>
        <DescriptionItem term="Khách trả" numeric>
          <span className="font-medium text-strong">{money(total(order))}</span>
        </DescriptionItem>
      </DescriptionList>
    </div>
  );
}
