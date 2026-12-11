import { Fragment } from "react";

import { Button, IdText, Skeleton, SourcePicker, StepDoneNote, StepItem, stepState } from "@/design-system";
import { optionText, type PartGroup, type ToyPlan } from "@/entities/case/rules";

import { by } from "./text";
import type { ToyActions } from "./useToyActions";

export function ReplaceStep({
  plan,
  n,
  actions,
  detailLoading,
  detailFailed,
}: {
  plan: ToyPlan;
  n: number;
  actions: ToyActions;
  detailLoading: boolean;
  detailFailed: boolean;
}) {
  const { toy } = plan;
  const { tc } = actions;
  /** The saved pick while still offered (a flag can take it away), else the cheapest. */
  const chosen = (partId: string, keys: string[]) => {
    const k = tc.alt?.[partId];
    return k && keys.includes(k) ? k : keys[0];
  };
  const missing = plan.openGroups.filter((g) => g.options.length === 0);
  const canSwitch = !detailLoading && !detailFailed && missing.length === 0;
  const switchTo = () =>
    actions.chooseSources(
      plan.openGroups.map(({ part, options }) => {
        const key = chosen(
          part.part_id,
          options.map((o) => o.key),
        );
        const o = options.find((x) => x.key === key)!;
        return {
          partId: part.part_id,
          key: o.key,
          supplierId: o.supplierId,
          label: `${part.part_name} → ${o.supplier} (${o.factoryId})`,
        };
      }),
    );

  const renderGroup = (g: PartGroup) => {
    const part = (
      <>
        {g.part.part_name} ×{g.part.quantity} · <IdText>{g.part.part_id}</IdText>
      </>
    );
    if (g.options.length === 0 && detailLoading) return <Skeleton className="h-16 w-full" />;
    if (g.options.length === 0) {
      const why = detailFailed ? "other sources couldn’t be loaded." : "no other source on file.";
      return (
        <div className="text-small text-muted-foreground">
          {part}: {why}
        </div>
      );
    }
    return (
      <SourcePicker
        name={`${toy.toy_id}-${g.part.part_id}`}
        legend={`${g.part.part_name} ×${g.part.quantity}`}
        partId={g.part.part_id}
        options={g.options.map((o) => ({ key: o.key, text: optionText(o) }))}
        failed={g.failed.map((o) => ({ key: o.key, text: optionText(o) }))}
        value={chosen(
          g.part.part_id,
          g.options.map((o) => o.key),
        )}
        onChange={(key) => actions.pickAlternative(g.part.part_id, key)}
      />
    );
  };

  return (
    <StepItem
      state={stepState(plan.replaced, plan.recalled)}
      n={n}
      title={
        plan.openGroups.length > 1 || (plan.replaced && plan.groups.length > 1)
          ? `Replace the ${plan.flaggedNames} sources`
          : `Replace the ${plan.flaggedNames} source`
      }
    >
      {plan.replaced ? (
        <StepDoneNote>
          {tc.discontinued
            ? `${toy.name} will be discontinued · ${by(tc.discontinued)}`
            : `New ${plan.groups.length > 1 ? "sources" : "source"} chosen: spec check next`}
        </StepDoneNote>
      ) : (
        <>
          {plan.openGroups.map((g) => (
            <Fragment key={g.part.part_id}>{renderGroup(g)}</Fragment>
          ))}
          <div className="text-caption text-muted-foreground">
            Same part type from another supplier. Its spec is checked next, before the first order.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant={plan.recalled ? "primary" : "secondary"}
              blocked={!canSwitch}
              blockedReasonId={canSwitch ? undefined : "switch-why"}
              onClick={switchTo}
            >
              {plan.openGroups.length > 1 ? "Switch to these sources" : "Switch to this source"}
            </Button>
            <Button variant="link" onClick={actions.discontinue}>
              Discontinue {toy.name} instead
            </Button>
          </div>
          {!canSwitch && !detailLoading && (
            <div id="switch-why" className="text-caption text-muted-foreground">
              {detailFailed
                ? "The other sources couldn't be loaded. Retry above."
                : `No other source on file for ${missing.map((g) => g.part.part_name).join(", ")}.`}
            </div>
          )}
        </>
      )}
    </StepItem>
  );
}
