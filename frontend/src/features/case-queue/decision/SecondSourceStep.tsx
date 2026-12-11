import { Button, StepDoneNote, StepItem, StepState } from "@/design-system";
import type { ToyPlan } from "@/entities/case/rules";
import { price } from "@/shared/format";

import { by, secondSource } from "./text";
import type { ToyActions } from "./useToyActions";

export function SecondSourceStep({ plan, n, actions }: { plan: ToyPlan; n: number; actions: ToyActions }) {
  const { checks } = plan;
  const done = actions.tc.clean_switch;
  return (
    <StepItem
      state={plan.replaced ? StepState.Done : StepState.Current}
      n={n}
      title={
        checks.length === 1
          ? `Order the ${checks[0].part.part_name} only from ${secondSource(checks[0])}`
          : "Order these parts only from their second source"
      }
    >
      {plan.replaced && done ? (
        <StepDoneNote>Decided · {by(done)}</StepDoneNote>
      ) : (
        <>
          {checks.map(
            (c) =>
              c.clean && (
                <div key={c.part.part_id} className="text-foreground-secondary">
                  {checks.length > 1 && `${c.part.part_name}: ${c.clean.supplier}, `}
                  {price(c.clean.cost)} / unit. Removes {c.part.supplier.name} as a source for this part.
                </div>
              ),
          )}
          <Button variant="primary" className="self-start" onClick={actions.orderFromSecondSources}>
            {checks.length === 1 ? `Use ${secondSource(checks[0])} only` : "Use the second sources only"}
          </Button>
        </>
      )}
    </StepItem>
  );
}
