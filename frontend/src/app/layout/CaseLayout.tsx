import { Outlet } from "react-router-dom";

import { ErrorBanner, Panel, SkeletonRows } from "@/design-system";
import { useCasePlans } from "@/entities/case/plans";
import { useFlagDialog } from "@/entities/supplier/flag-dialog";
import { CaseSection } from "@/features/case-header/CaseSection";
import { NothingFlagged } from "@/features/case-header/NothingFlagged";

/** Renders the case views only once the case is loaded and a supplier is flagged. */
export function CaseLayout() {
  const { impact, ready, plans } = useCasePlans();
  const openFlag = useFlagDialog();

  if (impact.isPending || (!ready && !impact.isError))
    return (
      <Panel>
        <SkeletonRows rows={8} />
      </Panel>
    );
  if (impact.isError) return <ErrorBanner onRetry={() => impact.refetch()} />;
  const flagged = impact.data.flagged_suppliers;
  if (flagged.length === 0) return <NothingFlagged onFlag={() => openFlag()} />;
  return (
    <>
      <CaseSection flagged={flagged} plans={plans} />
      <Outlet />
    </>
  );
}
