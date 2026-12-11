import { AnswerOption, Button, QuestionDraft, StepDoneNote, StepItem, StepState } from "@/design-system";
import { Answer } from "@/entities/case/model";
import type { PartCheck, ToyPlan } from "@/entities/case/rules";
import { plantName } from "@/shared/format";

import { by, secondSource } from "./text";
import type { ToyActions } from "./useToyActions";

export function SourceQuestionStep({
  plan,
  check,
  n,
  actions,
}: {
  plan: ToyPlan;
  check: PartCheck;
  n: number;
  actions: ToyActions;
}) {
  const { toy } = plan;
  const { part, clean, answer: given } = check;
  const decided = given && given.value !== Answer.Asked;
  return (
    <StepItem
      state={decided ? StepState.Done : StepState.Current}
      n={n}
      title={`Which source made the ${part.part_name} in your current stock?`}
    >
      {decided ? (
        <StepDoneNote>
          {given.value === Answer.Flagged ? part.supplier.name : secondSource(check)} · recorded by {given.by}
        </StepDoneNote>
      ) : (
        <>
          <div className="flex flex-wrap gap-2.5">
            <AnswerOption
              title={part.supplier.name}
              consequence={`${plantName(part.factory)} · ${part.factory.factory_id} → recall`}
              onClick={() =>
                actions.answer(check, Answer.Flagged, `Recorded: ${part.supplier.name} made the ${part.part_name}`)
              }
            />
            {clean && (
              <AnswerOption
                title={clean.supplier}
                consequence={`${clean.plant} · ${clean.factoryId} → no recall`}
                onClick={() =>
                  actions.answer(check, Answer.Clean, `Recorded: ${clean.supplier} made the ${part.part_name}`)
                }
              />
            )}
          </div>
          {given?.value === Answer.Asked ? (
            <div className="rounded-sm bg-muted px-3 py-2.5 text-small text-foreground-secondary">
              Asked purchasing · {by(given)}. Waiting for an answer: record it with the buttons above when it arrives.
            </div>
          ) : (
            <QuestionDraft
              title="Not sure? Ask purchasing"
              text={`Hi, for ${toy.name} (${toy.toy_id}): was the ${part.part_name} (${part.part_id}) in current stock made by ${part.supplier.name}, ${plantName(part.factory)} (${part.factory.factory_id}), or by ${secondSource(check)}${clean ? `, ${clean.plant} (${clean.factoryId})` : ""}?`}
              action={
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm" onClick={() => actions.answer(check, Answer.Asked, "Question sent to purchasing")}>
                    Send to purchasing
                  </Button>
                  <span className="text-caption text-muted-foreground">Demo: recorded here, not emailed.</span>
                </div>
              }
            />
          )}
        </>
      )}
    </StepItem>
  );
}
