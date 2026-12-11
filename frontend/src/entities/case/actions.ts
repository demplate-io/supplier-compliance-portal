/** Every change to the case: each takes the case and returns a changed copy. Call them through `update`. */
import {
  TrackKind,
  type Answer,
  type CaseState,
  type Covered,
  type NewSource,
  type Stamp,
  type ToyCase,
} from "./model";
import type { Track } from "./rules";

function toyCase(s: CaseState, toyId: string): ToyCase {
  return s.toys[toyId] ?? {};
}

function patchToy(s: CaseState, toyId: string, patch: Partial<ToyCase>): CaseState {
  return { ...s, toys: { ...s.toys, [toyId]: { ...toyCase(s, toyId), ...patch } } };
}

export function startRecall(s: CaseState, toyId: string, at: Covered): CaseState {
  return patchToy(s, toyId, { recall: at });
}

export function answerSource(s: CaseState, toyId: string, partId: string, value: Answer, at: Covered): CaseState {
  const answers = { ...toyCase(s, toyId).answers, [partId]: { ...at, value } };
  return patchToy(s, toyId, { answers });
}

/** Kept until the switch is confirmed. */
export function pickAlternative(s: CaseState, toyId: string, partId: string, key: string): CaseState {
  const alt = { ...toyCase(s, toyId).alt, [partId]: key };
  return patchToy(s, toyId, { alt });
}

export function chooseSources(s: CaseState, toyId: string, picked: Record<string, NewSource>): CaseState {
  const sources = { ...toyCase(s, toyId).sources, ...picked };
  return patchToy(s, toyId, { sources });
}

export function discontinue(s: CaseState, toyId: string, at: Covered): CaseState {
  return patchToy(s, toyId, { discontinued: at });
}

export function orderFromSecondSources(
  s: CaseState,
  toyId: string,
  at: Covered,
  summary: string,
  to: string[],
): CaseState {
  return patchToy(s, toyId, { clean_switch: { ...at, summary, to } });
}

export function recordStage(
  s: CaseState,
  toyId: string,
  track: Pick<Track, "kind" | "done" | "partId">,
  at: Stamp,
): CaseState {
  const tc = toyCase(s, toyId);
  switch (track.kind) {
    case TrackKind.Recall: {
      const stage = track.done === 1 ? { pulled: at } : { closed: at };
      return patchToy(s, toyId, { recall: { ...tc.recall!, ...stage } });
    }
    case TrackKind.Source: {
      const partId = track.partId!;
      const field = (["spec", "ordered", "received"] as const)[track.done];
      const source = { ...tc.sources![partId], [field]: at };
      return patchToy(s, toyId, { sources: { ...tc.sources, [partId]: source } });
    }
    case TrackKind.Discontinue:
      return patchToy(s, toyId, { discontinued: { ...tc.discontinued!, removed: at } });
    case TrackKind.Clean:
      return patchToy(s, toyId, { clean_switch: { ...tc.clean_switch!, moved: at } });
  }
}

/** Drops the new source and strikes it out for that part. */
export function specFailed(s: CaseState, toyId: string, partId: string): CaseState {
  const tc = toyCase(s, toyId);
  const sources = { ...tc.sources };
  const alt = { ...tc.alt };
  const gone = tc.sources?.[partId];
  delete sources[partId];
  delete alt[partId];
  const failed = gone ? { ...tc.failed, [partId]: [...(tc.failed?.[partId] ?? []), gone.key] } : tc.failed;
  return patchToy(s, toyId, { sources, alt, failed });
}

/** A recall stays on record; without one, the toy goes back to its source question. */
export function reopen(s: CaseState, toyId: string, recalled: boolean): CaseState {
  const patch = recalled ? { sources: {}, discontinued: null, alt: {} } : { answers: {}, clean_switch: null, alt: {} };
  return patchToy(s, toyId, patch);
}

export function haltOrders(s: CaseState, supplierIds: string[], at: (supplierId: string) => Covered): CaseState {
  const halts = { ...s.halts };
  for (const id of supplierIds) halts[id] = { ...halts[id], halted: at(id) };
  return { ...s, halts };
}

export function liftHalt(s: CaseState, supplierId: string, at: Covered): CaseState {
  const halt = { ...s.halts[supplierId], lifted: at };
  return { ...s, halts: { ...s.halts, [supplierId]: halt } };
}
