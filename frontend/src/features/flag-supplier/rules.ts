import type { SupplierSummary } from "@/shared/types";

export const MAX_REASON = 500;

export const flagReason = (evidence: string, reference: string) => `${evidence}: ${reference.trim()}`;

/** Why the Flag button is blocked, or null when it can be pressed. */
export function flagBlockedReason(f: {
  supplier?: SupplierSummary;
  reference: string;
  reason: string;
  pending: boolean;
}): string | null {
  if (!f.supplier) return "Pick the supplier first.";
  if (f.supplier.flag) return `${f.supplier.name} is already flagged.`;
  if (!f.reference.trim()) return "Add a reference for the evidence.";
  if (f.reason.length > MAX_REASON) return `Keep the reference under ${MAX_REASON} characters.`;
  if (f.pending) return "Flagging…";
  return null;
}
