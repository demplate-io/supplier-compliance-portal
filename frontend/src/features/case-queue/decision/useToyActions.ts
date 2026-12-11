import { useToast } from "@/design-system";
import * as change from "@/entities/case/actions";
import { Phase, TrackKind, type Answer, type CaseState, type NewSource, type ToyCase } from "@/entities/case/model";
import { planToy, type PartCheck, type ToyPlan, type Track } from "@/entities/case/rules";
import { useCase } from "@/entities/case/store";

import { secondSource } from "./text";

/** The toast when an action moves the toy to another queue. */
function movedText(phase: Phase, toyName: string, text: string): string {
  switch (phase) {
    case Phase.Resolved:
      return `${toyName} resolved · every stage closed`;
    case Phase.Progress:
      return `${toyName}: every decision made · moved to In progress`;
    case Phase.Open:
      return `${text} · ${toyName} is back in Open`;
  }
}

function stageText(t: Track): string {
  switch (t.kind) {
    case TrackKind.Discontinue:
      return "listing removed";
    case TrackKind.Clean:
      return "open orders moved";
    case TrackKind.Recall:
    case TrackKind.Source:
      return `${t.stages[t.done].label.toLowerCase()} recorded`;
  }
}

/** Moves on when the toy leaves the queue (new phase, or waiting); otherwise keeps focus. */
export function useToyActions(plan: ToyPlan, { onHandled, stay }: { onHandled: () => void; stay: () => void }) {
  const { state, update, restore, stamp, now } = useCase();
  const toast = useToast();
  const { toy, checks } = plan;
  const id = toy.toy_id;
  const tc: ToyCase = state.toys[id] ?? {};

  const act = (fn: (s: CaseState) => CaseState, text: string) => {
    const before = update(fn);
    const after = planToy(toy, fn(before).toys[id]);
    const message = after.phase === plan.phase ? text : movedText(after.phase, toy.name, text);
    toast({ text: message, onUndo: () => restore(before) });
    if (after.phase !== plan.phase || after.waiting) onHandled();
    else stay();
  };

  return {
    tc,
    answer: (c: PartCheck, value: Answer, text: string) => {
      const at = stamp(c.suppliers);
      act((s) => change.answerSource(s, id, c.part.part_id, value, at), text);
    },
    startRecall: () => {
      const at = stamp(plan.suppliers);
      act((s) => change.startRecall(s, id, at), `Recall started for ${toy.name}: retailers notified`);
    },
    pickAlternative: (partId: string, key: string) => update((s) => change.pickAlternative(s, id, partId, key)),
    chooseSources: (picked: Array<{ partId: string; key: string; supplierId: string; label: string }>) => {
      const at = stamp(plan.suppliers);
      const sources: Record<string, NewSource> = Object.fromEntries(
        picked.map((p) => [p.partId, { ...at, key: p.key, supplier_id: p.supplierId, label: p.label }]),
      );
      act((s) => change.chooseSources(s, id, sources), `New sources chosen for ${toy.name}: spec check next`);
    },
    discontinue: () => {
      const at = stamp(plan.suppliers);
      act((s) => change.discontinue(s, id, at), `${toy.name} will be discontinued`);
    },
    orderFromSecondSources: () => {
      const one = checks.length === 1 ? checks[0] : undefined;
      const summary = one
        ? `stock was made by ${secondSource(one)} · ${one.part.part_name} now ordered only from them`
        : `stock was made by the second sources · ${checks.map((c) => `${c.part.part_name} only from ${secondSource(c)}`).join(", ")}`;
      const to = [...new Set(checks.flatMap((c) => (c.clean ? [c.clean.supplierId] : [])))];
      const at = stamp(plan.suppliers);
      act(
        (s) => change.orderFromSecondSources(s, id, at, summary, to),
        one
          ? `${toy.name}: ${one.part.part_name} now from ${secondSource(one)} only`
          : `${toy.name}: ${checks.length} parts now from their second source only`,
      );
    },
    advance: (t: Track) => {
      const at = now();
      act((s) => change.recordStage(s, id, t, at), `${toy.name}: ${stageText(t)}`);
    },
    specFailed: (t: Track) =>
      act((s) => change.specFailed(s, id, t.partId!), `Spec check failed: ${tc.sources![t.partId!].label}`),
  };
}

export type ToyActions = ReturnType<typeof useToyActions>;
