import { describe, expect, it } from "vitest";

import {
  answerSource,
  chooseSources,
  haltOrders,
  liftHalt,
  orderFromSecondSources,
  pickAlternative,
  recordStage,
  reopen,
  specFailed,
  startRecall,
} from "./actions";
import { Answer, TrackKind, type CaseState } from "./model";

const EMPTY: CaseState = { halts: {}, toys: {} };
const at = (by = "ana", suppliers = ["SUP-014"]) => ({ at: "2026-12-01T10:00:00Z", by, suppliers });
const later = { at: "2026-12-02T10:00:00Z", by: "ben" };
const source = (key: string) => ({ ...at(), key, supplier_id: "SUP-002", label: `Body → ${key}` });

describe("case actions", () => {
  it("never changes the state it is given", () => {
    const before = startRecall(EMPTY, "TOY-1", at());
    const frozen = JSON.stringify(before);
    recordStage(before, "TOY-1", { kind: TrackKind.Recall, done: 1 }, later);
    reopen(before, "TOY-1", true);
    expect(JSON.stringify(before)).toBe(frozen);
  });

  it("records the recall stages in order: notified, stock pulled, closed", () => {
    let s = startRecall(EMPTY, "TOY-1", at());
    s = recordStage(s, "TOY-1", { kind: TrackKind.Recall, done: 1 }, later);
    s = recordStage(s, "TOY-1", { kind: TrackKind.Recall, done: 2 }, later);
    expect(s.toys["TOY-1"].recall).toEqual({ ...at(), pulled: later, closed: later });
  });

  it("records a new source's stages: spec check, first order, delivery", () => {
    let s = chooseSources(EMPTY, "TOY-1", { "P-1": source("A") });
    for (const done of [0, 1, 2]) s = recordStage(s, "TOY-1", { kind: TrackKind.Source, done, partId: "P-1" }, later);
    expect(s.toys["TOY-1"].sources!["P-1"]).toMatchObject({ key: "A", spec: later, ordered: later, received: later });
  });

  it("a failed spec check drops the source and its pick, and strikes it out for that part", () => {
    let s = pickAlternative(EMPTY, "TOY-1", "P-1", "A");
    s = chooseSources(s, "TOY-1", { "P-1": source("A"), "P-2": source("B") });
    s = specFailed(s, "TOY-1", "P-1");
    const tc = s.toys["TOY-1"];
    expect(Object.keys(tc.sources!)).toEqual(["P-2"]);
    expect(tc.alt).toEqual({});
    expect(tc.failed).toEqual({ "P-1": ["A"] });
  });

  it("reopen keeps a recall but takes back the replacement; without a recall it clears the answers", () => {
    let recalled = startRecall(EMPTY, "TOY-1", at());
    recalled = chooseSources(recalled, "TOY-1", { "P-1": source("A") });
    recalled = reopen(recalled, "TOY-1", true);
    expect(recalled.toys["TOY-1"].recall).toBeTruthy();
    expect(recalled.toys["TOY-1"].sources).toEqual({});

    let clean = answerSource(EMPTY, "TOY-2", "P-1", Answer.Clean, at());
    clean = orderFromSecondSources(clean, "TOY-2", at(), "stock was made by Brightway", ["SUP-002"]);
    clean = reopen(clean, "TOY-2", false);
    expect(clean.toys["TOY-2"].answers).toEqual({});
    expect(clean.toys["TOY-2"].clean_switch).toBeNull();
  });

  it("halts and lifts each supplier's halt on its own", () => {
    const halted = haltOrders(EMPTY, ["SUP-014", "SUP-008"], (id) => at("ana", [id]));
    const s = liftHalt(halted, "SUP-014", at("ben"));
    expect(s.halts["SUP-014"]).toEqual({ halted: at("ana", ["SUP-014"]), lifted: at("ben") });
    expect(s.halts["SUP-008"].lifted).toBeUndefined();
  });
});
