import { Button, StepDoneNote, StepItem, StepState } from "@/design-system";
import type { ToyPlan } from "@/entities/case/rules";

import { by } from "./text";
import type { ToyActions } from "./useToyActions";

export function RecallStep({ plan, n, actions }: { plan: ToyPlan; n: number; actions: ToyActions }) {
  const recall = actions.tc.recall;
  return (
    <StepItem state={plan.recalled ? StepState.Done : StepState.Current} n={n} title={`Recall ${plan.toy.name}`}>
      {plan.recalled && recall ? (
        <StepDoneNote>Recall started: retailers notified · {by(recall)}</StepDoneNote>
      ) : (
        <>
          <div className="text-foreground-secondary">
            Retailers are asked to pull stock built with {plan.flaggedNames} parts. Orders from {plan.flaggedNames} stay
            halted.
          </div>
          <Button variant="primary" className="self-start" onClick={actions.startRecall}>
            Start recall
          </Button>
        </>
      )}
    </StepItem>
  );
}
