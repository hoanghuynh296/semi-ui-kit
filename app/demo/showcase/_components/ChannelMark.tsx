import { Icon } from "@semi/ui";
import { Logo } from "@semi/ui/logos";
import { SOURCE, type Source } from "../_lib/data";

/** A sales channel or message source inside a line: its mark, named for who cannot see it. */
export function ChannelMark({ source }: { source: Source }) {
  const { mark, label } = SOURCE[source];
  return "logo" in mark ? <Logo name={mark.logo} size="xs" title={label} /> : <Icon name={mark.icon} size="md" title={label} />;
}
