import type { components } from "@/shared/api";
import { paths } from "@/shared/routes";

type Schemas = components["schemas"];
type ValueOf<T> = T[keyof T];

export type Stamp = Schemas["Stamp"];
/** A step and the flagged suppliers it covered: flagging another one reopens it. */
export type Covered = Stamp & { suppliers: string[] };
export type Recall = Schemas["Recall"];
export type NewSource = Schemas["NewSource"];
/** The API fills in missing fields. */
export type ToyCase = Partial<Schemas["ToyCase"]>;
export type Halt = Schemas["Halt"];

export type CaseState = {
  halts: Record<string, Halt>;
  toys: Record<string, ToyCase>;
};

/** Which source made the part in current stock, or purchasing was asked. */
export const Answer = {
  Flagged: "flagged",
  Clean: "clean",
  Asked: "asked",
} as const satisfies Record<string, Schemas["Answer"]["value"]>;
export type Answer = ValueOf<typeof Answer>;

/** Open: a decision is needed. In progress: stages still open. Resolved: all closed. */
export const Phase = {
  Open: "open",
  Progress: "progress",
  Resolved: "resolved",
} as const;
export type Phase = ValueOf<typeof Phase>;
export type QueuePhase = Exclude<Phase, typeof Phase.Resolved>;

export const phasePath = {
  [Phase.Open]: paths.open,
  [Phase.Progress]: paths.progress,
  [Phase.Resolved]: paths.resolved,
} as const satisfies Record<Phase, string>;

export const TrackKind = {
  Recall: "recall",
  Source: "source",
  Discontinue: "discontinue",
  Clean: "clean",
} as const;
export type TrackKind = ValueOf<typeof TrackKind>;

/** The next step's icon and colour, in the queues and the Catalogue. */
export const NextKind = {
  Recall: "recall",
  Check: "check",
  Replace: "replace",
  Wait: "wait",
  Progress: "progress",
  Clean: "clean",
} as const;
export type NextKind = ValueOf<typeof NextKind>;

/** Why a toy is in the case. */
export const ReasonKind = {
  Sole: "sole",
  TwoSources: "two-sources",
  Clean: "clean",
} as const;
export type ReasonKind = ValueOf<typeof ReasonKind>;

export const HaltStatus = {
  None: "none",
  Halted: "halted",
  Lifted: "lifted",
} as const;
export type HaltStatus = ValueOf<typeof HaltStatus>;
