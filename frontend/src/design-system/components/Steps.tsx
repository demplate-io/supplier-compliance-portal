import type { ReactNode } from "react";

import { cn } from "../lib/cn";
import { Pill } from "../primitives/Text";

export const StepState = { Done: "done", Current: "current", Todo: "todo" } as const;
export type StepState = (typeof StepState)[keyof typeof StepState];

export function stepState(done: boolean, current: boolean): StepState {
  if (done) return StepState.Done;
  return current ? StepState.Current : StepState.Todo;
}

const SR_LABEL: Record<StepState, string> = {
  [StepState.Done]: "Done: ",
  [StepState.Current]: "Current: ",
  [StepState.Todo]: "Upcoming: ",
};

export function StepMarker({ state, n, size = "md" }: { state: StepState; n: number | string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "box-border inline-flex flex-none items-center justify-center rounded-full border-[1.5px] text-caption font-bold",
        size === "sm" ? "size-6" : "size-[26px]",
        state === StepState.Done && "border-primary-subtle bg-primary-subtle text-primary",
        state === StepState.Current && "border-primary bg-primary text-primary-foreground",
        state === StepState.Todo && "border-input bg-card text-muted-foreground",
      )}
    >
      <span className="sr-only">{SR_LABEL[state]}</span>
      {state === StepState.Done ? "✓" : n}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <div className="h-1.5 bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function StepList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
      {children}
    </ol>
  );
}

export function StepItem({
  state,
  n,
  title,
  children,
}: {
  state: StepState;
  n: number;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-3.5 border-t border-border-hairline py-4">
      <StepMarker state={state} n={n} />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div
          className={cn("pt-[3px]", state === StepState.Todo && !children ? "text-muted-foreground" : "font-semibold")}
        >
          {title}
        </div>
        {children}
      </div>
    </li>
  );
}

export function StepDoneNote({ children }: { children: ReactNode }) {
  return <div className="text-small text-muted-foreground">{children}</div>;
}

export function StageTrack({
  title,
  sub,
  stages,
  done,
  actions,
}: {
  title: string;
  sub?: ReactNode;
  stages: { label: string; meta?: string }[];
  done: number;
  actions?: ReactNode;
}) {
  const closed = done >= stages.length;
  return (
    <section aria-label={title} className="flex flex-col gap-2.5 rounded-md border border-border px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="font-semibold">{title}</div>
          {sub && <div className="text-small text-muted-foreground">{sub}</div>}
        </div>
        {closed && <Pill>Closed</Pill>}
      </div>
      <ol
        aria-label={`Stages of: ${title}`}
        className="m-0 grid list-none gap-3 p-0"
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
      >
        {stages.map((s, i) => {
          const state = stepState(i < done, i === done);
          return (
            <li key={s.label} className="flex min-w-0 items-start gap-2">
              <StepMarker size="sm" state={state} n={i + 1} />
              <div className="flex min-w-0 flex-col pt-0.5">
                <span
                  className={cn("text-small", state === StepState.Todo ? "text-muted-foreground" : "font-semibold")}
                >
                  {s.label}
                </span>
                <span className="text-caption text-muted-foreground">
                  {state === StepState.Current ? "Waiting" : (s.meta ?? "")}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {!closed && actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </section>
  );
}
