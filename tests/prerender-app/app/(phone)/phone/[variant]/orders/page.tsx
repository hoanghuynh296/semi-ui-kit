import Link from "next/link";
import { Page } from "../../../../../../../src/Page";
import { Peek } from "./Peek";

export default async function Orders({ params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  return (
    <Page title="Đơn hàng">
      <Link href={`/phone/${variant}/orders/dh-1042`} className="text-ui text-strong underline">DH-1042</Link>
      <Peek />
    </Page>
  );
}
