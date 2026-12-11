import { useNavigate, useSearchParams } from "react-router-dom";

import { Button, IdText, ListRow, Panel, Pill, useToast } from "@/design-system";
import { reopen as reopenToy } from "@/entities/case/actions";
import { useCasePlans } from "@/entities/case/plans";
import { timeline, type ToyPlan } from "@/entities/case/rules";
import { useCase } from "@/entities/case/store";
import { ActivityPanel } from "@/entities/case/ui/ActivityPanel";
import { ProgressTabs } from "@/entities/case/ui/ProgressTabs";
import { date, money, num, price } from "@/shared/format";
import { paths, toyAt } from "@/shared/routes";

export function ResolvedPage() {
  const { impact, ready, plans } = useCasePlans();
  const { state, update, restore } = useCase();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // CaseLayout renders this only once the case is loaded.
  if (!impact.data || !ready) return null;

  const resolved = plans.filter((p) => p.resolved);
  const selected = resolved.find((p) => p.toy.toy_id === params.get("toy")) ?? resolved.at(0);
  const reopen = (p: ToyPlan) => {
    const before = update((s) => reopenToy(s, p.toy.toy_id, p.needsRecall));
    toast({ text: `${p.toy.name} reopened`, onUndo: () => restore(before) });
    void navigate(toyAt(paths.open, p.toy.toy_id));
  };
  const closedAt = (p: ToyPlan) => {
    const last = timeline(state.toys[p.toy.toy_id]).at(-1);
    return last ? `${date(last.at)} · ${last.by}` : "";
  };

  return (
    <div className="flex flex-wrap items-start gap-5">
      <h1 tabIndex={-1} className="sr-only">
        Resolved toys
      </h1>
      <Panel aria-label="Resolved" className="max-w-[380px] min-w-0 flex-[1_1_300px] self-start overflow-hidden">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
          <h2 className="m-0 text-title">In progress</h2>
          <ProgressTabs plans={plans} />
        </div>
        <div className="flex max-h-[640px] flex-col gap-2 overflow-auto border-t border-border-hairline p-3">
          {resolved.map((p) => (
            <ListRow
              key={p.toy.toy_id}
              title={p.toy.name}
              trailing={
                <Pill tone="primary" dot>
                  Resolved
                </Pill>
              }
              subtitle={`Closed ${closedAt(p)}`}
              selected={p === selected}
              onSelect={() => setParams({ toy: p.toy.toy_id }, { replace: true })}
            />
          ))}
          {resolved.length === 0 && (
            <div className="px-3.5 py-6 text-center text-muted-foreground">
              Nothing resolved yet. Each toy lands here with what was done, so the case can be audited.
            </div>
          )}
        </div>
      </Panel>

      {selected && (
        <>
          <Panel
            aria-label="Selected toy"
            className="flex min-w-0 flex-[999_1_480px] flex-col gap-4 self-start px-6 py-5"
          >
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="m-0 text-title-lg">{selected.toy.name}</h2>
              <IdText>{selected.toy.toy_id}</IdText>
              <span className="text-muted-foreground tabular-nums">
                {num(selected.toy.units_per_year)} units / yr at {price(selected.toy.retail_price_usd)} ·{" "}
                {money(selected.toy.exposure_usd)} / yr
              </span>
            </div>
            <div className="rounded-md border border-border bg-surface-subtle px-4 py-3">
              <div className="text-eyebrow text-muted-foreground uppercase">What was done</div>
              <p className="m-0 mt-1">{selected.outcome}</p>
              <p className="m-0 mt-1 text-small text-muted-foreground">Closed {closedAt(selected)}</p>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border-hairline pt-3">
              <span className="text-small text-muted-foreground">Reopening sends it back to the queue.</span>
              <Button onClick={() => reopen(selected)}>Reopen</Button>
            </div>
          </Panel>
          <ActivityPanel toyName={selected.toy.name} toyCase={state.toys[selected.toy.toy_id]} />
        </>
      )}
    </div>
  );
}
