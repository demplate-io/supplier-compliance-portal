import { useQuery } from "@tanstack/react-query";

import { api, call } from "@/shared/http";

export const impactKeys = { impact: ["impact"] as const };

export function useImpact() {
  return useQuery({ queryKey: impactKeys.impact, queryFn: () => call(api.GET("/api/impact")) });
}
