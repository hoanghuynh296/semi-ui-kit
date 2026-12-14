import { Order } from "./Order";

export function generateStaticParams() {
  return [{ id: "dh-1042" }];
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return <Order id={(await params).id.toUpperCase()} />;
}
