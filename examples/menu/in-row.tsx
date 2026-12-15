"use client";

import { Item, ItemGroup, Menu, toast } from "@semi/ui";

export default function MenuInRow() {
  return (
    <ItemGroup label="Máy in">
      {["Ender 3 V3", "Bambu P1S", "Prusa MK4"].map((name) => (
        <Item
          key={name}
          icon="printer"
          title={name}
          description="Sẵn sàng"
          onClick={() => toast({ title: name })}
          actions={
            // the row is the one panel: `inRow` leaves the ⋯ with no fill, shown on hover or focus (always on touch)
            <Menu
              inRow
              label={`Thao tác ${name}`}
              items={[
                { label: "Đổi tên", icon: "edit", onSelect: () => toast({ title: "Đổi tên" }) },
                { label: "Xoá", icon: "trash", danger: true, onSelect: () => toast({ title: "Đã xoá", tone: "danger" }) },
              ]}
            />
          }
        />
      ))}
    </ItemGroup>
  );
}
