import { Suspense } from "react";
import { ITEMS } from "../items";
import { Settings } from "../Settings";

export function generateStaticParams() {
  return ITEMS.map((i) => ({ item: i.id }));
}

async function Item({ params }: { params: Promise<{ item: string }> }) {
  const { item } = await params;
  return <Settings active={item} />;
}

export default function SettingsItem({ params }: { params: Promise<{ item: string }> }) {
  return (
    <Suspense fallback={null}>
      <Item params={params} />
    </Suspense>
  );
}
