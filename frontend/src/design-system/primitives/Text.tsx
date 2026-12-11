import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "../lib/cn";

export function IdText({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-mono text-caption text-muted-foreground", className)}>{children}</span>;
}

/** Pass already formatted text. */
export function MoneyText({
  children,
  suffix,
  strong = true,
  className,
}: {
  children: ReactNode;
  suffix?: ReactNode;
  strong?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", strong && "font-semibold", className)}>
      {children}
      {suffix && <span className="font-normal text-muted-foreground"> {suffix}</span>}
    </span>
  );
}

export function Eyebrow({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <h2 className={cn("m-0 text-eyebrow text-muted-foreground uppercase", className)} {...rest} />;
}

const PILL_TONE = {
  neutral: { pill: "bg-muted text-foreground-secondary", dot: "bg-border-hover" },
  primary: { pill: "bg-primary-subtle text-primary-subtle-foreground", dot: "bg-primary" },
  destructive: { pill: "bg-destructive-subtle text-destructive-subtle-foreground", dot: "bg-destructive" },
  warning: { pill: "bg-warning-subtle text-warning", dot: "bg-warning-dot" },
};

/** A status badge. `dot` adds a leading dot; the text always says the status. */
export function Pill({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: keyof typeof PILL_TONE;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption leading-none font-semibold whitespace-nowrap",
        PILL_TONE[tone].pill,
      )}
    >
      {dot && <span aria-hidden="true" className={cn("size-1.5 flex-none rounded-full", PILL_TONE[tone].dot)} />}
      {children}
    </span>
  );
}
