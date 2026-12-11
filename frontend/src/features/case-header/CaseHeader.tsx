import type { ReactNode } from "react";

import { Disclosure, IdText, MoneyText, Panel, Pill, StepMarker, type StepState } from "@/design-system";

export type HaltChip = { text: string; tone: "neutral" | "primary" | "warning" };

type CaseSupplier = {
  id: string;
  name: string;
  country: string;
  halt: HaltChip;
  meta: ReactNode;
};

export type CaseStep = {
  title: string;
  state: StepState;
  body?: ReactNode;
};

/** The steps and the exposure, then the cause; each flagged supplier's detail opens on demand. */
export function CaseHeader({
  suppliers,
  exposure,
  steps,
  alert,
}: {
  suppliers: CaseSupplier[];
  exposure: string;
  steps: CaseStep[];
  /** Something to act on now, shown above the steps. */
  alert?: ReactNode;
}) {
  return (
    <Panel aria-label="Case" className="flex flex-col gap-4 px-5 py-4">
      {alert && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-md border border-warning-border bg-warning-subtle px-3.5 py-2 text-small"
        >
          {alert}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <ol aria-label="Case steps" className="m-0 grid min-w-0 flex-[1_1_480px] list-none grid-cols-2 gap-6 p-0">
          {steps.map((step, i) => (
            <li key={step.title} className="flex items-start gap-2.5">
              <StepMarker state={step.state} n={i + 1} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="font-semibold">{step.title}</div>
                {step.body}
              </div>
            </li>
          ))}
        </ol>
        <div className="ml-auto text-right">
          <div className="flex items-center justify-end gap-2 text-small font-semibold text-foreground-secondary">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
            Unresolved exposure
          </div>
          <MoneyText className="text-figure" suffix={<span className="text-small">/ year</span>}>
            {exposure}
          </MoneyText>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border-hairline pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Flagged for child labor:</span>
          {suppliers.map((s) => (
            <Pill key={s.id} tone={s.halt.tone} dot>
              {`${s.name} · ${s.halt.text}`}
            </Pill>
          ))}
        </div>
        <Disclosure label="Details">
          <div className="flex flex-col gap-3 rounded-md border border-border-hairline bg-surface-subtle px-4 py-3">
            {suppliers.map((s) => (
              <div key={s.id}>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-title">{s.name}</span>
                  <IdText>{s.id}</IdText>
                  <span className="text-muted-foreground">{s.country}</span>
                </div>
                <div className="mt-1 text-small text-muted-foreground">{s.meta}</div>
              </div>
            ))}
          </div>
        </Disclosure>
      </div>
    </Panel>
  );
}
