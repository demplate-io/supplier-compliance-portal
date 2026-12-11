import { ListRow } from "@/design-system";
import type { NextKind } from "@/entities/case/model";
import { NextStep } from "@/entities/case/ui/NextStep";

export function QueueItem({
  name,
  money,
  kind,
  next,
  selected,
  onSelect,
}: {
  name: string;
  money: string;
  kind: NextKind;
  next: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <ListRow
      title={name}
      trailing={<span className="text-small tabular-nums">{money}</span>}
      subtitle={<NextStep kind={kind} next={next} />}
      selected={selected}
      onSelect={onSelect}
    />
  );
}
