import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

import { api, call, tokenStore } from "@/shared/http";
import { paths } from "@/shared/routes";
import type { MeResponse } from "@/shared/types";

export const authKeys = { me: ["me"] as const };

export function useMe(enabled: boolean) {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: () => call(api.GET("/api/me")),
    enabled,
    staleTime: Infinity,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { username: string; password: string }) => call(api.POST("/api/auth/login", { body: input })),
    onSuccess: (res) => {
      qc.clear(); // never show the previous finisher's data
      tokenStore.set(res.token);
      qc.setQueryData<MeResponse>(authKeys.me, { user: res.user, finisher: res.finisher });
    },
  });
}

/** The cache is cleared after navigating, so mounted pages never render without a session. */
export function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useCallback(
    (from?: string) => {
      tokenStore.clear();
      void navigate(paths.login, { replace: true, state: from && from !== paths.login ? { from } : undefined });
      setTimeout(() => qc.clear(), 0);
    },
    [qc, navigate],
  );
}

export function useLogout() {
  const signOut = useSignOut();
  return useMutation({
    mutationFn: () => call(api.POST("/api/auth/logout")),
    onSettled: () => signOut(),
  });
}
