import type { ReactNode } from "react";

import { cn } from "../lib/cn";

const TONE = {
  neutral: { label: "text-foreground-secondary", dot: "bg-border-hover" },
  destructive: { label: "text-destructive-subtle-foreground", dot: "bg-destructive" },
  warning: { label: "text-warning", dot: "bg-warning-dot" },
  primary: { label: "text-primary-subtle-foreground", dot: "bg-primary" },
};

/** A KPI tile: a dotted label, one big figure and a hint. */
export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: keyof typeof TONE;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-xl border border-border bg-card px-5 py-4", className)}>
      <p className={cn("m-0 mb-2 flex items-center gap-2 text-small font-semibold", TONE[tone].label)}>
        <span aria-hidden="true" className={cn("size-2.5 flex-none rounded-full", TONE[tone].dot)} />
        {label}
      </p>
      <p className="m-0 text-figure tabular-nums">{value}</p>
      {hint && <p className="m-0 mt-1.5 text-caption text-muted-foreground">{hint}</p>}
    </div>
  );
}
