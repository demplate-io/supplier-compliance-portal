import { SegmentedNav } from "@/design-system";
import { Phase } from "@/entities/case/model";
import { queueOf, type ToyPlan } from "@/entities/case/rules";
import { paths } from "@/shared/routes";

/** In progress and Resolved: one body of work, two filters. */
export function ProgressTabs({ plans }: { plans: ToyPlan[] }) {
  return (
    <SegmentedNav
      label="Show"
      size="sm"
      fullWidth
      items={[
        { to: paths.progress, label: "In progress", count: queueOf(plans, Phase.Progress).length },
        { to: paths.resolved, label: "Resolved", count: plans.filter((p) => p.resolved).length },
      ]}
    />
  );
}
