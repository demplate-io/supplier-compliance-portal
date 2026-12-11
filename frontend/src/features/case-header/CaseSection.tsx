import { useState } from "react";

import { Button, ProgressBar, stepState } from "@/design-system";
import { HaltStatus, Phase } from "@/entities/case/model";
import { liftCheck, type ToyPlan } from "@/entities/case/rules";
import { useSuppliers } from "@/entities/supplier/api";
import { date, money } from "@/shared/format";
import type { SupplierRef } from "@/shared/types";

import { CaseHeader, type CaseStep, type HaltChip } from "./CaseHeader";
import { HaltLine, names, useHalts } from "./HaltControls";
import { WithdrawFlagDialog } from "./WithdrawFlagDialog";

const CHIP: Record<HaltStatus, HaltChip> = {
  [HaltStatus.Halted]: { text: "on hold", tone: "neutral" },
  [HaltStatus.Lifted]: { text: "halt lifted", tone: "primary" },
  [HaltStatus.None]: { text: "not halted", tone: "warning" },
};

/** Each supplier's halt is set and lifted on its own, so a slow one doesn't hold the others back. */
export function CaseSection({ flagged, plans }: { flagged: SupplierRef[]; plans: ToyPlan[] }) {
  const suppliers = useSuppliers();
  const several = flagged.length > 1;
  const { status, halt } = useHalts(several);
  const [withdrawing, setWithdrawing] = useState<SupplierRef | null>(null);

  const open = plans.filter((p) => !p.resolved);
  const resolvedCount = plans.filter((p) => p.resolved).length;
  const inProgressCount = plans.filter((p) => p.phase === Phase.Progress).length;
  const notHalted = flagged.filter((f) => status(f.supplier_id) === HaltStatus.None);
  const lifted = flagged.filter((f) => status(f.supplier_id) === HaltStatus.Lifted);
  const onHold = flagged.filter((f) => status(f.supplier_id) === HaltStatus.Halted);
  const readyToLift = onHold.filter((f) => liftCheck(plans, [f.supplier_id]).ok);

  // Flagging and halting are not steps: each supplier's chip says whether its orders are on hold.
  const steps: CaseStep[] = [
    {
      title: "Resolve every toy",
      state: stepState(resolvedCount === plans.length, true),
      body: (
        <>
          <div className="text-caption text-muted-foreground">
            {resolvedCount} of {plans.length} resolved
            {inProgressCount > 0 && ` · ${inProgressCount} in progress`}
          </div>
          <ProgressBar value={plans.length ? resolvedCount / plans.length : 0} label="Toys resolved" />
        </>
      ),
    },
    {
      title: several ? "Lift order halts" : "Lift order halt",
      // Only a halt that was set can be lifted.
      state: stepState(lifted.length === flagged.length, readyToLift.length > 0),
      body: (
        <>
          <div className="text-caption text-muted-foreground">
            {lifted.length} of {flagged.length} lifted
            {readyToLift.length > 0 && ` · ${readyToLift.length} ready, in the details below`}
          </div>
          <ProgressBar value={lifted.length / flagged.length} label="Halts lifted" />
        </>
      ),
    },
  ];

  return (
    <>
      <WithdrawFlagDialog supplier={withdrawing} last={flagged.length === 1} onClose={() => setWithdrawing(null)} />
      <CaseHeader
        exposure={money(open.reduce((a, p) => a + p.toy.exposure_usd, 0))}
        steps={steps}
        alert={
          notHalted.length > 0 && (
            <>
              <span className="flex-1">
                Orders with {names(notHalted)} {notHalted.length === 1 ? "is" : "are"} not halted yet.
              </span>
              <Button variant="primary" size="sm" onClick={() => halt(notHalted)}>
                Halt orders now
              </Button>
            </>
          )
        }
        suppliers={flagged.map((f) => {
          const s = suppliers.data?.items.find((x) => x.supplier_id === f.supplier_id);
          return {
            id: f.supplier_id,
            name: f.name,
            country: s?.hq_country ?? "",
            halt: CHIP[status(f.supplier_id)],
            meta: (
              <>
                <div>
                  {s?.flag && (
                    <>
                      {date(s.flag.flagged_at)} · {s.flag.flagged_by} · {s.flag.reason} ·{" "}
                    </>
                  )}
                  <Button
                    variant="link-muted"
                    aria-label={several ? `Withdraw flag on ${f.name}` : undefined}
                    onClick={() => setWithdrawing(f)}
                  >
                    Withdraw flag
                  </Button>
                </div>
                <div className="mt-0.5">
                  <HaltLine supplier={f} plans={plans} />
                </div>
              </>
            ),
          };
        })}
      />
    </>
  );
}
