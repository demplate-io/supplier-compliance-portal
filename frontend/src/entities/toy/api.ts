import { useQuery } from "@tanstack/react-query";

import { api, call } from "@/shared/http";

export const toyKeys = {
  all: ["toys"] as const,
  toy: (id: string) => ["toys", id] as const,
};

export const partKeys = {
  allAlternatives: ["alternatives"] as const,
  alternatives: (partId: string) => ["alternatives", partId] as const,
};

export const fetchToy = (toyId: string) => call(api.GET("/api/toys/{toy_id}", { params: { path: { toy_id: toyId } } }));

export function useToys() {
  return useQuery({ queryKey: toyKeys.all, queryFn: () => call(api.GET("/api/toys")) });
}

export function useToy(id: string | null | undefined) {
  return useQuery({
    queryKey: toyKeys.toy(id ?? ""),
    queryFn: () => fetchToy(id!),
    enabled: !!id,
  });
}
