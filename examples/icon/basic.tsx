import { Icon, IconTile } from "@semi/ui";

export default function IconBasic() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Icon name="printer" size="lg" className="text-body" />
      <Icon name="trash" size="lg" className="text-danger-fg" title="Xoá" />
      <Icon name="refresh" size="lg" className="text-strong" />
      <IconTile name="box" tone="green" />
      <IconTile name="camera" tone="sky" size="lg" />
      <IconTile name="mail" tone="blue" size="sm" title="Kênh: email" />
    </div>
  );
}
