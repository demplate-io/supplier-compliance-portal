import type { ToySummary } from "@/shared/types";

/** Affected: a part has no clean source. At risk: some of a part's sources are flagged. */
export const ToyStatus = {
  Affected: "affected",
  AtRisk: "at_risk",
  Clear: "clear",
} as const satisfies Record<string, ToySummary["status"]>;
export type ToyStatus = (typeof ToyStatus)[keyof typeof ToyStatus];
