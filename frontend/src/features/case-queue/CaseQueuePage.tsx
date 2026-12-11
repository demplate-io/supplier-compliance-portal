import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { MultiSelect, Panel } from "@/design-system";
import { Phase, type QueuePhase } from "@/entities/case/model";
import { useCasePlans } from "@/entities/case/plans";
import { plansOf, queueOf, type ToyPlan } from "@/entities/case/rules";
import { useCase } from "@/entities/case/store";
import { ActivityPanel } from "@/entities/case/ui/ActivityPanel";
import { ProgressTabs } from "@/entities/case/ui/ProgressTabs";
import { money } from "@/shared/format";
import type { SupplierRef } from "@/shared/types";

import { DecisionPanel } from "./decision/DecisionPanel";
import { QueueItem } from "./QueueItem";

export const OpenPage = () => <CaseQueuePage phase={Phase.Open} />;
export const InProgressPage = () => <CaseQueuePage phase={Phase.Progress} />;

/** `only`: the suppliers the queue is filtered to. */
function emptyQueueText(phase: QueuePhase, inProgress: number, only: SupplierRef[]): string {
  if (phase === Phase.Progress) return "Nothing in progress.";
  if (inProgress > 0) return `No decisions left. Record the open stages in In progress (${inProgress}).`;
  if (only.length === 1)
    return `Every toy ${only[0].name} reaches is resolved. Lift its order halt in the case details above when you are ready.`;
  if (only.length > 1)
    return "Every toy these suppliers reach is resolved. Lift their order halts in the case details above when you are ready.";
  return "Every toy is resolved. Lift the order halts in the case details above when you are ready.";
}

function CaseQueuePage({ phase }: { phase: QueuePhase }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("toy");
  const { impact, ready, plans, selectedLoading, selectedFailed, retrySelected } = useCasePlans(requested);
  const { state } = useCase();
  // After an action the panel takes focus; picked from the queue, focus stays there.
  const [focusPanel, setFocusPanel] = useState(false);
  // The last pick, until ?toy= catches up: the router applies it as a transition.
  const [nextId, setNextId] = useState<string | null>(null);
  // Empty: every supplier. An id is ignored once its flag is withdrawn.
  const [onlyIds, setOnlyIds] = useState<string[]>([]);
  const only = impact.data?.flagged_suppliers.filter((f) => onlyIds.includes(f.supplier_id)) ?? [];
  const shown = only.length
    ? plansOf(
        plans,
        only.map((f) => f.supplier_id),
      )
    : plans;

  const open = queueOf(shown, phase);
  const fallback = open.find((p) => !p.waiting) ?? open.at(0);
  const selected =
    open.find((p) => p.toy.toy_id === requested) ?? open.find((p) => p.toy.toy_id === nextId) ?? fallback;
  const selectedId = selected?.toy.toy_id;
  const select = (id: string | null) => {
    setNextId(id);
    setParams(id ? { toy: id } : {}, { replace: true });
  };
  /** On to the toy after `p`, not back to the top. */
  const moveOn = (p: ToyPlan) => {
    const rest = open.filter((x) => x !== p);
    setFocusPanel(true);
    select(rest.length ? rest[Math.min(open.indexOf(p), rest.length - 1)].toy.toy_id : null);
  };

  // ?toy= decides which detail is loaded: keep it in step.
  useEffect(() => {
    if (selectedId && selectedId !== requested) setParams({ toy: selectedId }, { replace: true });
  }, [selectedId, requested, setParams]);

  // CaseLayout renders this only once the case is loaded.
  if (!impact.data || !ready) return null;
  const flagged = impact.data.flagged_suppliers;

  const openCount = (xs: typeof plans) => queueOf(xs, phase).length;
  const title = phase === Phase.Open ? "Queue" : "In progress";
  const inProgress = queueOf(shown, Phase.Progress).length;

  return (
    <>
      <div className="flex flex-wrap items-start gap-5">
        {phase === Phase.Progress && (
          <h1 tabIndex={-1} className="sr-only">
            Toys in progress
          </h1>
        )}
        <Panel
          aria-label={phase === Phase.Open ? "Open toys" : "Toys in progress"}
          className="max-w-[380px] min-w-0 flex-[1_1_300px] self-start overflow-hidden"
        >
          <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-title">{title}</h2>
              <span className="text-caption text-muted-foreground">by revenue at stake</span>
            </div>
            {phase === Phase.Progress && <ProgressTabs plans={shown} />}
            {flagged.length > 1 && (
              <MultiSelect
                label="Show the toys of"
                allLabel="All suppliers"
                pluralLabel="suppliers"
                fullWidth
                allCount={openCount(plans)}
                count={openCount(shown)}
                value={only.map((f) => f.supplier_id)}
                onChange={(ids) => {
                  setOnlyIds(ids);
                  setFocusPanel(false);
                  select(null);
                }}
                options={flagged.map((f) => ({
                  value: f.supplier_id,
                  label: f.name,
                  count: openCount(plansOf(plans, [f.supplier_id])),
                }))}
              />
            )}
          </div>
          <div className="flex max-h-[640px] flex-col gap-2 overflow-auto border-t border-border-hairline p-3">
            {open.map((p) => (
              <QueueItem
                key={p.toy.toy_id}
                name={p.toy.name}
                money={money(p.toy.exposure_usd)}
                kind={p.kind}
                next={p.next}
                selected={p.toy.toy_id === selected?.toy.toy_id}
                onSelect={() => {
                  setFocusPanel(false);
                  select(p.toy.toy_id);
                }}
              />
            ))}
            {open.length === 0 && (
              <div className="px-3.5 py-6 text-center text-muted-foreground">
                {phase === Phase.Open
                  ? "Nothing left open."
                  : "Nothing in progress. A toy moves here once every decision is made, and on to Resolved when every stage is closed."}
              </div>
            )}
          </div>
        </Panel>

        {selected ? (
          <DecisionPanel
            key={selected.toy.toy_id}
            plan={selected}
            position={`${open.indexOf(selected) + 1} of ${open.length} ${phase === Phase.Open ? "open" : "in progress"}`}
            // Its detail loads only once the URL names this toy.
            detailLoading={selected.toy.toy_id !== requested || selectedLoading}
            detailFailed={selected.toy.toy_id === requested && selectedFailed}
            onRetry={retrySelected}
            focusOnMount={focusPanel}
            onHandled={() => moveOn(selected)}
            onSkip={() => open.length > 1 && moveOn(selected)}
          />
        ) : (
          <Panel aria-label="Selected toy" className="flex-[999_1_560px] px-6 py-10 text-center text-muted-foreground">
            {emptyQueueText(phase, inProgress, only)}
          </Panel>
        )}
        {selected && phase === Phase.Progress && (
          <ActivityPanel toyName={selected.toy.name} toyCase={state.toys[selected.toy.toy_id]} />
        )}
      </div>
    </>
  );
}
