// On real toys from data/*.csv: only the parts a flag reaches.
import { describe, expect, it } from "vitest";

import { Answer, HaltStatus, NextKind, Phase, type Covered, type ToyCase } from "@/entities/case/model";
import {
  covers,
  haltStatus,
  liftCheck,
  partsNeedingAlternatives,
  planToy,
  plansOf,
  timeline,
  type SourceOption,
} from "@/entities/case/rules";
import { ToyStatus } from "@/entities/toy/model";
import type { BomLine, BomSource, ImpactToy, ToyDetail, ToySummary, TraceStep } from "@/shared/types";

type Source = { supplierId: string; supplier: string; factoryId: string; city: string; country: string; cost: number };
type Part = { id: string; name: string; qty: number; sources: Source[] };

const source = (supplierId: string, supplier: string, factoryId: string, city: string, country: string, cost: number) =>
  ({ supplierId, supplier, factoryId, city, country, cost }) satisfies Source;
const part = (id: string, name: string, qty: number, ...sources: Source[]): Part => ({ id, name, qty, sources });

function partStatus(flagged: number, sources: number): ToyStatus {
  if (flagged === 0) return ToyStatus.Clear;
  return flagged === sources ? ToyStatus.Affected : ToyStatus.AtRisk;
}

function worstStatus(statuses: ToyStatus[]): ToyStatus {
  if (statuses.includes(ToyStatus.Affected)) return ToyStatus.Affected;
  if (statuses.includes(ToyStatus.AtRisk)) return ToyStatus.AtRisk;
  return ToyStatus.Clear;
}

/** The toy as GET /api/impact and GET /api/toys/{id} return it while `flagged` are flagged. */
function makeToy(toyId: string, name: string, parts: Part[], flagged: string[]): { toy: ImpactToy; detail: ToyDetail } {
  const bomSource = (s: Source): BomSource => ({
    supplier: { supplier_id: s.supplierId, name: s.supplier, flagged: flagged.includes(s.supplierId) },
    factory: {
      factory_id: s.factoryId,
      name: `${s.supplier} — ${s.city} Plant`,
      address_line: null,
      city: s.city,
      country: s.country,
    },
    unit_cost_usd: s.cost,
  });
  const bom: BomLine[] = parts
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map((p) => {
      const sources = p.sources.map(bomSource);
      const hit = sources.filter((s) => s.supplier.flagged).length;
      const status = partStatus(hit, sources.length);
      return { part_id: p.id, part_name: p.name, quantity: p.qty, status, sources };
    });
  const trace: TraceStep[] = bom.flatMap((line) =>
    line.sources
      .filter((s) => s.supplier.flagged)
      .map((s) => ({
        part_id: line.part_id,
        part_name: line.part_name,
        quantity: line.quantity,
        supplier: s.supplier,
        factory: s.factory,
        sole_source: line.sources.length === 1,
      })),
  );
  const status = worstStatus(bom.map((l) => l.status));
  const summary: ToySummary = {
    toy_id: toyId,
    name,
    retail_price_usd: 10,
    units_per_year: 1000,
    exposure_usd: 10_000,
    status,
    part_count: parts.length,
    flagged_part_count: bom.filter((l) => l.status !== ToyStatus.Clear).length,
    flagged_piece_count: bom.filter((l) => l.status !== ToyStatus.Clear).reduce((a, l) => a + l.quantity, 0),
  };
  return { toy: { ...summary, trace }, detail: { toy: summary, bom, trace } };
}

/** A step taken on 9 Dec 2026 for these flagged suppliers. */
const covering = (...suppliers: string[]): Covered => ({ at: "2026-12-09T10:00:00Z", by: "fin-001", suppliers });

// fin-007's Marble Wagon: a packaging insert only Orient Components makes, an axle assembly only
// Everstar Precision makes.
const marbleWagon = [
  part(
    "PRT-0275",
    "packaging insert",
    11,
    source("SUP-001", "Orient Components", "FAC-0003", "Penang", "Malaysia", 3.73),
  ),
  part("PRT-0368", "axle assembly", 1, source("SUP-008", "Everstar Precision", "FAC-0038", "Coimbatore", "India", 3.4)),
];

// fin-003's Marble Skiff: an axle assembly and a wheel, each from Zenith Industrial or a second source.
const marbleSkiff = [
  part(
    "PRT-0014",
    "axle assembly",
    6,
    source("SUP-014", "Zenith Industrial", "FAC-0064", "Shenzhen", "China", 1.57),
    source("SUP-024", "Primero Fabrication", "FAC-0113", "Coimbatore", "India", 1.8),
  ),
  part(
    "PRT-0168",
    "wheel",
    7,
    source("SUP-014", "Zenith Industrial", "FAC-0064", "Shenzhen", "China", 3.66),
    source("SUP-005", "Keyuan Fabrication", "FAC-0022", "Hai Phong", "Vietnam", 3.03),
  ),
];

// fin-005's Saffron Robot: an electronic module from Vanguard Works or Fortis Industrial.
const saffronRobot = [
  part(
    "PRT-0196",
    "electronic module",
    12,
    source("SUP-015", "Vanguard Works", "FAC-0067", "Bien Hoa", "Vietnam", 2.59),
    source("SUP-016", "Fortis Industrial", "FAC-0074", "Coimbatore", "India", 3.09),
  ),
];

describe("a step counts only for the suppliers flagged when it was taken", () => {
  const closed = { at: "2026-12-10T09:00:00Z", by: "fin-001" };
  const resolvedForOrient: ToyCase = {
    recall: { ...covering("SUP-001"), pulled: closed, closed },
    discontinued: { ...covering("SUP-001"), removed: closed },
  };

  it("a toy resolved for Orient Components stays resolved while only Orient is flagged", () => {
    const { toy } = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001"]);
    expect(planToy(toy, resolvedForOrient).resolved).toBe(true);
  });

  it("flagging Everstar Precision too reopens it: recall and replacement are due again", () => {
    const { toy } = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001", "SUP-008"]);
    const plan = planToy(toy, resolvedForOrient);
    expect(plan.resolved).toBe(false);
    expect(plan.recalled).toBe(false);
    expect(plan.replaced).toBe(false);
    expect(plan.next).toBe("Recall");
    expect(plan.reason).toBe("2 parts come only from Orient Components and Everstar Precision");
  });

  it("withdrawing one of two flags doesn't undo work done for both", () => {
    const resolvedForBoth: ToyCase = {
      recall: { ...covering("SUP-001", "SUP-008"), pulled: closed, closed },
      discontinued: { ...covering("SUP-001", "SUP-008"), removed: closed },
    };
    const { toy } = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001"]);
    expect(planToy(toy, resolvedForBoth).resolved).toBe(true);
  });

  it("an order halt for Orient Components doesn't cover Everstar Precision (the case asks again)", () => {
    expect(covers(covering("SUP-001"), ["SUP-001"])).toBe(true);
    expect(covers(covering("SUP-001"), ["SUP-001", "SUP-008"])).toBe(false);
    expect(covers(covering("SUP-001", "SUP-008"), ["SUP-001", "SUP-008"])).toBe(true);
    expect(covers(null, ["SUP-001"])).toBe(false);
  });
});

describe("an at-risk toy with two uncertain parts needs an answer for each", () => {
  const { toy, detail } = makeToy("TOY-0258", "Marble Skiff", marbleSkiff, ["SUP-014"]);
  const answer = (value: Answer) => ({ ...covering("SUP-014"), value });
  const plan = (answers: ToyCase["answers"], rest: ToyCase = {}) => planToy(toy, { answers, ...rest }, detail);

  it("asks about each part, with its second source", () => {
    const p = plan({});
    expect(p.reason).toBe("May contain Zenith Industrial parts: 2 parts have two sources");
    expect(p.checks.map((c) => [c.part.part_name, c.clean?.supplier])).toEqual([
      ["axle assembly", "Primero Fabrication"],
      ["wheel", "Keyuan Fabrication"],
    ]);
    expect(p.next).toBe("Check which source made the axle assembly");
  });

  it("one clean answer isn't enough: the wheel may still be Zenith's", () => {
    const p = plan({ "PRT-0014": answer(Answer.Clean) });
    expect(p.checking).toBe(true);
    expect(p.clean).toBe(false);
    expect(p.resolved).toBe(false);
    expect(p.next).toBe("Check which source made the wheel");
  });

  it("no recall once both parts came from their second source", () => {
    const both = { "PRT-0014": answer(Answer.Clean), "PRT-0168": answer(Answer.Clean) };
    const p = plan(both);
    expect(p.needsRecall).toBe(false);
    expect(p.next).toBe("Order 2 parts from their second source only");
    const clean_switch = { ...covering("SUP-014"), summary: "stock was made by the second sources", to: [] };
    expect(plan(both, { clean_switch }).phase).toBe(Phase.Progress);
    const moved = { ...clean_switch, moved: { at: "2026-12-10T09:00:00Z", by: "fin-001" } };
    expect(plan(both, { clean_switch: moved }).resolved).toBe(true);
  });

  it("one part confirmed as Zenith's means a recall, whatever the other part", () => {
    const p = plan({ "PRT-0168": answer(Answer.Flagged) });
    expect(p.checking).toBe(false);
    expect(p.needsRecall).toBe(true);
    expect(p.next).toBe("Recall");
  });

  it("waits on purchasing only when every open question was sent to them", () => {
    const one = plan({ "PRT-0014": answer(Answer.Asked) });
    expect(one.waiting).toBe(false);
    expect(one.next).toBe("Check which source made the wheel");
    expect(plan({ "PRT-0014": answer(Answer.Asked), "PRT-0168": answer(Answer.Asked) }).waiting).toBe(true);
  });
});

describe("a part whose every source is flagged gets other suppliers", () => {
  const { toy, detail } = makeToy("TOY-0034", "Saffron Robot", saffronRobot, ["SUP-015", "SUP-016"]);
  // What GET /api/parts/PRT-0196/alternatives returns: other electronic modules, cheapest first.
  const alternatives: Record<string, SourceOption[]> = {
    "PRT-0196": ["FAC-0101", "FAC-0102", "FAC-0103"].map((factoryId, i) => ({
      key: factoryId,
      supplierId: `SUP-09${i + 1}`,
      supplier: `Supplier ${i + 1}`,
      plant: "Main Plant",
      factoryId,
      country: "China",
      cost: 2 + i,
    })),
  };

  it("needs alternatives, though it has two sources: the toy detail shows both are flagged", () => {
    expect(toy.trace.some((t) => t.sole_source)).toBe(false);
    expect(partsNeedingAlternatives(toy)).toEqual([]); // not known until the detail is in
    expect(partsNeedingAlternatives(toy, detail)).toEqual(["PRT-0196"]);
  });

  it("offers those alternatives in the replace step", () => {
    const p = planToy(toy, { recall: covering("SUP-015", "SUP-016") }, detail, alternatives);
    expect(p.next).toBe("Replace the electronic module source");
    expect(p.groups.map((g) => [g.part.part_id, g.options.map((o) => o.factoryId)])).toEqual([
      ["PRT-0196", ["FAC-0101", "FAC-0102", "FAC-0103"]],
    ]);
  });

  it("a sole-source part needs alternatives straight from the trace", () => {
    const { toy: wagon } = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001"]);
    expect(partsNeedingAlternatives(wagon)).toEqual(["PRT-0275"]);
  });

  it("a part with a clean second source is switched to it, no alternatives needed", () => {
    const vanguardOnly = makeToy("TOY-0034", "Saffron Robot", saffronRobot, ["SUP-015"]);
    expect(partsNeedingAlternatives(vanguardOnly.toy, vanguardOnly.detail)).toEqual([]);
    const confirmed: ToyCase = { answers: { "PRT-0196": { ...covering("SUP-015"), value: Answer.Flagged } } };
    const p = planToy(vanguardOnly.toy, confirmed, vanguardOnly.detail);
    expect(p.groups[0].options.map((o) => o.supplier)).toEqual(["Fortis Industrial"]);
  });
});

describe("each flagged supplier's order halt lifts on its own", () => {
  // Marble Wagon is reached by Orient Components and Everstar Precision; Saffron Robot only by
  // Vanguard Works, through a part with a clean second source (a source check).
  const wagon = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001", "SUP-008", "SUP-015"]).toy;
  const robot = makeToy("TOY-0034", "Saffron Robot", saffronRobot, ["SUP-001", "SUP-008", "SUP-015"]);
  const plans = (wagonCase: ToyCase = {}) => [planToy(wagon, wagonCase), planToy(robot.toy, {}, robot.detail)];

  it("the queue filter keeps the toys a supplier reaches", () => {
    expect(plansOf(plans(), ["SUP-001"]).map((p) => p.toy.name)).toEqual(["Marble Wagon"]);
    expect(plansOf(plans(), ["SUP-015"]).map((p) => p.toy.name)).toEqual(["Saffron Robot"]);
    expect(plansOf(plans(), ["SUP-099"])).toEqual([]);
    expect(plansOf(plans(), ["SUP-001", "SUP-015"]).map((p) => p.toy.name)).toEqual(["Marble Wagon", "Saffron Robot"]);
  });

  it("waits for the recalls and the source checks of that supplier's toys only", () => {
    expect(liftCheck(plans(), ["SUP-001"])).toEqual({
      ok: false,
      recalls: 1,
      checks: 0,
      note: "Once every recall is closed: 1 to go.",
    });
    expect(liftCheck(plans(), ["SUP-015"]).note).toBe("Once every source check is answered: 1 source check open.");

    // A recall that has only started (retailers notified) still holds the halt.
    expect(liftCheck(plans({ recall: covering("SUP-001", "SUP-008") }), ["SUP-001"]).ok).toBe(false);

    // Marble Wagon's closed recall covers both its suppliers: Orient and Everstar can lift,
    // Vanguard still waits on Saffron Robot's answer, and so does the case as a whole.
    const at = { at: "2026-12-10T09:00:00Z", by: "fin-001" };
    const recalled = plans({ recall: { ...covering("SUP-001", "SUP-008"), pulled: at, closed: at } });
    expect(liftCheck(recalled, ["SUP-001"]).ok).toBe(true);
    expect(liftCheck(recalled, ["SUP-008"]).note).toBe("Every recall is closed.");
    expect(liftCheck(recalled, ["SUP-015"]).ok).toBe(false);
    expect(liftCheck(recalled).ok).toBe(false);
  });

  it("a recall started before Everstar was flagged doesn't count for lifting Orient's halt", () => {
    expect(liftCheck(plans({ recall: covering("SUP-001") }), ["SUP-001"]).ok).toBe(false);
  });

  it("a halt is none, then halted, then lifted", () => {
    const at = { at: "2026-12-10T09:00:00Z", by: "fin-001" };
    expect(haltStatus(undefined)).toBe(HaltStatus.None);
    expect(haltStatus({ halted: at })).toBe(HaltStatus.Halted);
    expect(haltStatus({ halted: at, lifted: at })).toBe(HaltStatus.Lifted);
  });
});

describe("a toy moves Open → In progress → Resolved as its stages are recorded", () => {
  // Marble Wagon while Orient Components and Everstar Precision are flagged: two parts, each
  // from one flagged supplier only.
  const { toy } = makeToy("TOY-0216", "Marble Wagon", marbleWagon, ["SUP-001", "SUP-008"]);
  const both = () => covering("SUP-001", "SUP-008");
  const at = { at: "2026-12-10T09:00:00Z", by: "fin-001" };
  const recall = both();
  const closedRecall = { ...recall, pulled: at, closed: at };
  const newSource = (partId: string, factoryId: string, done = 0) => ({
    ...both(),
    key: factoryId,
    supplier_id: "SUP-900",
    label: `${partId} → ${factoryId}`,
    spec: done > 0 ? at : null,
    ordered: done > 1 ? at : null,
    received: done > 2 ? at : null,
  });
  const sources = (done: number) => ({
    "PRT-0275": newSource("PRT-0275", "FAC-0900", done),
    "PRT-0368": newSource("PRT-0368", "FAC-0901", done),
  });

  it("stays Open until it is recalled and every part has a new source", () => {
    expect(planToy(toy, {}).phase).toBe(Phase.Open);
    const started = planToy(toy, { recall });
    expect(started.phase).toBe(Phase.Open);
    expect(started.tracks.map((t) => t.next)).toEqual(["Mark stock pulled"]);
    // One part chosen, one still open: still a decision to make.
    const one = planToy(toy, { recall, sources: { "PRT-0275": newSource("PRT-0275", "FAC-0900") } });
    expect(one.phase).toBe(Phase.Open);
    expect(one.openGroups.map((g) => g.part.part_id)).toEqual(["PRT-0368"]);
  });

  it("is In progress once every decision is made, with a track per action", () => {
    const plan = planToy(toy, { recall, sources: sources(0) });
    expect(plan.phase).toBe(Phase.Progress);
    expect(plan.kind).toBe(NextKind.Progress);
    expect(plan.next).toBe("Next: stock pulled · spec check ×2");
    expect(plan.tracks.map((t) => `${t.kind} ${t.done}/${t.stages.length} → ${t.next}`)).toEqual([
      "recall 1/3 → Mark stock pulled",
      "source 0/3 → Spec approved",
      "source 0/3 → Spec approved",
    ]);
  });

  it("is Resolved only when every stage of every action is closed", () => {
    expect(planToy(toy, { recall: closedRecall, sources: sources(2) }).phase).toBe(Phase.Progress);
    expect(planToy(toy, { recall: { ...recall, pulled: at }, sources: sources(3) }).phase).toBe(Phase.Progress);
    const done = planToy(toy, { recall: closedRecall, sources: sources(3) });
    expect(done.phase).toBe(Phase.Resolved);
    expect(done.outcome).toBe("Recall closed · PRT-0275 → FAC-0900 (delivered) · PRT-0368 → FAC-0901 (delivered)");
  });

  it("a failed spec check sends the part back to Open, with that source struck out", () => {
    const offered = (factoryId: string): SourceOption => ({
      key: factoryId,
      supplierId: "SUP-900",
      supplier: "Other Supplier",
      plant: "Other Plant",
      factoryId,
      country: "Spain",
      cost: 4,
    });
    const alternatives = { "PRT-0275": [offered("FAC-0900"), offered("FAC-0902")] };
    const { "PRT-0275": _failed, ...rest } = sources(0);
    const plan = planToy(toy, { recall, sources: rest, failed: { "PRT-0275": ["FAC-0900"] } }, undefined, alternatives);
    expect(plan.phase).toBe(Phase.Open);
    const group = plan.openGroups.find((g) => g.part.part_id === "PRT-0275")!;
    expect(group.failed.map((o) => o.key)).toEqual(["FAC-0900"]);
    expect(group.options.map((o) => o.key)).toEqual(["FAC-0902"]);
  });

  it("discontinuing replaces the new sources: one stage, listing removed", () => {
    const decided = planToy(toy, { recall: closedRecall, discontinued: both() });
    expect(decided.phase).toBe(Phase.Progress);
    expect(decided.tracks.map((t) => t.next)).toEqual([undefined, "Mark listing removed"]);
    const removed = planToy(toy, { recall: closedRecall, discontinued: { ...both(), removed: at } });
    expect(removed.outcome).toBe("Recall closed · toy discontinued, listing removed");
  });

  it("the timeline lists every recorded stage, oldest first", () => {
    const tc = { recall: { ...recall, pulled: { at: "2026-12-11T08:00:00Z", by: "fin-001" } } };
    expect(timeline(tc).map((e) => e.text)).toEqual(["Recall started: retailers notified", "Stock pulled"]);
  });
});
