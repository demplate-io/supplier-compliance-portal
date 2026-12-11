import { ToyStatus } from "@/entities/toy/model";
import { plantName, price } from "@/shared/format";
import type { BomSource, ImpactToy, ToyDetail, TraceStep } from "@/shared/types";

import {
  Answer,
  HaltStatus,
  NextKind,
  Phase,
  ReasonKind,
  TrackKind,
  type Covered,
  type Halt,
  type QueuePhase,
  type Stamp,
  type ToyCase,
} from "./model";

export type SourceOption = {
  key: string; // factory_id
  supplierId: string;
  supplier: string;
  plant: string;
  factoryId: string;
  country: string;
  cost: number;
};

export const toOption = (s: BomSource): SourceOption => ({
  key: s.factory.factory_id,
  supplierId: s.supplier.supplier_id,
  supplier: s.supplier.name,
  plant: plantName(s.factory),
  factoryId: s.factory.factory_id,
  country: s.factory.country,
  cost: s.unit_cost_usd,
});

export const optionText = (o: SourceOption) =>
  `${o.supplier} · ${o.plant} · ${o.factoryId} · ${o.country} · ${price(o.cost)} / unit`;

export type PartGroup = { part: TraceStep; options: SourceOption[]; failed: SourceOption[] };

/** A stage is done once it has a stamp; `next` labels the button that records the next one. */
export type Track = {
  id: string;
  kind: TrackKind;
  title: string;
  sub: string;
  stages: { label: string; done?: Stamp | null }[];
  done: number;
  closed: boolean;
  next?: string;
  partId?: string;
};

/** A part with a flagged and an unflagged source: which one made the stock? */
export type PartCheck = {
  part: TraceStep;
  /** What an answer about it covers. */
  suppliers: string[];
  /** Once the toy detail is loaded. */
  clean?: SourceOption;
  /** Only if given for the suppliers flagged now. */
  answer?: Covered & { value: Answer };
};

export type ToyPlan = {
  toy: ImpactToy;
  /** What a recall or replacement covers. */
  suppliers: string[];
  flaggedNames: string;
  atRisk: boolean;
  confirmed: boolean;
  clean: boolean;
  waiting: boolean;
  checking: boolean;
  needsRecall: boolean;
  recalled: boolean;
  recallClosed: boolean;
  /** A new source for each part, or discontinued (no recall: second sources only). */
  replaced: boolean;
  phase: Phase;
  resolved: boolean;
  tracks: Track[];
  kind: NextKind;
  next: string;
  reasonKind: ReasonKind;
  reason: string;
  chains: TraceStep[];
  checks: PartCheck[];
  checkPart?: TraceStep;
  groups: PartGroup[];
  openGroups: PartGroup[];
  outcome: string;
};

const uniqueBy = <T>(xs: T[], key: (x: T) => string) => {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(key(x)) ? false : (seen.add(key(x)), true)));
};

const joinNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const suppliersOf = (trace: TraceStep[]) =>
  uniqueBy(
    trace.map((t) => t.supplier.supplier_id),
    (id) => id,
  );

/** A step taken before another supplier was flagged doesn't cover it: the step is due again. */
export function covers(step: { suppliers: string[] } | null | undefined, suppliers: string[]): boolean {
  return !!step && suppliers.every((s) => step.suppliers.includes(s));
}

function cleanSourcesOf(detail: ToyDetail | undefined, partId: string): SourceOption[] {
  const line = detail?.bom.find((b) => b.part_id === partId);
  return (line?.sources ?? []).filter((s) => !s.supplier.flagged).map(toOption);
}

/** Parts with no unflagged source: they need another part of the same kind. */
export function partsNeedingAlternatives(toy: ImpactToy, detail?: ToyDetail): string[] {
  return uniqueBy(toy.trace, (t) => t.part_id)
    .filter((t) => t.sole_source || (!!detail && cleanSourcesOf(detail, t.part_id).length === 0))
    .map((t) => t.part_id);
}

/** Open: a decision is needed. In progress: stages still open. Resolved: all closed. */
function phaseOf(decided: boolean, closed: boolean): Phase {
  if (!decided) return Phase.Open;
  return closed ? Phase.Resolved : Phase.Progress;
}

function reasonKindOf(atRisk: boolean, confirmed: boolean, clean: boolean): ReasonKind {
  if (!atRisk || confirmed) return ReasonKind.Sole;
  return clean ? ReasonKind.Clean : ReasonKind.TwoSources;
}

function atRiskReason(r: { confirmed: boolean; clean: boolean; flaggedNames: string; parts: number }): string {
  if (r.confirmed) return `Made with ${r.flaggedNames} parts (confirmed)`;
  if (r.clean) return "Made with parts from the second source";
  const which = r.parts > 1 ? `${r.parts} parts have two sources` : "one part has two sources";
  return `May contain ${r.flaggedNames} parts: ${which}`;
}

/** `hit`: parts with no unflagged source. */
function recallReason(r: { hit: number; allSole: boolean; hitNames: string }): string {
  if (r.hit === 0) return "Every source of a part is flagged";
  const parts = r.hit > 1 ? `${r.hit} parts` : "One part";
  if (r.allSole) return `${parts} ${r.hit > 1 ? "come" : "comes"} only from ${r.hitNames}`;
  return `${parts} ${r.hit > 1 ? "have" : "has"} no source but ${r.hitNames}`;
}

/** "Next: recall closed · spec check ×2": the stage each open track waits for, alike ones counted. */
function dueText(tracks: Track[]): string {
  const due = new Map<string, number>();
  for (const t of tracks.filter((x) => !x.closed)) {
    const label = t.stages[t.done].label.toLowerCase();
    due.set(label, (due.get(label) ?? 0) + 1);
  }
  const items = [...due].map(([label, n]) => (n > 1 ? `${label} ×${n}` : label));
  if (items.length === 0) return "";
  const more = items.length > 2 ? ` +${items.length - 2}` : "";
  return `Next: ${items.slice(0, 2).join(" · ")}${more}`;
}

/** `flagged`: every supplier flagged now. */
export function planToy(
  toy: ImpactToy,
  tc: ToyCase = {},
  detail?: ToyDetail,
  alternatives: Record<string, SourceOption[]> = {},
  flagged: string[] = [],
): ToyPlan {
  const suppliers = suppliersOf(toy.trace);
  const flaggedNames = joinNames(
    uniqueBy(
      toy.trace.map((t) => t.supplier.name),
      (n) => n,
    ),
  );
  const atRisk = toy.status === ToyStatus.AtRisk;
  const parts = uniqueBy(toy.trace, (t) => t.part_id);

  // One "flagged" answer means a recall; no recall only if every part's stock was clean.
  const checks: PartCheck[] = atRisk
    ? parts.map((part) => {
        const partSuppliers = suppliersOf(toy.trace.filter((t) => t.part_id === part.part_id));
        const answer = tc.answers?.[part.part_id];
        return {
          part,
          suppliers: partSuppliers,
          clean: cleanSourcesOf(detail, part.part_id)[0],
          answer: covers(answer, partSuppliers) ? answer : undefined,
        };
      })
    : [];
  const open = checks.filter((c) => c.answer?.value !== Answer.Flagged && c.answer?.value !== Answer.Clean);
  const confirmed = checks.some((c) => c.answer?.value === Answer.Flagged);
  const clean = atRisk && !confirmed && open.length === 0;
  const checking = atRisk && !confirmed && !clean;
  const waiting = checking && open.every((c) => c.answer?.value === Answer.Asked);
  const checkPart = (open.find((c) => !c.answer) ?? open.at(0))?.part;
  const needsRecall = !atRisk || confirmed;
  const recalled = covers(tc.recall, suppliers);
  const recallClosed = recalled && !!tc.recall?.closed;

  const groups: PartGroup[] = needsRecall
    ? parts.map((part) => {
        const own = cleanSourcesOf(detail, part.part_id);
        const all = own.length > 0 ? own : (alternatives[part.part_id] ?? []);
        const failed = tc.failed?.[part.part_id] ?? [];
        return {
          part,
          options: all.filter((o) => !failed.includes(o.key)),
          failed: all.filter((o) => failed.includes(o.key)),
        };
      })
    : [];
  // A new source outside the BOM isn't in the trace, so a flag on it is checked here.
  const sourceFor = (partId: string) => {
    const s = tc.sources?.[partId];
    return s && covers(s, suppliers) && !flagged.includes(s.supplier_id) ? s : undefined;
  };
  const discontinued = covers(tc.discontinued, suppliers) ? tc.discontinued! : undefined;
  const cleanSwitch =
    covers(tc.clean_switch, suppliers) && !tc.clean_switch!.to.some((id) => flagged.includes(id))
      ? tc.clean_switch!
      : undefined;
  const openGroups = discontinued ? [] : groups.filter((g) => !sourceFor(g.part.part_id));
  const replaced = needsRecall ? !!discontinued || openGroups.length === 0 : clean && !!cleanSwitch;
  const decided = needsRecall ? recalled && replaced : clean && replaced;

  const tracks: Track[] = [];
  const track = (t: Omit<Track, "done" | "closed" | "next">, buttons: string[]): Track => {
    const done = t.stages.findIndex((s) => !s.done);
    const n = done < 0 ? t.stages.length : done;
    return { ...t, done: n, closed: n === t.stages.length, next: buttons[n] };
  };
  if (needsRecall && recalled) {
    tracks.push(
      track(
        {
          id: TrackKind.Recall,
          kind: TrackKind.Recall,
          title: `Recall ${toy.name}`,
          sub: `Retailers pull the stock built with ${flaggedNames} parts.`,
          stages: [
            { label: "Retailers notified", done: tc.recall },
            { label: "Stock pulled", done: tc.recall?.pulled },
            { label: "Recall closed", done: tc.recall?.closed },
          ],
        },
        ["", "Mark stock pulled", "Close recall"],
      ),
    );
  }
  if (needsRecall && discontinued) {
    tracks.push(
      track(
        {
          id: TrackKind.Discontinue,
          kind: TrackKind.Discontinue,
          title: `Discontinue ${toy.name}`,
          sub: "Stop selling it and remove it from retailer listings.",
          stages: [{ label: "Listing removed", done: discontinued.removed }],
        },
        ["Mark listing removed"],
      ),
    );
  } else if (needsRecall) {
    groups.forEach(({ part }) => {
      const s = sourceFor(part.part_id);
      if (!s) return;
      tracks.push(
        track(
          {
            id: `source:${part.part_id}`,
            kind: TrackKind.Source,
            partId: part.part_id,
            title: `New source · ${s.label}`,
            sub: "Same part type from another supplier: its spec is checked before the first order.",
            stages: [
              { label: "Spec check", done: s.spec },
              { label: "First order", done: s.ordered },
              { label: "Delivery received", done: s.received },
            ],
          },
          ["Spec approved", "First order placed", "Mark delivery received"],
        ),
      );
    });
  }
  if (!needsRecall && cleanSwitch) {
    tracks.push(
      track(
        {
          id: TrackKind.Clean,
          kind: TrackKind.Clean,
          title: "Order only from the second source",
          sub: cleanSwitch.summary,
          stages: [{ label: "Open orders moved", done: cleanSwitch.moved }],
        },
        ["Mark orders moved"],
      ),
    );
  }
  const closed = tracks.length > 0 && tracks.every((t) => t.closed);
  const phase = phaseOf(decided, closed);
  const resolved = phase === Phase.Resolved;

  let kind: NextKind;
  let next: string;
  if (phase !== Phase.Open) {
    kind = NextKind.Progress;
    next = dueText(tracks);
  } else if (checking) {
    kind = waiting ? NextKind.Wait : NextKind.Check;
    next = waiting ? "Waiting on purchasing" : `Check which source made the ${checkPart!.part_name}`;
  } else if (needsRecall && !recalled) {
    kind = NextKind.Recall;
    next = "Recall";
  } else if (clean) {
    kind = NextKind.Replace;
    next =
      checks.length === 1
        ? `Order ${checks[0].part.part_name} from ${checks[0].clean?.supplier ?? "the second source"} only`
        : `Order ${checks.length} parts from their second source only`;
  } else {
    kind = NextKind.Replace;
    next =
      openGroups.length === 1
        ? `Replace the ${openGroups[0].part.part_name} source`
        : `Replace ${openGroups.length} part sources`;
  }

  // A part with a clean second source isn't why the toy is recalled.
  const hitParts = parts.filter((p) => p.sole_source || (!!detail && cleanSourcesOf(detail, p.part_id).length === 0));
  const hitNames = joinNames(
    uniqueBy(
      toy.trace.filter((t) => hitParts.some((p) => p.part_id === t.part_id)).map((t) => t.supplier.name),
      (n) => n,
    ),
  );
  const reasonKind = reasonKindOf(atRisk, confirmed, clean);
  const reason = atRisk
    ? atRiskReason({ confirmed, clean, flaggedNames, parts: parts.length })
    : recallReason({ hit: hitParts.length, allSole: hitParts.every((p) => p.sole_source), hitNames });

  let outcome = "";
  if (resolved && !needsRecall) outcome = `No recall: ${cleanSwitch!.summary} · orders moved`;
  else if (resolved && discontinued) outcome = "Recall closed · toy discontinued, listing removed";
  else if (resolved) {
    const delivered = groups.map((g) => `${sourceFor(g.part.part_id)!.label} (delivered)`);
    outcome = `Recall closed · ${delivered.join(" · ")}`;
  }

  return {
    toy,
    suppliers,
    flaggedNames,
    atRisk,
    confirmed,
    clean,
    waiting,
    checking,
    needsRecall,
    recalled,
    recallClosed,
    replaced,
    phase,
    resolved,
    tracks,
    kind,
    next,
    reasonKind,
    reason,
    chains: toy.trace,
    checks,
    checkPart,
    groups,
    openGroups,
    outcome,
  };
}

/** By revenue at stake; in Open, toys waiting on purchasing last. */
export function queueOf(plans: ToyPlan[], phase: QueuePhase = Phase.Open): ToyPlan[] {
  const mine = plans.filter((p) => p.phase === phase).toSorted((a, b) => b.toy.exposure_usd - a.toy.exposure_usd);
  return [...mine.filter((p) => !p.waiting), ...mine.filter((p) => p.waiting)];
}

export type TimelineEntry = Stamp & { text: string };

const ANSWER_TEXT: Record<Answer, string> = {
  [Answer.Asked]: "Asked purchasing which source made the stock",
  [Answer.Flagged]: "Source answered: the flagged supplier",
  [Answer.Clean]: "Source answered: the second source",
};

/** Oldest first. */
export function timeline(tc: ToyCase = {}): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  const add = (s: Stamp | null | undefined, text: string) => s && out.push({ at: s.at, by: s.by, text });
  Object.values(tc.answers ?? {}).forEach((a) => add(a, ANSWER_TEXT[a.value]));
  add(tc.recall, "Recall started: retailers notified");
  add(tc.recall?.pulled, "Stock pulled");
  add(tc.recall?.closed, "Recall closed");
  Object.values(tc.sources ?? {}).forEach((s) => {
    add(s, `New source chosen: ${s.label}`);
    add(s.spec, `Spec approved: ${s.label}`);
    add(s.ordered, `First order placed: ${s.label}`);
    add(s.received, `Delivery received: ${s.label}`);
  });
  add(tc.discontinued, "Discontinue decided");
  add(tc.discontinued?.removed, "Listing removed");
  add(tc.clean_switch, `Second source only: ${tc.clean_switch?.summary ?? ""}`);
  add(tc.clean_switch?.moved, "Open orders moved");
  return out.toSorted((a, b) => a.at.localeCompare(b.at));
}

/** The plans any of `supplierIds` reaches. */
export const plansOf = (plans: ToyPlan[], supplierIds: string[]) =>
  plans.filter((p) => supplierIds.some((id) => p.suppliers.includes(id)));

export function haltStatus(h?: Halt): HaltStatus {
  if (h?.lifted) return HaltStatus.Lifted;
  if (h?.halted) return HaltStatus.Halted;
  return HaltStatus.None;
}

export type LiftCheck = { ok: boolean; recalls: number; checks: number; note: string };

/** Every toy the suppliers reach has its recall closed and no open question. One supplier: only its toys. */
export function liftCheck(plans: ToyPlan[], supplierIds?: string[]): LiftCheck {
  const mine = supplierIds ? plans.filter((p) => p.suppliers.some((s) => supplierIds.includes(s))) : plans;
  const recalls = mine.filter((p) => p.needsRecall && !p.recallClosed).length;
  const checks = mine.filter((p) => p.checking).length;
  return { ok: recalls === 0 && checks === 0, recalls, checks, note: liftNote(recalls, checks) };
}

function liftNote(recalls: number, checks: number): string {
  const open = `${checks} source ${checks === 1 ? "check" : "checks"} open`;
  if (recalls > 0) return `Once every recall is closed: ${recalls} to go${checks ? `, ${open}` : ""}.`;
  if (checks > 0) return `Once every source check is answered: ${open}.`;
  return "Every recall is closed.";
}
