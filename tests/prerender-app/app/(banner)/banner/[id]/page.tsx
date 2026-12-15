import { Button } from "../../../../../../src/Button";
import { PageTitle } from "../../../../../../src/PageTitle";

export function generateStaticParams() {
  return [{ id: "orders" }, { id: "other" }];
}

export default async function BannerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-section">
      <PageTitle title={id === "orders" ? "Đơn hàng" : "Khách hàng"} />
      <p className="text-ui text-body">Nội dung trang.</p>
      {/* a control of the page: where focus goes when the banner closes (the header's own tools are in the nav's strip, before it) */}
      <div><Button variant="secondary">Xem báo giá</Button></div>
    </div>
  );
}
