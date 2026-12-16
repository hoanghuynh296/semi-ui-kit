"use client";

import { FeatureIntro, IconTile, useSubScreen, useTouchDevice } from "@semi/ui";

/**
 * On a phone or an iPad the check boxes of a list are hidden until a long press, which nothing on the screen says:
 * the first visit of a list that can be acted on in bulk tells it once (one id for every such list).
 */
export function SelectHint() {
  const touch = useTouchDevice();
  // a two-column page keeps its list mounted under the phone's folder screen: tell it where the rows show
  const screen = useSubScreen();
  if (!touch || screen === "list") return null;
  return (
    <FeatureIntro
      id="select-rows"
      slides={[
        {
          title: "Chọn nhiều dòng cùng lúc",
          body: "Nhấn giữ một dòng để chọn, rồi chạm thêm các dòng khác. Các thao tác hàng loạt hiện ngay trên thanh lọc.",
          visual: <IconTile name="check" size="lg" tone="gray" />,
        },
      ]}
      doneLabel="Đã hiểu"
    />
  );
}
