import { describe, expect, it } from "vitest";

import type { SupplierSummary } from "@/shared/types";

import { flagBlockedReason, flagReason } from "./rules";

const supplier: SupplierSummary = {
  supplier_id: "SUP-001",
  name: "Orient Components",
  hq_country: "China",
  flag: null,
  part_count: 1,
  toy_count: 1,
  exposure_usd: 0,
};
const ready = { supplier, reference: "AUD-1", reason: flagReason("Audit finding", "AUD-1"), pending: false };

describe("the Flag button", () => {
  it("is ready once a supplier and a reference are given", () => {
    expect(flagBlockedReason(ready)).toBeNull();
  });

  it("says the first thing missing", () => {
    expect(flagBlockedReason({ ...ready, supplier: undefined, reference: " " })).toBe("Pick the supplier first.");
    expect(flagBlockedReason({ ...ready, reference: "  " })).toBe("Add a reference for the evidence.");
  });

  it("blocks a supplier that is already flagged, and a reference over the limit", () => {
    const flag = { supplier_id: "SUP-001", reason: "x", flagged_by: "fin-001", flagged_at: "2026-12-10T09:00:00Z" };
    const flagged = { ...supplier, flag };
    expect(flagBlockedReason({ ...ready, supplier: flagged })).toBe("Orient Components is already flagged.");
    expect(flagBlockedReason({ ...ready, reason: "x".repeat(501) })).toBe("Keep the reference under 500 characters.");
  });
});
