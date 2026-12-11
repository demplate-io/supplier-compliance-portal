import type { ReactNode } from "react";

import { cn } from "../lib/cn";
import { Button } from "../primitives/Button";
import { Icon } from "../primitives/Icon";
import type { IconName } from "../primitives/Icon";
import { Panel } from "../primitives/Panel";

export function EmptyState({
  title,
  body,
  action,
  label,
}: {
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  label?: string;
}) {
  return (
    <Panel aria-label={label ?? title} className="flex flex-col items-center gap-3.5 px-8 py-16 text-center">
      <span className="text-muted-foreground">
        <Icon name="shield" size={40} strokeWidth={1.5} />
      </span>
      <h1 className="m-0 text-title-lg">{title}</h1>
      {body && <p className="m-0 max-w-[540px] text-foreground-secondary">{body}</p>}
      {action && <div className="mt-1.5">{action}</div>}
    </Panel>
  );
}

export function ErrorBanner({ onRetry, message = "Couldn't load data." }: { onRetry?: () => void; message?: string }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-md border border-destructive-border bg-destructive-subtle px-3.5 py-2.5 text-destructive-subtle-foreground"
    >
      <span className="text-destructive">
        <Icon name="recall" />
      </span>
      <span className="flex-1">{message}</span>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

const tones = {
  destructive: { box: "border-destructive-border bg-destructive-subtle", icon: "text-destructive" },
  warning: { box: "border-warning-border bg-warning-subtle", icon: "text-warning" },
  neutral: { box: "border-border bg-muted", icon: "text-primary" },
};

export function Callout({
  tone,
  icon,
  title,
  children,
}: {
  tone: keyof typeof tones;
  icon: IconName;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2 rounded-md border px-3.5 py-3", tones[tone].box)}>
      <div className="flex items-center gap-2 font-semibold">
        <span className={tones[tone].icon}>
          <Icon name={icon} />
        </span>
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}
