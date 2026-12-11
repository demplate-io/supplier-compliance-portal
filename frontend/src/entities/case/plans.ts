import { useQueries } from "@tanstack/react-query";

import { partsNeedingAlternatives, planToy, toOption, type SourceOption, type ToyPlan } from "@/entities/case/rules";
import { useCase } from "@/entities/case/store";
import { useImpact } from "@/entities/impact/api";
import { fetchToy, partKeys, toyKeys } from "@/entities/toy/api";
import { ToyStatus } from "@/entities/toy/model";
import { api, call } from "@/shared/http";
import type { ToyDetail } from "@/shared/types";

/** Other sources per part, from unflagged suppliers, cheapest first. */
function useAlternatives(partIds: string[]) {
  const results = useQueries({
    queries: partIds.map((partId) => ({
      queryKey: partKeys.alternatives(partId),
      queryFn: async () =>
        (await call(api.GET("/api/parts/{part_id}/alternatives", { params: { path: { part_id: partId } } }))).items.map(
          toOption,
        ),
    })),
  });
  const byPart: Record<string, SourceOption[]> = {};
  results.forEach((r, i) => r.data && (byPart[partIds[i]] = r.data));
  return {
    byPart,
    pending: results.some(loading),
    failed: results.some(failed),
    retry: () => {
      for (const r of results) if (r.isError) void r.refetch();
    },
  };
}

type QueryState = { isPending: boolean; isError: boolean; isFetching: boolean };
/** Pending, or failed and retrying. */
const loading = (q?: QueryState) => !!q && (q.isPending || (q.isError && q.isFetching));
const failed = (q?: QueryState) => !!q && q.isError && !q.isFetching;

/** Loads the detail of at-risk toys (their next step names the second source) and of `selectedId`. */
export function useCasePlans(selectedId?: string | null) {
  const impact = useImpact();
  const { state, ready } = useCase();
  const toys = impact.data?.toys ?? [];
  const needDetail = toys.filter((t) => t.status === ToyStatus.AtRisk || t.toy_id === selectedId).map((t) => t.toy_id);
  const details = useQueries({
    queries: needDetail.map((id) => ({
      queryKey: toyKeys.toy(id),
      queryFn: () => fetchToy(id),
    })),
  });
  const detailById = new Map<string, ToyDetail>();
  details.forEach((d, i) => d.data && detailById.set(needDetail[i], d.data));

  // Parts with no unflagged source left.
  const selectedToy = toys.find((t) => t.toy_id === selectedId);
  const selectedDetail = selectedId ? detailById.get(selectedId) : undefined;
  const alternatives = useAlternatives(selectedToy ? partsNeedingAlternatives(selectedToy, selectedDetail) : []);

  const flagged = impact.data?.flagged_suppliers.map((f) => f.supplier_id) ?? [];
  const plans: ToyPlan[] = toys.map((t) =>
    planToy(
      t,
      state.toys[t.toy_id],
      detailById.get(t.toy_id),
      t.toy_id === selectedId ? alternatives.byPart : undefined,
      flagged,
    ),
  );
  const selectedDetailQuery = selectedId ? details[needDetail.indexOf(selectedId)] : undefined;
  const selectedLoading = !!selectedId && (loading(selectedDetailQuery) || alternatives.pending);
  /** Say so, never "no other source". */
  const selectedFailed = !!selectedId && (failed(selectedDetailQuery) || alternatives.failed);
  const retrySelected = () => {
    if (selectedDetailQuery?.isError) void selectedDetailQuery.refetch();
    alternatives.retry();
  };
  return { impact, ready, plans, detailById, selectedLoading, selectedFailed, retrySelected };
}
