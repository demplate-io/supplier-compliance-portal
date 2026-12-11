import { Fragment, type ReactNode } from "react";

import { cn } from "../lib/cn";

export function Chip({ flagged = false, children }: { flagged?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-sm bg-card px-2 py-[3px] text-small",
        flagged
          ? "border-[1.5px] border-destructive font-semibold text-destructive-subtle-foreground"
          : "border border-border",
      )}
    >
      {children}
    </span>
  );
}

export function TraceChain({ links }: { links: Array<{ key: string; flagged?: boolean; label: ReactNode }> }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {links.map((link, i) => (
        <Fragment key={link.key}>
          {i > 0 && (
            <span aria-hidden="true" className="text-muted-foreground">
              →
            </span>
          )}
          <Chip flagged={link.flagged}>{link.label}</Chip>
        </Fragment>
      ))}
    </div>
  );
}
