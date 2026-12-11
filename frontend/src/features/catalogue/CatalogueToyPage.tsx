import { Link, useNavigate, useParams } from "react-router-dom";

import { Button, DataTable, ErrorBanner, Icon, IdText, Panel, Pill, SkeletonRows } from "@/design-system";
import { Phase, phasePath } from "@/entities/case/model";
import { useCasePlans } from "@/entities/case/plans";
import { useFlagDialog } from "@/entities/supplier/flag-dialog";
import { useToy } from "@/entities/toy/api";
import { location, num, plantName, price } from "@/shared/format";
import { HttpError } from "@/shared/http";
import { paths, toyAt } from "@/shared/routes";
import type { BomLine } from "@/shared/types";

export function CatalogueToyPage() {
  const { toyId = "" } = useParams();
  const toy = useToy(toyId);
  const { plans } = useCasePlans();
  const navigate = useNavigate();
  const openFlag = useFlagDialog();
  const openCase = plans.find((p) => p.toy.toy_id === toyId && p.phase !== Phase.Resolved);
  const t = toy.data?.toy;

  return (
    <>
      <Link to={paths.catalogue} className="self-start text-foreground-secondary underline underline-offset-3">
        ← Catalogue
      </Link>
      {toy.isPending && (
        <Panel>
          <SkeletonRows rows={10} />
        </Panel>
      )}
      {toy.isError &&
        (toy.error instanceof HttpError && toy.error.status === 404 ? (
          <Panel className="px-6 py-10 text-center text-muted-foreground">This toy is not in your catalogue.</Panel>
        ) : (
          <ErrorBanner onRetry={() => toy.refetch()} />
        ))}
      {t && (
        <>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="m-0 text-title-lg">{t.name}</h1>
            <IdText>{t.toy_id}</IdText>
            <span className="text-muted-foreground tabular-nums">
              {num(t.units_per_year)} units / yr at {price(t.retail_price_usd)} · {t.part_count} parts
            </span>
            {t.flagged_piece_count > 0 && (
              <span className="font-semibold tabular-nums">
                {t.flagged_part_count} flagged {t.flagged_part_count === 1 ? "part" : "parts"}:{" "}
                {num(t.flagged_piece_count)} pieces per toy, {num(t.flagged_piece_count * t.units_per_year)} a year
              </span>
            )}
          </div>
          {openCase && (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card px-3.5 py-2.5">
              <span className="text-foreground-secondary">
                This toy is {openCase.phase === Phase.Progress ? "in progress" : "open"}. Next:{" "}
                <b className="text-foreground">{openCase.next}</b>
              </span>
              <Button size="sm" className="ml-auto" onClick={() => navigate(toyAt(phasePath[openCase.phase], toyId))}>
                Go to this toy
              </Button>
            </div>
          )}
          <DataTable<BomLine>
            label="Bill of materials"
            minWidth={960}
            rowAlign="start"
            rows={toy.data?.bom ?? []}
            rowKey={(b) => b.part_id}
            columns={[
              {
                key: "part",
                header: "Part",
                width: "minmax(200px, 1.2fr)",
                cell: (b) => (
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{b.part_name}</span>
                    {b.sources.length > 1 && <Pill>{b.sources.length} sources</Pill>}
                  </span>
                ),
              },
              { key: "pid", header: "Part ID", width: "100px", cell: (b) => <IdText>{b.part_id}</IdText> },
              { key: "qty", header: "Qty", width: "50px", align: "right", cell: (b) => b.quantity },
              {
                key: "src",
                header: "Made by · supplier → factory · location · unit cost",
                width: "minmax(480px, 3fr)",
                cell: (b) => (
                  <div className="flex flex-col gap-1">
                    {b.sources.map((s) =>
                      s.supplier.flagged ? (
                        <div
                          key={s.factory.factory_id}
                          className="rounded-sm border border-destructive-border bg-destructive-subtle px-2 py-0.5 text-destructive-subtle-foreground"
                        >
                          <b>{s.supplier.name} · flagged</b> → {plantName(s.factory)}{" "}
                          <span className="font-mono text-caption">{s.factory.factory_id}</span> · {location(s.factory)}{" "}
                          · {price(s.unit_cost_usd)} / unit
                        </div>
                      ) : (
                        <div key={s.factory.factory_id} className="flex items-center gap-2">
                          <span className="flex-1">
                            <span className="font-medium">{s.supplier.name}</span> → {plantName(s.factory)}{" "}
                            <IdText>{s.factory.factory_id}</IdText> ·{" "}
                            <span className="text-foreground-secondary">{location(s.factory)}</span> ·{" "}
                            {price(s.unit_cost_usd)} / unit
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Flag ${s.supplier.name}`}
                            onClick={() => openFlag(s.supplier.supplier_id)}
                          >
                            <Icon name="flag" />
                            Flag
                          </Button>
                        </div>
                      ),
                    )}
                  </div>
                ),
              },
            ]}
          />
        </>
      )}
    </>
  );
}
