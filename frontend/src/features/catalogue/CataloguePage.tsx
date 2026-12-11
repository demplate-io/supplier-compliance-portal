import { Link, useSearchParams } from "react-router-dom";

import { DataTable, ErrorBanner, IdText, MultiSelect, Panel, Pill, SkeletonRows, StatCard } from "@/design-system";
import { NextKind, Phase, phasePath } from "@/entities/case/model";
import { useCasePlans } from "@/entities/case/plans";
import type { ToyPlan } from "@/entities/case/rules";
import { NextStep } from "@/entities/case/ui/NextStep";
import { useToys } from "@/entities/toy/api";
import { ToyStatus } from "@/entities/toy/model";
import { money, num } from "@/shared/format";
import { toyAt, toyInCatalogue } from "@/shared/routes";
import type { ToySummary } from "@/shared/types";

const STATUSES: ToyStatus[] = [ToyStatus.Affected, ToyStatus.AtRisk, ToyStatus.Clear];
const LABEL: Record<ToyStatus, string> = {
  [ToyStatus.Affected]: "Affected",
  [ToyStatus.AtRisk]: "At risk",
  [ToyStatus.Clear]: "Clear",
};

function StatusCell({ toy }: { toy: ToySummary }) {
  if (toy.status === ToyStatus.Clear) return <span className="text-muted-foreground">Clear</span>;
  return (
    <Pill tone={toy.status === ToyStatus.Affected ? "destructive" : "warning"} dot>
      {LABEL[toy.status]}
    </Pill>
  );
}

const PHASE: Record<Phase, string> = {
  [Phase.Open]: "Open",
  [Phase.Progress]: "In progress",
  [Phase.Resolved]: "Resolved",
};

/** The same next step as the queues: both come from planToy. */
function CaseCell({ plan }: { plan?: ToyPlan }) {
  if (!plan) return null;
  const path = phasePath[plan.phase];
  const to = plan.phase === Phase.Resolved ? path : toyAt(path, plan.toy.toy_id);
  return (
    <Link to={to} className="flex flex-col gap-0.5 text-foreground no-underline hover:underline">
      <span className="text-caption text-muted-foreground">
        {PHASE[plan.phase]}
        <span className="sr-only">:</span>
      </span>
      {plan.resolved ? (
        <NextStep kind={NextKind.Clean} next="Every stage closed" />
      ) : (
        <NextStep kind={plan.kind} next={plan.next} />
      )}
      <span className="sr-only">, {plan.toy.name}</span>
    </Link>
  );
}

export function CataloguePage() {
  const toys = useToys();
  const { ready, plans } = useCasePlans();
  const planOf = new Map(plans.map((p) => [p.toy.toy_id, p]));
  const [params, setParams] = useSearchParams();
  const all = toys.data?.items ?? [];
  const count = (s: ToyStatus) => all.filter((t) => t.status === s).length;
  const hit = all.length - count(ToyStatus.Clear);
  // ?status=affected&status=at_risk. None: every toy.
  const asked = params.getAll("status");
  const show = STATUSES.filter((s) => asked.includes(s) && count(s) > 0);
  const rows = show.length ? all.filter((t) => show.includes(t.status)) : all;

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-title-lg">Toys catalogue</h1>
        <p className="m-0 text-muted-foreground">
          {toys.data ? `The ${all.length} toys you sell` : "The toys you sell"}, by revenue / year. Open a toy to see
          its parts and where each one is made.
        </p>
      </div>
      {toys.isPending && (
        <Panel>
          <SkeletonRows rows={10} />
        </Panel>
      )}
      {toys.isError && <ErrorBanner onRetry={() => toys.refetch()} />}
      {toys.isSuccess && (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            <StatCard
              tone="destructive"
              label="Affected"
              value={count(ToyStatus.Affected)}
              hint="A part has no clean source"
            />
            <StatCard
              tone="warning"
              label="At risk"
              value={count(ToyStatus.AtRisk)}
              hint="A part has a clean second source"
            />
            <StatCard
              label="All toys"
              value={all.length}
              hint={`${hit} of ${all.length} toys use a flagged supplier`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-title">{show.length ? show.map((s) => LABEL[s]).join(" · ") : "All toys"}</h2>
            {hit > 0 && (
              <MultiSelect<ToyStatus>
                label="Show"
                allLabel="All toys"
                pluralLabel="statuses"
                allCount={all.length}
                count={rows.length}
                value={show}
                onChange={(s) => setParams({ status: s }, { replace: true })}
                options={STATUSES.filter((s) => count(s) > 0).map((s) => ({
                  value: s,
                  label: LABEL[s],
                  count: count(s),
                }))}
              />
            )}
          </div>
          <DataTable<ToySummary>
            label="Toys"
            rows={rows}
            rowKey={(t) => t.toy_id}
            columns={[
              {
                key: "name",
                header: "Toy",
                width: "minmax(220px, 2fr)",
                cell: (t) => (
                  <Link
                    to={toyInCatalogue(t.toy_id)}
                    className="font-semibold text-foreground underline decoration-border-strong underline-offset-3"
                  >
                    {t.name}
                  </Link>
                ),
              },
              { key: "id", header: "ID", width: "120px", cell: (t) => <IdText>{t.toy_id}</IdText> },
              { key: "status", header: "Status", width: "110px", cell: (t) => <StatusCell toy={t} /> },
              {
                key: "flagged",
                header: "Flagged parts",
                width: "130px",
                align: "right",
                cell: (t) =>
                  t.flagged_part_count > 0 ? (
                    <span className="flex flex-col">
                      <span className="font-semibold">
                        {t.flagged_part_count} of {t.part_count}
                      </span>
                      <span className="text-caption text-muted-foreground">
                        {num(t.flagged_piece_count)} {t.flagged_piece_count === 1 ? "piece" : "pieces"} / toy
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">0 of {t.part_count}</span>
                  ),
              },
              {
                key: "case",
                header: "In the case",
                width: "minmax(220px, 2fr)",
                cell: (t) => (ready ? <CaseCell plan={planOf.get(t.toy_id)} /> : null),
              },
              {
                key: "units",
                header: "Units / yr",
                width: "120px",
                align: "right",
                cell: (t) => num(t.units_per_year),
              },
              {
                key: "rev",
                header: "Revenue / yr ↓",
                width: "140px",
                align: "right",
                cell: (t) => <span className="font-semibold">{money(t.exposure_usd)}</span>,
              },
            ]}
          />
        </>
      )}
    </>
  );
}
