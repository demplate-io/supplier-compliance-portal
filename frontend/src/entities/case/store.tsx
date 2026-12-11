/** The case, saved through /api/case (D11). Changes show at once and are saved in order. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useSession } from "@/auth/AuthProvider";
import { useToast } from "@/design-system";
import type { components } from "@/shared/api";
import { api, call, HttpError } from "@/shared/http";

import type { CaseState, Covered, Stamp } from "./model";

type Schemas = components["schemas"];
const EMPTY: CaseState = { halts: {}, toys: {} };
const fetchCase = () => call(api.GET("/api/case"));
export const caseKeys = { case: ["case"] as const };

type CaseApi = {
  state: CaseState;
  ready: boolean;
  now: () => Stamp;
  stamp: (suppliers: string[]) => Covered;
  /** Applies and saves a change; returns the state before it, for Undo. */
  update: (fn: (s: CaseState) => CaseState) => CaseState;
  restore: (s: CaseState) => void;
  /** Loads the saved case now, e.g. after the API changed it (a flag withdrawn). */
  reload: () => Promise<void>;
};

const CaseContext = createContext<CaseApi | null>(null);

export function CaseProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const toast = useToast();
  const queryClient = useQueryClient();
  const saved = useQuery({ queryKey: caseKeys.case, queryFn: fetchCase });

  const [state, setState] = useState<CaseState>(EMPTY);
  const ref = useRef(state);
  const version = useRef<number | null>(null);
  const saving = useRef(Promise.resolve());
  const pending = useRef(0);

  // Not while a save of ours is under way.
  useEffect(() => {
    if (!saved.data || pending.current > 0) return;
    version.current = saved.data.version;
    ref.current = saved.data.state;
    setState(saved.data.state);
  }, [saved.data]);

  const save = useCallback(
    (next: CaseState) => {
      pending.current += 1;
      saving.current = saving.current
        .then(async () => {
          const res = await call(
            api.PUT("/api/case", {
              // Our ToyCase leaves out the fields the API fills in with defaults.
              // oxlint-disable-next-line typescript/no-unsafe-type-assertion
              body: { base_version: version.current ?? 0, state: next as Schemas["CaseState"] },
            }),
          );
          version.current = res.version;
        })
        .catch((e: unknown) => {
          // Saved elsewhere first: show the latest.
          const conflict = e instanceof HttpError && e.status === 409;
          toast({ text: conflict ? "The case was changed elsewhere: showing the latest" : "Couldn't save the case" });
          version.current = null;
          return queryClient.invalidateQueries({ queryKey: caseKeys.case });
        })
        .finally(() => {
          pending.current -= 1;
        });
    },
    [queryClient, toast],
  );

  const reload = useCallback(async () => {
    await saving.current;
    const data = await queryClient.fetchQuery({ queryKey: caseKeys.case, queryFn: fetchCase, staleTime: 0 });
    version.current = data.version;
    ref.current = data.state;
    setState(data.state);
  }, [queryClient]);

  const now = useCallback(() => ({ at: new Date().toISOString(), by: user.username }), [user.username]);
  const stamp = useCallback((suppliers: string[]) => ({ ...now(), suppliers }), [now]);
  const update = useCallback(
    (fn: (s: CaseState) => CaseState) => {
      const before = ref.current;
      const next = fn(before);
      ref.current = next;
      setState(next);
      save(next);
      return before;
    },
    [save],
  );
  const restore = useCallback(
    (s: CaseState) => {
      update(() => s);
    },
    [update],
  );

  const value = useMemo(
    () => ({ state, ready: !!saved.data, now, stamp, update, restore, reload }),
    [state, saved.data, now, stamp, update, restore, reload],
  );
  return <CaseContext.Provider value={value}>{children}</CaseContext.Provider>;
}

export function useCase(): CaseApi {
  const ctx = useContext(CaseContext);
  if (!ctx) throw new Error("useCase outside CaseProvider");
  return ctx;
}
