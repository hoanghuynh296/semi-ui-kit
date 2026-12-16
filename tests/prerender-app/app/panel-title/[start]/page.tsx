import { Settings } from "./Settings";
import "../../(subnav)/subnav.css";

export function generateStaticParams() {
  return [{ start: "profile" }, { start: "mail" }];
}

export default async function PanelTitlePage({ params }: { params: Promise<{ start: string }> }) {
  return <Settings start={(await params).start} />;
}
