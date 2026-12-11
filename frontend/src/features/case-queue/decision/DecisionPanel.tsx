import { Fragment, useEffect, useRef, type ReactNode } from "react";

import {
  Button,
  ErrorBanner,
  IdText,
  Panel,
  Skeleton,
  StepItem,
  StepList,
  TraceChain,
  StepState,
} from "@/design-system";
import { Answer } from "@/entities/case/model";
import type { PartCheck, ToyPlan } from "@/entities/case/rules";
import { num, plantName, price } from "@/shared/format";
import type { TraceStep } from "@/shared/types";

import { ProgressTracks } from "./ProgressTracks";
import { ReasonCallout } from "./ReasonCallout";
import { RecallStep } from "./RecallStep";
import { ReplaceStep } from "./ReplaceStep";
import { SecondSourceStep } from "./SecondSourceStep";
import { SourceQuestionStep } from "./SourceQuestionStep";
import { useToyActions } from "./useToyActions";

/** `named`: the toy has several parts to check, so say which one. */
function SecondSourceLine({ check: c, named, failed }: { check: PartCheck; named: boolean; failed: boolean }) {
  const label = `Second source${named ? ` of the ${c.part.part_name}` : ""}`;
  if (c.clean) {
    const { supplier, plant, factoryId, country } = c.clean;
    return <>{`${label}: ${supplier} · ${plant} · ${factoryId} · ${country}`}</>;
  }
  if (failed) return <>{label}: couldn&rsquo;t load it</>;
  return <Skeleton className="w-1/2" />;
}

function Chain({ toyName, step }: { toyName: string; step: TraceStep }) {
  return (
    <TraceChain
      links={[
        { key: "toy", label: toyName },
        { key: "part", label: `${step.part_name} ×${step.quantity}` },
        { key: "sup", flagged: true, label: `${step.supplier.name} · flagged` },
        {
          key: "fac",
          label: (
            <>
              {plantName(step.factory)} · <IdText>{step.factory.factory_id}</IdText> · {step.factory.country}
            </>
          ),
        },
      ]}
    />
  );
}

export function DecisionPanel({
  plan,
  position,
  detailLoading,
  detailFailed,
  onRetry,
  focusOnMount,
  onHandled,
  onSkip,
}: {
  plan: ToyPlan;
  position: string;
  detailLoading: boolean;
  detailFailed: boolean;
  onRetry: () => void;
  /** Take focus: the control that was used is gone. */
  focusOnMount: boolean;
  /** The toy left this queue: select the next one. */
  onHandled: () => void;
  onSkip: () => void;
}) {
  const { toy, checks } = plan;
  const heading = useRef<HTMLHeadingElement>(null);
  // Each action removes the pressed button: keep focus in the panel.
  const focusHeading = () => heading.current?.focus({ preventScroll: true });
  useEffect(() => {
    if (focusOnMount) heading.current?.focus({ preventScroll: true });
  }, [focusOnMount]);
  const actions = useToyActions(plan, { onHandled, stay: focusHeading });

  // Numbered in the order shown.
  const steps: Array<{ key: string; render: (n: number) => ReactNode }> = [];
  for (const c of checks) {
    // Once a part is confirmed as flagged, the other questions are moot.
    if ((c.answer && c.answer.value !== Answer.Asked) || plan.checking) {
      steps.push({
        key: c.part.part_id,
        render: (n) => <SourceQuestionStep plan={plan} check={c} n={n} actions={actions} />,
      });
    }
  }
  if (plan.checking) {
    const answers = checks.length > 1 ? "answers" : "answer";
    steps.push({
      key: "waiting",
      render: (n) => <StepItem state={StepState.Todo} n={n} title={`The next step depends on the ${answers}.`} />,
    });
  }
  if (plan.needsRecall) {
    steps.push({ key: "recall", render: (n) => <RecallStep plan={plan} n={n} actions={actions} /> });
    steps.push({
      key: "replace",
      render: (n) => (
        <ReplaceStep plan={plan} n={n} actions={actions} detailLoading={detailLoading} detailFailed={detailFailed} />
      ),
    });
  }
  if (plan.clean) {
    steps.push({ key: "second-source", render: (n) => <SecondSourceStep plan={plan} n={n} actions={actions} /> });
  }

  return (
    <Panel aria-label="Selected toy" className="flex min-w-0 flex-[999_1_560px] flex-col gap-4 px-6 py-5">
      <div className="flex flex-wrap items-baseline gap-2.5">
        <h1 ref={heading} tabIndex={-1} className="m-0 text-title-lg">
          {toy.name}
        </h1>
        <IdText>{toy.toy_id}</IdText>
        <span className="text-muted-foreground tabular-nums">
          {num(toy.units_per_year)} units / yr at {price(toy.retail_price_usd)}
        </span>
        <span className="ml-auto text-small text-muted-foreground">{position}</span>
      </div>

      <ReasonCallout kind={plan.reasonKind} title={plan.reason}>
        {plan.chains.map((step) => (
          <Chain key={`${step.part_id}-${step.factory.factory_id}`} toyName={toy.name} step={step} />
        ))}
        {checks.map((c) => (
          <div key={c.part.part_id} className="text-small text-foreground-secondary">
            <SecondSourceLine check={c} named={checks.length > 1} failed={detailFailed} />
          </div>
        ))}
      </ReasonCallout>

      {detailFailed && <ErrorBanner message="Couldn't load this toy's other sources." onRetry={onRetry} />}

      <StepList label="Steps for this toy">
        {steps.map((step, i) => (
          <Fragment key={step.key}>{step.render(i + 1)}</Fragment>
        ))}
      </StepList>

      {plan.tracks.length > 0 && <ProgressTracks plan={plan} actions={actions} />}
      <div className="flex justify-end border-t border-border-hairline pt-3">
        <Button variant="ghost" size="sm" onClick={onSkip}>
          Skip for now →
        </Button>
      </div>
    </Panel>
  );
}
