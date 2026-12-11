import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { caseKeys } from "@/entities/case/store";
import { impactKeys } from "@/entities/impact/api";
import { partKeys, toyKeys } from "@/entities/toy/api";
import { api, call } from "@/shared/http";

export const supplierKeys = { all: ["suppliers"] as const };

export function useSuppliers() {
  return useQuery({ queryKey: supplierKeys.all, queryFn: () => call(api.GET("/api/suppliers")) });
}

/** A flag changes what every screen shows. */
function useInvalidateAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: impactKeys.impact }),
      qc.invalidateQueries({ queryKey: toyKeys.all }),
      qc.invalidateQueries({ queryKey: supplierKeys.all }),
      qc.invalidateQueries({ queryKey: caseKeys.case }), // withdrawing drops the halt, the last one closes the case
      qc.invalidateQueries({ queryKey: partKeys.allAlternatives }), // only unflagged suppliers qualify
    ]);
}

export function useFlagSupplier() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ supplierId, reason }: { supplierId: string; reason: string }) =>
      call(
        api.POST("/api/suppliers/{supplier_id}/flag", {
          params: { path: { supplier_id: supplierId } },
          body: { reason },
        }),
      ),
    onSettled: invalidate,
  });
}

export function useClearFlag() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (supplierId: string) =>
      call(api.DELETE("/api/suppliers/{supplier_id}/flag", { params: { path: { supplier_id: supplierId } } })),
    onSettled: invalidate,
  });
}
