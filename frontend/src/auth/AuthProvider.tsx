import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useMe, useSignOut } from "@/auth/api";
import { Button, ErrorBanner, SkeletonRows } from "@/design-system";
import { onTokenChangedElsewhere, setUnauthorizedHandler, tokenStore } from "@/shared/http";
import { paths } from "@/shared/routes";

const here = () => window.location.pathname + window.location.search;

/** On a 401, or a login or logout in another tab: drop the session and cache, go to /login. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const signOut = useSignOut();
  useEffect(() => setUnauthorizedHandler(() => signOut(here())), [signOut]);
  useEffect(() => onTokenChangedElsewhere((token) => (token ? window.location.reload() : signOut(here()))), [signOut]);
  return <>{children}</>;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const signOut = useSignOut();
  const hasToken = !!tokenStore.get();
  const me = useMe(hasToken);
  const from = location.pathname + location.search;
  if (!hasToken) return <Navigate to={paths.login} replace state={{ from }} />;
  if (me.isPending || (me.isError && me.isFetching)) return <SkeletonRows rows={4} label="Signing in" />;
  // A 401 is handled by AuthProvider. Anything else (API down) shows here, not a /login loop.
  if (me.isError)
    return (
      <main className="mx-auto flex max-w-[640px] flex-col gap-3 px-8 py-12">
        <ErrorBanner message="Couldn't reach FairToy to check your session." onRetry={() => me.refetch()} />
        <Button variant="link-muted" className="self-start" onClick={() => signOut(from)}>
          Log in again
        </Button>
      </main>
    );
  return <>{children}</>;
}

/** Only inside RequireAuth. */
export function useSession() {
  const me = useMe(true);
  if (!me.data) throw new Error("useSession outside RequireAuth");
  return me.data;
}
