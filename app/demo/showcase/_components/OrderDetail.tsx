"use client";

import { Badge, Button, DescriptionItem, DescriptionList, ExternalLink, Item, ItemGroup, Menu, toast } from "@semi/ui";
import { BASE, NEXT, PAYMENT, STATUS, money, product, subtotal, total, type Order } from "../_lib/data";
import { useStore } from "../_lib/store";
import { ChannelMark } from "./ChannelMark";

/** `STATUS` is also the record's `state` in the overlay's header: one tone, icon and word everywhere. */
export function OrderBadge({ status, size }: { status: Order["status"]; size?: "sm" }) {
  return <Badge tone={STATUS[status].tone} icon={STATUS[status].icon} size={size}>{STATUS[status].label}</Badge>;
}

/** The record's actions: the next step of the order, then the rest in ⋯. */
export function OrderActions({ order }: { order: Order }) {
  const { move, cancel, threads } = useStore();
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
      <Menu
        label={`Thao tác khác với ${order.id}`}
        items={[
          { label: "Xem thư của khách", icon: "comment", href: thread ? `${BASE}mail/?open=${thread.id}` : undefined, hidden: !thread },
          { label: "In phiếu giao hàng", icon: "printer", onSelect: () => toast.success("Đã gửi phiếu tới máy in") },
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
    </>
  );
}

/** Facts beside the record: the overlay's side column, already a card. */
export function OrderFacts({ order }: { order: Order }) {
  return (
    <DescriptionList label="Khách và giao hàng" card={false} labelWidth="sm">
      <DescriptionItem term="Trạng thái">
        <OrderBadge status={order.status} />
      </DescriptionItem>
      <DescriptionItem term="Điện thoại">
        <ExternalLink href={`tel:${order.customer.phone.replace(/\s/g, "")}`}>{order.customer.phone}</ExternalLink>
      </DescriptionItem>
      <DescriptionItem term="Địa chỉ">{order.customer.address}</DescriptionItem>
      <DescriptionItem term="Kênh">
        <ChannelMark source={order.channel} />
      </DescriptionItem>
      <DescriptionItem term="Thanh toán">
        {PAYMENT[order.payment]} · {order.paid ? "đã thu" : "chưa thu"}
      </DescriptionItem>
      {order.note && <DescriptionItem term="Ghi chú">{order.note}</DescriptionItem>}
    </DescriptionList>
  );
}

export function OrderDetail({ order }: { order: Order }) {
  return (
    <div className="flex flex-col gap-section">
      <ItemGroup label="Sản phẩm" showLabel>
        {order.lines.map((l) => {
          const p = product(l.productId);
          return <Item key={l.productId} title={p.name} description={`${l.qty} × ${money(p.price)}`} meta={<span className="tabular-nums">{money(p.price * l.qty)}</span>} />;
        })}
      </ItemGroup>

      <DescriptionList label="Tổng tiền" labelWidth="sm">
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
