import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { useLogin } from "@/auth/api";
import { Button, Field, Input, Panel } from "@/design-system";
import { tokenStore } from "@/shared/http";
import { paths } from "@/shared/routes";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  // Back to the page that sent us here, with its query.
  const state: unknown = location.state;
  const from =
    typeof state === "object" && state !== null && "from" in state && typeof state.from === "string"
      ? state.from
      : paths.open;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  if (tokenStore.get() && !login.isPending) return <Navigate to={from} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ username: username.trim(), password }, { onSuccess: () => void navigate(from, { replace: true }) });
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex w-[380px] max-w-full flex-col gap-5">
        <div className="flex flex-col items-center text-center">
          <img src="/logo-mark.png" alt="" className="size-24" />
          <h1 className="m-0 mt-2">
            <img src="/logo-wordmark.png" alt="FairToy" className="h-10" />
          </h1>
          <div className="mt-2 text-muted-foreground">Child labor exposure for Finishers</div>
        </div>
        <Panel aria-label="Log in" className="p-6 shadow-sm">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Username" htmlFor="lg-user">
              <Input
                id="lg-user"
                autoComplete="username"
                placeholder="fin-001"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </Field>
            <Field label="Password" htmlFor="lg-pw">
              <Input
                id="lg-pw"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" variant="primary" className="mt-1" blocked={login.isPending}>
              {login.isPending ? "Logging in…" : "Log in"}
            </Button>
            {login.isError && (
              <div role="alert" className="text-small text-destructive-subtle-foreground">
                {login.error.message === "Wrong username or password"
                  ? "Wrong username or password"
                  : "Couldn't log in. Try again."}
              </div>
            )}
          </form>
        </Panel>
        <p className="m-0 text-center text-small text-muted-foreground">
          Demo users: <span className="font-mono text-caption">fin-001 … fin-008</span>, password{" "}
          <span className="font-mono text-caption">fairtoy</span>
        </p>
      </div>
    </main>
  );
}
