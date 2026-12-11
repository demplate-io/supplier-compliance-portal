import { Button, useToast } from "@/design-system";
import { haltOrders, liftHalt } from "@/entities/case/actions";
import { HaltStatus } from "@/entities/case/model";
import { haltStatus, liftCheck, type ToyPlan } from "@/entities/case/rules";
import { useCase } from "@/entities/case/store";
import { date } from "@/shared/format";
import type { SupplierRef } from "@/shared/types";

export const names = (xs: SupplierRef[]) => xs.map((f) => f.name).join(", ");

export function useHalts(several: boolean) {
  const { state, update, restore, stamp } = useCase();
  const toast = useToast();
  return {
    status: (id: string) => haltStatus(state.halts[id]),
    halt: (xs: SupplierRef[]) => {
      const ids = xs.map((f) => f.supplier_id);
      const before = update((s) => haltOrders(s, ids, (id) => stamp([id])));
      toast({ text: `Orders with ${names(xs)} halted`, onUndo: () => restore(before) });
    },
    lift: (f: SupplierRef) => {
      const at = stamp([f.supplier_id]);
      const before = update((s) => liftHalt(s, f.supplier_id, at));
      toast({ text: several ? `Order halt on ${f.name} lifted` : "Order halt lifted", onUndo: () => restore(before) });
    },
  };
}

export function LiftButton({
  supplier: f,
  plans,
  several,
}: {
  supplier: SupplierRef;
  plans: ToyPlan[];
  several: boolean;
}) {
  const { lift } = useHalts(several);
  const check = liftCheck(plans, [f.supplier_id]);
  const whyId = `lift-why-${f.supplier_id}`;
  return (
    <>
      <Button
        size="sm"
        variant={several ? "link" : "secondary"}
        className="self-start"
        aria-label={several ? `Lift halt on ${f.name}` : undefined}
        blocked={!check.ok}
        blockedReasonId={whyId}
        onClick={() => lift(f)}
      >
        Lift halt
      </Button>
      {several && " · "}
      <span id={whyId} className={several ? undefined : "text-caption text-muted-foreground"}>
        {check.note}
      </span>
    </>
  );
}

export function HaltLine({ supplier: f, plans }: { supplier: SupplierRef; plans: ToyPlan[] }) {
  const { state } = useCase();
  const { status, halt } = useHalts(true);
  const h = state.halts[f.supplier_id];
  switch (status(f.supplier_id)) {
    case HaltStatus.None:
      return (
        <>
          Orders not halted ·{" "}
          <Button variant="link" aria-label={`Halt orders with ${f.name}`} onClick={() => halt([f])}>
            Halt orders
          </Button>
        </>
      );
    case HaltStatus.Halted:
      return (
        <>
          Orders on hold since {date(h.halted!.at)} · <LiftButton supplier={f} plans={plans} several />
        </>
      );
    case HaltStatus.Lifted:
      return (
        <>
          Halt lifted · {date(h.lifted!.at)} · {h.lifted!.by}
        </>
      );
  }
}
