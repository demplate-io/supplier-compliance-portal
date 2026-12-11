import { Icon, cn } from "@/design-system";
import { NextKind } from "@/entities/case/model";

const iconColour: Record<NextKind, string> = {
  recall: "text-destructive",
  check: "text-warning",
  replace: "text-primary",
  wait: "text-muted-foreground",
  progress: "text-primary",
  clean: "text-primary",
};

export function NextStep({ kind, next }: { kind: NextKind; next: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 text-small",
        kind === NextKind.Wait ? "text-muted-foreground" : "text-foreground",
      )}
    >
      <span className={iconColour[kind]}>
        <Icon name={kind} />
      </span>
      <span>{next}</span>
    </span>
  );
}
