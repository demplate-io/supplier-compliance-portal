import type { ReactNode } from "react";

import { cn } from "../lib/cn";

/** A selectable card in a list. Selected: a tinted surface plus a stripe, never colour alone. */
export function ListRow({
  title,
  trailing,
  subtitle,
  selected,
  onSelect,
}: {
  title: ReactNode;
  trailing?: ReactNode;
  subtitle?: ReactNode;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex w-full flex-col gap-1.5 rounded-md border px-3 py-2.5 text-left text-foreground transition-colors",
        selected
          ? "border-selected-border bg-selected shadow-[inset_3px_0_0_var(--primary)]"
          : "border-border bg-card hover:border-border-hover",
      )}
    >
      <span className="flex w-full items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
        {trailing && <span className="flex-none">{trailing}</span>}
      </span>
      {subtitle && <span className="w-full text-small text-muted-foreground">{subtitle}</span>}
    </button>
  );
}
